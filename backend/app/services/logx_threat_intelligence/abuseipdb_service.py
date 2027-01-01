"""AbuseIPDB API v2 IP reputation service (LogX exact port)."""

from __future__ import annotations

from datetime import datetime, timezone
import os
from typing import Any

from app.services.logx_threat_intelligence.base_provider import (
    BaseThreatIntelProvider,
    ProviderRequestError,
)


class AbuseIPDBService(BaseThreatIntelProvider):
    provider_name = "abuseipdb"
    BASE_URL = "https://api.abuseipdb.com/api/v2/check"

    def __init__(
        self,
        api_key: str | None = None,
        timeout_seconds: float | None = None,
        max_retries: int = 2,
        backoff_base: float = 0.6,
        http_client: Any = None,
    ) -> None:
        env_timeout = float(os.getenv("THREAT_INTEL_REQUEST_TIMEOUT", "10"))
        super().__init__(
            api_key=api_key if api_key is not None else os.getenv("ABUSEIPDB_API_KEY", ""),
            timeout_seconds=timeout_seconds if timeout_seconds is not None else env_timeout,
            max_retries=max_retries,
            backoff_base=backoff_base,
            http_client=http_client,
        )

    def lookup_ip(self, ip_address: str, max_age_in_days: int | None = None) -> dict[str, Any]:
        if max_age_in_days is None:
            max_age_in_days = int(os.getenv("ABUSEIPDB_MAX_AGE_DAYS", "30"))
        base_result: dict[str, Any] = {
            "status": "UNAVAILABLE",
            "is_public": None,
            "is_whitelisted": None,
            "abuse_confidence_score": None,
            "total_reports": None,
            "distinct_users": None,
            "last_reported_at": None,
            "country_code": None,
            "isp": None,
            "usage_type": None,
            "domain": None,
            "checked_at": datetime.now(timezone.utc).isoformat(),
            "error": None,
        }

        if not self.is_configured:
            base_result["status"] = "NOT_CONFIGURED"
            base_result["error"] = "AbuseIPDB API key is not configured."
            return base_result

        try:
            status_code, payload = self._get_json(
                self.BASE_URL,
                headers={"Key": self.api_key, "Accept": "application/json"},
                params={"ipAddress": ip_address, "maxAgeInDays": int(max_age_in_days)},
            )
            if status_code == 404:
                base_result["status"] = "NOT_FOUND"
                return base_result

            data = payload.get("data") if isinstance(payload, dict) else None
            if not isinstance(data, dict) or data.get("abuseConfidenceScore") is None:
                base_result["status"] = "UNAVAILABLE"
                base_result["error"] = "AbuseIPDB returned an incomplete or unexpected response payload."
                return base_result
            base_result.update(
                {
                    "status": "COMPLETED",
                    "is_public": data.get("isPublic"),
                    "is_whitelisted": data.get("isWhitelisted"),
                    "abuse_confidence_score": data.get("abuseConfidenceScore"),
                    "total_reports": data.get("totalReports"),
                    "distinct_users": data.get("numDistinctUsers"),
                    "last_reported_at": data.get("lastReportedAt"),
                    "country_code": data.get("countryCode"),
                    "isp": data.get("isp"),
                    "usage_type": data.get("usageType"),
                    "domain": data.get("domain"),
                    "checked_at": datetime.now(timezone.utc).isoformat(),
                    "error": None,
                }
            )
            return base_result
        except ProviderRequestError as exc:
            base_result["status"] = "RATE_LIMITED" if exc.status_code == 429 else "FAILED"
            base_result["error"] = str(exc)
            return base_result
