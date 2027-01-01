"""Sentinel persistence & orchestration adapter for integrated LogX Threat Detection.

Reuses Sentinel's existing tables (analysis_jobs, log_events, detection_findings)
with zero schema/RLS changes. Maps available authentication fields honestly without
fabricating missing auth values, and prevents duplicate alerts on repeated runs.
"""

from datetime import datetime, timezone
import json
import threading
from typing import Any, Dict, List, Optional
import uuid

from app.repositories.log_repository import LogRepository
from app.services.logx_threat_detection.alert_builder import build_alert_records
from app.services.logx_threat_detection.detector import ThreatDetectionEngine
from app.services.logx_threat_detection.risk_assessor import (
    RiskAssessmentEngine,
    infer_domain_applicability,
)
from app.services.logx_threat_detection.auth_predictor import default_logx_production_dir

_ENGINE_LOCK = threading.Lock()
_ENGINE_INSTANCE: Optional[ThreatDetectionEngine] = None

_RISK_TO_SENTINEL_SEV = {
    "CRITICAL": "critical",
    "HIGH": "high",
    "MEDIUM": "medium",
    "LOW": "low",
}


def get_engine() -> ThreatDetectionEngine:
    """Thread-safe lazy singleton loader for LogX production models."""
    global _ENGINE_INSTANCE
    if _ENGINE_INSTANCE is None:
        with _ENGINE_LOCK:
            if _ENGINE_INSTANCE is None:
                _ENGINE_INSTANCE = ThreatDetectionEngine()
    return _ENGINE_INSTANCE


def _to_epoch_int(ts: Any, fallback_idx: int) -> Optional[int]:
    if ts is None or ts == "":
        return None
    if isinstance(ts, (int, float)):
        v = int(ts)
        return v if v >= 0 else None
    text = str(ts).strip()
    try:
        v = int(float(text))
        return v if v >= 0 else None
    except ValueError:
        pass
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        v = int(dt.timestamp())
        return v if v >= 0 else None
    except ValueError:
        return None


_WINDOWS_LOGON_TYPE_MAP = {
    "2": "Interactive",
    "3": "Network",
    "4": "Batch",
    "5": "Service",
    "7": "Unlock",
    "8": "NetworkCleartext",
    "9": "NewCredentials",
    "10": "RemoteInteractive",
    "11": "CachedInteractive",
}

_CANONICAL_ORIENTATIONS = frozenset(
    {"LogOn", "LogOff", "TGS", "TGT", "AuthMap", "ScreenLock", "ScreenUnlock"}
)


