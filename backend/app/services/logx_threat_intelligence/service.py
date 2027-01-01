"""Sentinel adapter for integrated LogX Threat Intelligence backend.

Preserves LogX's 10-category IP classification, concurrent VirusTotal + AbuseIPDB
execution, exact combined assessment, 24h per-user cache, threading.Event in-flight
dedupe (15s wait), 30/60s per-user rate limit, and bulk max 10 unique IPs.
"""

from __future__ import annotations

from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import threading
import time
from typing import Any, Optional
import uuid

from app.repositories.log_repository import LogRepository
from app.repositories.threat_repository import ThreatRepository
from app.services.logx_threat_intelligence.abuseipdb_service import AbuseIPDBService
from app.services.logx_threat_intelligence.intelligence_cache_service import IntelligenceCacheService
from app.services.logx_threat_intelligence.intelligence_normalizer import build_combined_assessment
from app.services.logx_threat_intelligence.ip_validation_service import classify_ip
from app.services.logx_threat_intelligence.virustotal_service import VirusTotalService

RATE_LIMIT_MAX_REQUESTS = 30
RATE_LIMIT_WINDOW_SECONDS = 60.0
BULK_LOOKUP_MAX_IPS = 10
INFLIGHT_WAIT_TIMEOUT_SECONDS = 15.0
INTERNAL_EVIDENCE_NOTICE = "N/A does not indicate zero risk. Evaluate internal activity evidence separately."

_SERVICE_LOCK = threading.Lock()
_SERVICE_INSTANCE: Optional["LogXThreatIntelligenceService"] = None


class RateLimitExceededError(Exception):
    """Raised when an authenticated user exceeds 30 external lookups per 60 seconds."""


def get_ti_service() -> "LogXThreatIntelligenceService":
    global _SERVICE_INSTANCE
    if _SERVICE_INSTANCE is None:
        with _SERVICE_LOCK:
            if _SERVICE_INSTANCE is None:
                _SERVICE_INSTANCE = LogXThreatIntelligenceService()
    return _SERVICE_INSTANCE


