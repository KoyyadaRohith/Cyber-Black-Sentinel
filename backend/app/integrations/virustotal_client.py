"""VirusTotal API v3 connector (backend-only, API key read from environment)."""

import base64
from datetime import datetime, timezone
import os
from typing import Any, Dict, Optional
import httpx

from app.integrations.threat_cache import get_cached, set_cached

VT_BASE_URL = "https://www.virustotal.com/api/v3"
VT_TIMEOUT_SECONDS = 15.0


def _url_id(url: str) -> str:
    return base64.urlsafe_b64encode(url.encode("utf-8")).decode("ascii").rstrip("=")


def _unix_to_iso(ts: Any) -> Optional[str]:
    if not isinstance(ts, (int, float)):
        return None
    try:
        return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()
    except (OSError, OverflowError, ValueError):
        return None


def _build_endpoint(indicator_type: str, value: str) -> str:
    t = indicator_type.lower()
    if t == "ip":
        return f"{VT_BASE_URL}/ip_addresses/{value}"
    if t == "domain":
        return f"{VT_BASE_URL}/domains/{value}"
    if t == "url":
        return f"{VT_BASE_URL}/urls/{_url_id(value)}"
    if t == "hash":
        return f"{VT_BASE_URL}/files/{value}"
    raise ValueError(f"Unsupported indicator type '{indicator_type}' for VirusTotal.")


class VirusTotalClient:
    """Executes IP, domain, URL, and file hash lookups against VirusTotal API v3."""

    @staticmethod
    def is_configured() -> bool:
        return bool((os.environ.get("VIRUSTOTAL_API_KEY") or "").strip())

    @staticmethod
    def lookup(indicator_type: str, value: str, use_cache: bool = True) -> Dict[str, Any]:
        api_key = (os.environ.get("VIRUSTOTAL_API_KEY") or "").strip()
        if not api_key:
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3", "provider_configured": False},
                "source_timestamp": None,
                "error": "VIRUSTOTAL_API_KEY is not configured in the backend environment.",
            }

        clean_val = value.strip()
        if use_cache:
            cached = get_cached("virustotal", indicator_type, clean_val)
            if cached is not None:
                cached["cached"] = True
                return {
                    "status": "completed",
                    "data": cached,
                    "source_timestamp": cached.get("last_analysis_date"),
                    "error": None,
                }

        try:
            endpoint = _build_endpoint(indicator_type, clean_val)
        except ValueError as exc:
            return {
                "status": "not_queried",
                "data": {"source": "VirusTotal API v3", "note": str(exc)},
                "source_timestamp": None,
                "error": None,
            }

        headers = {"x-apikey": api_key, "Accept": "application/json"}
        try:
            resp = httpx.get(endpoint, headers=headers, timeout=VT_TIMEOUT_SECONDS)
        except httpx.TimeoutException:
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3"},
                "source_timestamp": None,
                "error": "VirusTotal request timed out.",
            }
        except httpx.HTTPError:
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3"},
                "source_timestamp": None,
                "error": "Unable to reach VirusTotal API.",
            }

        if resp.status_code in (401, 403):
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3"},
                "source_timestamp": None,
                "error": "Invalid or unauthorized VirusTotal API key.",
            }
        if resp.status_code == 429:
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3"},
                "source_timestamp": None,
                "error": "VirusTotal API rate limit exceeded. Please try again later.",
            }
        if resp.status_code == 404:
            not_found_data = {
                "source": "VirusTotal API v3",
                "found": False,
                "note": "No analysis record found in VirusTotal for this indicator.",
            }
            if use_cache:
                set_cached("virustotal", indicator_type, clean_val, not_found_data)
            return {
                "status": "completed",
                "data": not_found_data,
                "source_timestamp": None,
                "error": None,
            }
        if resp.status_code >= 400:
            return {
                "status": "failed",
                "data": {"source": "VirusTotal API v3", "http_status": resp.status_code},
                "source_timestamp": None,
                "error": f"VirusTotal API returned HTTP {resp.status_code}.",
            }

        payload = resp.json() or {}
        attrs = (payload.get("data") or {}).get("attributes") or {}
        stats = attrs.get("last_analysis_stats") or {}
        results = attrs.get("last_analysis_results") or {}
        last_analysis_date = _unix_to_iso(attrs.get("last_analysis_date"))

        flagged_engines = []
        if isinstance(results, dict):
            for engine_name, engine_info in results.items():
                if not isinstance(engine_info, dict):
                    continue
                cat = str(engine_info.get("category") or "").lower()
                if cat in ("malicious", "suspicious"):
                    flagged_engines.append({
                        "engine": engine_name,
                        "category": cat,
                        "result": engine_info.get("result") or cat,
                    })
                if len(flagged_engines) >= 10:
                    break

        total_engines = sum(
            v for v in stats.values() if isinstance(v, (int, float))
        ) if isinstance(stats, dict) else 0

        normalized: Dict[str, Any] = {
            "source": "VirusTotal API v3",
            "found": True,
            "indicator_type": indicator_type,
            "last_analysis_stats": {
                "malicious": stats.get("malicious", 0),
                "suspicious": stats.get("suspicious", 0),
                "harmless": stats.get("harmless", 0),
                "undetected": stats.get("undetected", 0),
                "timeout": stats.get("timeout", 0),
            },
            "engine_count": total_engines,
            "reputation": attrs.get("reputation"),
            "last_analysis_date": last_analysis_date,
            "flagged_engines": flagged_engines,
            "tags": attrs.get("tags") or [],
            "categories": attrs.get("categories") or {},
            "country": attrs.get("country"),
            "as_owner": attrs.get("as_owner"),
            "meaningful_name": attrs.get("meaningful_name"),
            "cached": False,
        }

        if use_cache:
            set_cached("virustotal", indicator_type, clean_val, normalized)

        return {
            "status": "completed",
            "data": normalized,
            "source_timestamp": last_analysis_date,
            "error": None,
        }