def _map_sentinel_event_to_auth_record(ev: Dict[str, Any], idx: int) -> Optional[Dict[str, Any]]:
    """Map an existing Sentinel log_events row to LogX auth schema ONLY when genuine fields exist.

    Returns None when the event lacks required authentication context.
    Applies documented Windows->LANL vocabulary mappings strictly matching feature_schema_v1.0.0.json.
    """
    raw = ev.get("raw_event") if isinstance(ev.get("raw_event"), dict) else {}
    norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
    extra = norm.get("extra") if isinstance(norm.get("extra"), dict) else {}

    # Direct LANL-style fields if already present in raw_event
    event_time = _to_epoch_int(raw.get("event_time") or ev.get("event_timestamp"), idx)
    if event_time is None:
        return None

    auth_type = raw.get("auth_type") or extra.get("auth_type")
    raw_logon = raw.get("logon_type") or extra.get("logon_type") or raw.get("LogonType")
    logon_type = _WINDOWS_LOGON_TYPE_MAP.get(str(raw_logon).strip(), str(raw_logon).strip()) if raw_logon not in (None, "") else None

    raw_orientation = str(raw.get("auth_orientation") or extra.get("auth_orientation") or "").strip()
    auth_orientation = raw_orientation if raw_orientation in _CANONICAL_ORIENTATIONS else None

    raw_outcome = str(raw.get("success_or_failure") or "").strip().lower()
    if raw_outcome in ("success", "succeeded", "ok"):
        outcome: Optional[str] = "Success"
    elif raw_outcome in ("fail", "failed", "failure"):
        outcome = "Fail"
    else:
        outcome = None

    if not outcome:
        res = str(extra.get("res") or "").strip().lower()
        if res in ("success", "succeeded", "ok"):
            outcome = "Success"
        elif res in ("failed", "fail", "failure"):
            outcome = "Fail"

    # Support Windows 4624/4625/4634/4648 authentication records when fields exist
    ev_id = str(ev.get("event_id") or "")
    if not auth_orientation and ev_id in ("4624", "4625", "4648"):
        auth_orientation = "LogOn"
    elif not auth_orientation and ev_id in ("4634", "4647"):
        auth_orientation = "LogOff"
    elif not auth_orientation and str(ev.get("event_type") or "").upper() == "USER_AUTH":
        auth_orientation = "LogOn"
    elif not auth_orientation and str(ev.get("event_type") or "").upper() == "USER_LOGOUT":
        auth_orientation = "LogOff"

    if not outcome and ev_id == "4624":
        outcome = "Success"
    elif not outcome and ev_id == "4625":
        outcome = "Fail"

    # Do NOT fabricate "UNKNOWN" for missing required LogX features (auth_type, logon_type).
    # Linux auditd logs lack Windows/LANL AD auth_type & logon_type, so forcing UNKNOWN causes
    # out-of-domain false ML_ANOMALY findings contradicting ml_prediction = "Model Unavailable".
    if not auth_type or not logon_type:
        return None

    # Must have genuine authentication orientation and outcome
    if not auth_orientation or not outcome:
        return None

    return {
        "record_id": str(ev.get("id") or ev.get("event_id") or f"event_{idx:04d}"),
        "event_time": event_time,
        "source_computer": raw.get("source_computer") or ev.get("source_ip") or ev.get("hostname"),
        "dest_computer": raw.get("dest_computer") or ev.get("destination_ip") or ev.get("hostname"),
        "source_user_domain": raw.get("source_user_domain") or ev.get("username"),
        "auth_type": str(auth_type),
        "logon_type": str(logon_type),
        "auth_orientation": str(auth_orientation),
        "success_or_failure": str(outcome),
    }


