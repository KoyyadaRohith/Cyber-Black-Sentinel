"""AbuseIPDB API v2 connector (IPv4/IPv6 only, key read from environment)."""

import ipaddress
import os
from typing import Any, Dict
import httpx

from app.integrations.threat_cache import get_cached, set_cached

ABUSEIPDB_CHECK_URL = "https://api.abuseipdb.com/api/v2/check"
ABUSEIPDB_TIMEOUT_SECONDS = 15.0


class AbuseIPDBClient:
    """Executes IPv4/IPv6 reputation lookups against AbuseIPDB API v2."""

    @staticmethod
    def is_configured() -> bool:
        return bool((os.environ.get("ABUSEIPDB_API_KEY") or "").strip())

    @staticmethod
    def lookup(indicator_type: str, value: str, max_age_days: int = 90, use_cache: bool = True) -> Dict[str, Any]:
        if indicator_type.lower() != "ip":
            return {
                "status": "not_queried",
                "data": {
                    "source": "AbuseIPDB API v2",
                    "note": "AbuseIPDB supports IPv4 and IPv6 addresses only.",
                },
                "source_timestamp": None,
                "error": None,
            }

        clean_val = (value or "").strip()
        try:
            ip_obj = ipaddress.ip_address(clean_val)
        except ValueError:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2"},
                "source_timestamp": None,
                "error": f"Invalid IPv4/IPv6 address: '{clean_val}'.",
            }

        api_key = (os.environ.get("ABUSEIPDB_API_KEY") or "").strip()
        if not api_key:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2", "provider_configured": False},
                "source_timestamp": None,
                "error": "ABUSEIPDB_API_KEY is not configured in the backend environment.",
            }

        if use_cache:
            cached = get_cached("abuseipdb", "ip", str(ip_obj))
            if cached is not None:
                cached["cached"] = True
                return {
                    "status": "completed",
                    "data": cached,
                    "source_timestamp": cached.get("lastReportedAt"),
                    "error": None,
                }

        headers = {"Key": api_key, "Accept": "application/json"}
        params = {
            "ipAddress": str(ip_obj),
            "maxAgeInDays": max(1, min(int(max_age_days), 365)),
        }

        try:
            resp = httpx.get(
                ABUSEIPDB_CHECK_URL,
                headers=headers,
                params=params,
                timeout=ABUSEIPDB_TIMEOUT_SECONDS,
            )
        except httpx.TimeoutException:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2"},
                "source_timestamp": None,
                "error": "AbuseIPDB request timed out.",
            }
        except httpx.HTTPError:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2"},
                "source_timestamp": None,
                "error": "Unable to reach AbuseIPDB API.",
            }

        if resp.status_code in (401, 403):
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2"},
                "source_timestamp": None,
                "error": "Invalid or unauthorized AbuseIPDB API key.",
            }
        if resp.status_code == 429:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2"},
                "source_timestamp": None,
                "error": "AbuseIPDB API rate limit exceeded. Please try again later.",
            }
        if resp.status_code >= 400:
            return {
                "status": "failed",
                "data": {"source": "AbuseIPDB API v2", "http_status": resp.status_code},
                "source_timestamp": None,
                "error": f"AbuseIPDB API returned HTTP {resp.status_code}.",
            }

        raw = (resp.json() or {}).get("data") or {}
        normalized: Dict[str, Any] = {
            "source": "AbuseIPDB API v2",
            "ipAddress": raw.get("ipAddress", str(ip_obj)),
            "ipVersion": raw.get("ipVersion", ip_obj.version),
            "abuseConfidenceScore": raw.get("abuseConfidenceScore", 0),
            "totalReports": raw.get("totalReports", 0),
            "numDistinctUsers": raw.get("numDistinctUsers", 0),
            "lastReportedAt": raw.get("lastReportedAt"),
            "countryCode": raw.get("countryCode"),
            "countryName": raw.get("countryName"),
            "isp": raw.get("isp"),
            "usageType": raw.get("usageType"),
            "domain": raw.get("domain"),
            "isWhitelisted": raw.get("isWhitelisted"),
            "isTor": raw.get("isTor"),
            "isPublic": raw.get("isPublic"),
            "cached": False,
        }

        if use_cache:
            set_cached("abuseipdb", "ip", str(ip_obj), normalized)

        return {
            "status": "completed",
            "data": normalized,
            "source_timestamp": normalized.get("lastReportedAt"),
            "error": None,
        }