class LogXThreatIntelligenceService:
    """Thread-safe Threat Intelligence service backed by LogX providers & Sentinel DB."""

    def __init__(
        self,
        vt_service: VirusTotalService | None = None,
        abuse_service: AbuseIPDBService | None = None,
        cache_service: IntelligenceCacheService | None = None,
    ) -> None:
        self.vt_service = vt_service or VirusTotalService()
        self.abuse_service = abuse_service or AbuseIPDBService()
        self.cache = cache_service or IntelligenceCacheService()
        self._rate_lock = threading.Lock()
        self._user_hits: dict[str, deque[float]] = {}

    def _check_and_record_rate_limit(self, user_id: str) -> None:
        now = time.monotonic()
        with self._rate_lock:
            q = self._user_hits.setdefault(user_id, deque())
            while q and (now - q[0]) >= RATE_LIMIT_WINDOW_SECONDS:
                q.popleft()
            if len(q) >= RATE_LIMIT_MAX_REQUESTS:
                raise RateLimitExceededError(
                    f"Rate limit exceeded: maximum {RATE_LIMIT_MAX_REQUESTS} lookups per {int(RATE_LIMIT_WINDOW_SECONDS)}s."
                )
            q.append(now)

    @staticmethod
    def _gather_internal_evidence(
        user_id: str,
        ip_address: str,
        access_token: Optional[str] = None,
    ) -> dict[str, Any]:
        try:
            events = LogRepository.list_all_user_events(user_id, access_token=access_token)
            findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        except RuntimeError:
            return {
                "source_occurrences": 0,
                "destination_occurrences": 0,
                "total_occurrences": 0,
                "related_findings": [],
                "notice": INTERNAL_EVIDENCE_NOTICE,
            }

        matched_event_ids = set()
        src_count = 0
        dst_count = 0
        for ev in events:
            if str(ev.get("source_ip") or "") == ip_address:
                src_count += 1
                if ev.get("id"):
                    matched_event_ids.add(ev["id"])
            if str(ev.get("destination_ip") or "") == ip_address:
                dst_count += 1
                if ev.get("id"):
                    matched_event_ids.add(ev["id"])

        related_findings = [
            {
                "id": f.get("id"),
                "title": f.get("title"),
                "severity": f.get("severity"),
                "finding_source": f.get("finding_source"),
            }
            for f in findings
            if f.get("log_event_id") in matched_event_ids
        ][:20]

        return {
            "source_occurrences": src_count,
            "destination_occurrences": dst_count,
            "total_occurrences": src_count + dst_count,
            "related_findings": related_findings,
            "notice": INTERNAL_EVIDENCE_NOTICE,
        }

    def _persist_to_sentinel(
        self,
        user_id: str,
        record: dict[str, Any],
        access_token: Optional[str] = None,
    ) -> None:
        """Persist completed/partial/skipped lookup in existing Sentinel threat tables."""
        try:
            inv_id = record["lookup_id"]
            ind_id = str(uuid.uuid4())
            now_iso = record["queried_at"]
            ThreatRepository.create_investigation(
                {
                    "id": inv_id,
                    "user_id": user_id,
                    "investigation_status": "completed" if record["lookup_status"] in ("COMPLETED", "PARTIAL") else "failed",
                    "source_module": "threat_intelligence",
                    "overall_summary": {
                        "engine": "logx_threat_intelligence",
                        "ip_address": record["ip_address"],
                        "ip_category": record["ip_category"],
                        "lookup_status": record["lookup_status"],
                        "verdict": record["assessment"]["verdict"],
                        "risk_level": record["assessment"].get("risk_level", "Unknown"),
                    },
                },
                access_token=access_token,
            )
            ThreatRepository.insert_indicators(
                [
                    {
                        "id": ind_id,
                        "user_id": user_id,
                        "investigation_id": inv_id,
                        "indicator_value": record["ip_address"],
                        "normalized_value": record["ip_address"],
                        "indicator_type": "ip",
                        "is_valid": record["ip_category"] != "INVALID",
                        "selected_for_lookup": record["is_eligible"],
                    }
                ],
                access_token=access_token,
            )
            vt = record.get("virustotal") or {}
            ab = record.get("abuseipdb") or {}
            ThreatRepository.insert_lookups(
                [
                    {
                        "id": str(uuid.uuid4()),
                        "user_id": user_id,
                        "investigation_id": inv_id,
                        "indicator_id": ind_id,
                        "tool_name": "virustotal",
                        "lookup_status": str(vt.get("status") or "unavailable").lower(),
                        "result_data": vt,
                        "error_message": vt.get("error"),
                        "source_timestamp": vt.get("last_analysis_date"),
                        "lookup_timestamp": now_iso,
                    },
                    {
                        "id": str(uuid.uuid4()),
                        "user_id": user_id,
                        "investigation_id": inv_id,
                        "indicator_id": ind_id,
                        "tool_name": "abuseipdb",
                        "lookup_status": str(ab.get("status") or "unavailable").lower(),
                        "result_data": ab,
                        "error_message": ab.get("error"),
                        "source_timestamp": ab.get("last_reported_at"),
                        "lookup_timestamp": now_iso,
                    },
                ],
                access_token=access_token,
            )
        except Exception:
            # Do not break lookup responses if persistence fails in limited environments
            pass

    def lookup_ip(
        self,
        raw_ip: str,
        user_id: str,
        *,
        force_refresh: bool = False,
        access_token: Optional[str] = None,
        persist: bool = True,
    ) -> dict[str, Any]:
        cls_res = classify_ip(raw_ip)
        now_iso = datetime.now(timezone.utc).isoformat()

        if cls_res.ip_category == "INVALID":
            return {
                "lookup_id": str(uuid.uuid4()),
                "ip_address": raw_ip,
                "ip_category": cls_res.ip_category,
                "category_label": cls_res.category_label,
                "is_eligible": False,
                "lookup_status": "INVALID_IP",
                "reason": cls_res.reason,
                "cached": False,
                "queried_at": now_iso,
                "virustotal": {"status": "SKIPPED", "error": cls_res.reason},
                "abuseipdb": {"status": "SKIPPED", "error": cls_res.reason},
                "assessment": {
                    "verdict": "NOT ASSESSED",
                    "risk_level": "Unknown",
                    "evidence": [],
                    "limitations": [cls_res.reason],
                },
            }

        norm_ip = cls_res.normalized_ip or raw_ip

        # Non-public IPs MUST NOT trigger external provider calls
        if not cls_res.is_eligible:
            internal = self._gather_internal_evidence(user_id, norm_ip, access_token=access_token)
            skipped_payload = {
                "lookup_id": str(uuid.uuid4()),
                "ip_address": norm_ip,
                "ip_version": cls_res.ip_version,
                "ip_category": cls_res.ip_category,
                "category_label": cls_res.category_label,
                "is_eligible": False,
                "lookup_status": cls_res.status,
                "reason": cls_res.reason,
                "external_reputation": "NOT ASSESSED",
                "confidence": "NOT ASSESSED",
                "cached": False,
                "queried_at": now_iso,
                "virustotal": {"status": "SKIPPED", "error": cls_res.reason},
                "abuseipdb": {"status": "SKIPPED", "error": cls_res.reason},
                "assessment": {
                    "verdict": "NOT ASSESSED",
                    "risk_level": "Unknown",
                    "evidence": [],
                    "limitations": [cls_res.reason, INTERNAL_EVIDENCE_NOTICE],
                },
                "internal_evidence": internal,
            }
            if persist:
                self._persist_to_sentinel(user_id, skipped_payload, access_token=access_token)
            return skipped_payload

        # 1. Cache check (does NOT consume rate-limit quota)
        if not force_refresh:
            cached = self.cache.get_valid_cached(user_id, norm_ip)
            if cached is not None:
                return {**cached, "cached": True}

        # 2. In-flight deduplication per (user_id, ip)
        is_owner, evt = self.cache.acquire_inflight_slot(user_id, norm_ip)
        if not is_owner:
            evt.wait(timeout=INFLIGHT_WAIT_TIMEOUT_SECONDS)
            cached = self.cache.get_valid_cached(user_id, norm_ip)
            if cached is not None:
                return {**cached, "cached": True, "deduplicated": True}

        try:
            # 3. Enforce per-user rate limit (30 / 60s) only for actual external calls
            self._check_and_record_rate_limit(user_id)

            # 4. Concurrent provider execution (max_workers=2)
            with ThreadPoolExecutor(max_workers=2) as pool:
                vt_fut = pool.submit(self.vt_service.lookup_ip, norm_ip)
                ab_fut = pool.submit(self.abuse_service.lookup_ip, norm_ip)
                vt_res = vt_fut.result()
                ab_res = ab_fut.result()

            lookup_status, assessment = build_combined_assessment(vt_res, ab_res)
            internal = self._gather_internal_evidence(user_id, norm_ip, access_token=access_token)

            record = {
                "lookup_id": str(uuid.uuid4()),
                "ip_address": norm_ip,
                "ip_version": cls_res.ip_version,
                "ip_category": cls_res.ip_category,
                "category_label": cls_res.category_label,
                "is_eligible": True,
                "lookup_status": lookup_status,
                "cached": False,
                "queried_at": now_iso,
                "virustotal": vt_res,
                "abuseipdb": ab_res,
                "assessment": assessment,
                "internal_evidence": internal,
            }
            if lookup_status in ("COMPLETED", "PARTIAL"):
                record = self.cache.put_cached(user_id, norm_ip, record)
            if persist:
                self._persist_to_sentinel(user_id, record, access_token=access_token)
            return record
        finally:
            if is_owner:
                self.cache.release_inflight_slot(user_id, norm_ip, evt)

    def bulk_lookup(
        self,
        raw_ips: list[str],
        user_id: str,
        *,
        force_refresh: bool = False,
        access_token: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        unique: list[str] = []
        seen = set()
        for ip in raw_ips:
            s = str(ip or "").strip()
            if s and s not in seen:
                seen.add(s)
                unique.append(s)
        if len(unique) > BULK_LOOKUP_MAX_IPS:
            raise ValueError(f"Bulk lookup limit exceeded: maximum {BULK_LOOKUP_MAX_IPS} unique IP addresses per request.")
        if not unique:
            raise ValueError("Provide at least one IP address for bulk lookup.")

        return [
            self.lookup_ip(ip, user_id, force_refresh=force_refresh, access_token=access_token)
            for ip in unique
        ]

    def get_summary(self, user_id: str, access_token: Optional[str] = None) -> dict[str, Any]:
        invs = ThreatRepository.list_investigations(user_id, access_token=access_token)
        logx_invs = [
            inv for inv in invs
            if isinstance(inv.get("overall_summary"), dict)
            and inv["overall_summary"].get("engine") == "logx_threat_intelligence"
        ]
        verdicts: dict[str, int] = {}
        for inv in logx_invs:
            v = str((inv.get("overall_summary") or {}).get("verdict") or "UNKNOWN")
            verdicts[v] = verdicts.get(v, 0) + 1
        return {
            "total_lookups": len(logx_invs),
            "verdicts": verdicts,
            "providers": {
                "virustotal": "CONFIGURED" if self.vt_service.is_configured else "NOT_CONFIGURED",
                "abuseipdb": "CONFIGURED" if self.abuse_service.is_configured else "NOT_CONFIGURED",
            },
            "cache_ttl_hours": self.cache.ttl_hours,
            "rate_limit": f"{RATE_LIMIT_MAX_REQUESTS} requests / {int(RATE_LIMIT_WINDOW_SECONDS)}s",
            "bulk_max_ips": BULK_LOOKUP_MAX_IPS,
        }

    def list_history(self, user_id: str, access_token: Optional[str] = None) -> list[dict[str, Any]]:
        invs = ThreatRepository.list_investigations(user_id, access_token=access_token)
        return [
            {
                "lookup_id": inv.get("id"),
                "status": inv.get("investigation_status"),
                "created_at": inv.get("created_at"),
                **(inv.get("overall_summary") or {}),
            }
            for inv in invs
            if isinstance(inv.get("overall_summary"), dict)
            and inv["overall_summary"].get("engine") == "logx_threat_intelligence"
        ]