class LogXThreatDetectionService:
    """Orchestrates LogX multi-model Threat Detection inside Sentinel."""

    @staticmethod
    def run_on_records(
        records: List[Dict[str, Any]],
        *,
        source_label: Optional[str] = None,
        window_seconds: int = 300,
        include_low_alerts: bool = False,
    ) -> Dict[str, Any]:
        engine = get_engine()
        assessor = RiskAssessmentEngine()
        domain = infer_domain_applicability(source_label)

        detections = engine.detect(records, window_seconds=window_seconds)
        assessments = assessor.assess_batch(detections, domain_applicability=domain)
        alerts = build_alert_records(detections, assessments, include_low=include_low_alerts)

        paired = []
        for det, risk in zip(detections, assessments):
            paired.append({
                "record_id": det["record_id"],
                "event_time": det["event_time"],
                "source_computer": det.get("source_computer"),
                "dest_computer": det.get("dest_computer"),
                "source_user_domain": det.get("source_user_domain"),
                "detection_status": risk["detection_status"],
                "risk_level": risk["risk_level"],
                "composite_risk_score": risk["composite_risk_score"],
                "risk_methodology_version": risk["risk_methodology_version"],
                "domain_applicability": risk["domain_applicability"],
                "score_breakdown": risk["score_breakdown"],
                "evidence_strength": risk["evidence_strength"],
                "model_results": det["model_results"],
                "detected_patterns": det["detected_patterns"],
                "evidence": det["evidence"],
                "recommended_action": risk["recommended_action"],
                "analyst_status": risk["analyst_status"],
                "model_metadata": det["model_metadata"],
                "limitations": det["limitations"],
            })

        return {
            "domain_applicability": domain,
            "methodology_version": RiskAssessmentEngine.METHODOLOGY_VERSION,
            "total_evaluated": len(paired),
            "alerts_generated": len(alerts),
            "detections": paired,
            "alerts": alerts,
        }

    @staticmethod
    def run_on_analysis_job(
        analysis_job_id: str,
        user_id: str,
        access_token: Optional[str] = None,
        window_seconds: int = 300,
    ) -> Optional[Dict[str, Any]]:
        job = LogRepository.get_job(analysis_job_id, user_id, access_token=access_token)
        if not job:
            return None

        events = LogRepository.list_events(analysis_job_id, user_id, access_token=access_token)
        mapped: List[Dict[str, Any]] = []
        event_uuid_by_record_id: Dict[str, str] = {}
        skipped_count = 0

        for idx, ev in enumerate(events):
            rec = _map_sentinel_event_to_auth_record(ev, idx)
            if rec is None:
                skipped_count += 1
                continue
            mapped.append(rec)
            if ev.get("id"):
                event_uuid_by_record_id[rec["record_id"]] = ev["id"]

        if not mapped:
            return {
                "analysis_job_id": analysis_job_id,
                "domain_applicability": infer_domain_applicability(job.get("detected_format")),
                "methodology_version": RiskAssessmentEngine.METHODOLOGY_VERSION,
                "total_events_in_job": len(events),
                "total_evaluated": 0,
                "skipped_ineligible": skipped_count,
                "alerts_generated": 0,
                "alerts_persisted": 0,
                "duplicates_skipped": 0,
                "detections": [],
                "alerts": [],
                "note": "No eligible authentication records with required fields were found in this analysis job.",
            }

        run_out = LogXThreatDetectionService.run_on_records(
            mapped,
            source_label=job.get("detected_format"),
            window_seconds=window_seconds,
            include_low_alerts=False,
        )

        # Deduplicate against existing detection_findings for this job using deterministic alert_id
        existing_findings = LogRepository.list_findings(analysis_job_id, user_id, access_token=access_token)
        existing_alert_ids = {
            str((f.get("evidence") or {}).get("alert_id") or "")
            for f in existing_findings
            if isinstance(f.get("evidence"), dict)
        }

        new_rows: List[Dict[str, Any]] = []
        duplicates_skipped = 0
        for al in run_out["alerts"]:
            if al["alert_id"] in existing_alert_ids:
                duplicates_skipped += 1
                continue
            existing_alert_ids.add(al["alert_id"])
            new_rows.append(
                {
                    "id": str(uuid.uuid4()),
                    "user_id": user_id,
                    "analysis_job_id": analysis_job_id,
                    "log_event_id": event_uuid_by_record_id.get(al["record_id"]),
                    "finding_source": "ml_anomaly",
                    "severity": _RISK_TO_SENTINEL_SEV.get(al["risk_level"], "medium"),
                    "title": f"LogX Detection: {al['detection_category']} ({al['alert_id']})",
                    "description": al["recommended_action"],
                    "evidence": {
                        "alert_id": al["alert_id"],
                        "record_id": al["record_id"],
                        "engine": "logx_threat_detection",
                        "detection_status": al["detection_status"],
                        "risk_level": al["risk_level"],
                        "evidence_strength": al["evidence_strength"],
                        "random_forest_suspicion_score": al["suspicion_score"],
                        "isolation_forest_anomaly_score": al["anomaly_score"],
                        "all_detected_patterns": al["all_detected_patterns"],
                        "supporting_evidence": al["supporting_evidence"],
                        "model_name": al["model_name"],
                        "model_version": al["model_version"],
                    },
                }
            )

        if new_rows:
            LogRepository.insert_findings(new_rows, access_token=access_token)

        return {
            "analysis_job_id": analysis_job_id,
            "total_events_in_job": len(events),
            "skipped_ineligible": skipped_count,
            "alerts_persisted": len(new_rows),
            "duplicates_skipped": duplicates_skipped,
            **run_out,
        }

    @staticmethod
    def get_summary(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        logx_findings = [
            f for f in findings
            if isinstance(f.get("evidence"), dict) and f["evidence"].get("engine") == "logx_threat_detection"
        ]
        risk_counts = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
        status_counts = {"SUSPICIOUS": 0, "BASELINE": 0, "INDETERMINATE": 0}
        for f in logx_findings:
            ev = f.get("evidence") or {}
            rl = str(ev.get("risk_level") or "").upper()
            ds = str(ev.get("detection_status") or "").upper()
            if rl in risk_counts:
                risk_counts[rl] += 1
            if ds in status_counts:
                status_counts[ds] += 1

        return {
            "total_alerts": len(logx_findings),
            "risk_counts": risk_counts,
            "status_counts": status_counts,
            "methodology_version": RiskAssessmentEngine.METHODOLOGY_VERSION,
            "analyst_status_persisted": False,
            "note": "Analyst triage status updates require an approved schema column on detection_findings.",
        }

    @staticmethod
    def list_results(
        user_id: str,
        filters: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        out: List[Dict[str, Any]] = []
        for f in findings:
            ev = f.get("evidence") if isinstance(f.get("evidence"), dict) else {}
            if ev.get("engine") != "logx_threat_detection":
                continue
            out.append({
                "id": f.get("id"),
                "alert_id": ev.get("alert_id"),
                "analysis_job_id": f.get("analysis_job_id"),
                "log_event_id": f.get("log_event_id"),
                "record_id": ev.get("record_id"),
                "title": f.get("title"),
                "detection_status": ev.get("detection_status"),
                "risk_level": ev.get("risk_level"),
                "evidence_strength": ev.get("evidence_strength"),
                "random_forest_suspicion_score": ev.get("random_forest_suspicion_score"),
                "isolation_forest_anomaly_score": ev.get("isolation_forest_anomaly_score"),
                "all_detected_patterns": ev.get("all_detected_patterns") or [],
                "supporting_evidence": ev.get("supporting_evidence") or [],
                "recommended_action": f.get("description"),
                "model_name": ev.get("model_name"),
                "model_version": ev.get("model_version"),
                "analyst_status": "PENDING_REVIEW",
                "created_at": f.get("created_at"),
            })

        risk_f = (filters.get("risk_level") or "").strip().upper()
        status_f = (filters.get("detection_status") or "").strip().upper()
        job_f = (filters.get("analysis_job_id") or "").strip()
        q = (filters.get("search") or "").strip().lower()

        if risk_f:
            out = [r for r in out if str(r.get("risk_level") or "").upper() == risk_f]
        if status_f:
            out = [r for r in out if str(r.get("detection_status") or "").upper() == status_f]
        if job_f:
            out = [r for r in out if r.get("analysis_job_id") == job_f]
        if q:
            out = [
                r for r in out
                if q in str(r.get("title") or "").lower()
                or q in str(r.get("alert_id") or "").lower()
                or q in str(r.get("all_detected_patterns") or "").lower()
            ]
        return out

    @staticmethod
    def get_result_detail(
        detection_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        rows = LogXThreatDetectionService.list_results(user_id, {}, access_token=access_token)
        return next(
            (r for r in rows if r["id"] == detection_id or r["alert_id"] == detection_id),
            None,
        )

    @staticmethod
    def get_model_analysis() -> Dict[str, Any]:
        prod_dir = default_logx_production_dir()
        registry = json.loads((prod_dir / "registry.json").read_text(encoding="utf-8"))
        models_info: Dict[str, Any] = {}
        for key, entry in registry.get("models", {}).items():
            meta = json.loads((prod_dir / entry["metadata_file"]).read_text(encoding="utf-8"))
            models_info[key] = {
                "model_name": meta.get("model_name"),
                "model_version": meta.get("model_version"),
                "algorithm": meta.get("algorithm"),
                "feature_count": meta.get("feature_count"),
                "suspicion_thresholds": meta.get("suspicion_thresholds"),
                "evaluation_summary": meta.get("evaluation_summary"),
                "known_limitations": meta.get("known_limitations"),
                "intended_use": meta.get("intended_use"),
            }
        return {
            "registry_version": registry.get("registry_version"),
            "default_model": registry.get("default_model"),
            "methodology_version": RiskAssessmentEngine.METHODOLOGY_VERSION,
            "models": models_info,
            "pu_metrics_note": "Positive-Unlabeled evaluation reports recall@5% and AP retrieval; accuracy, precision, and F1 are Not Available without confirmed benign labels.",
        }
