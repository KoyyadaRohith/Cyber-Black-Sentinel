"""Incident Management CRUD & SOC Logset Investigation service (13-table schema, zero migrations)."""

from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from app.repositories.base import get_store
from app.repositories.incident_repository import IncidentRepository
from app.repositories.log_repository import LogRepository
from app.services.log_service import classify_persisted_event
from app.services.report_service import ReportService
from app.utils.validators import (
    VALID_INCIDENT_STATUSES,
    VALID_SEVERITIES,
    VALID_SOURCE_MODULES,
)

_STATUS_ALIAS_MAP = {
    "open": "open",
    "in progress": "investigating",
    "in_progress": "investigating",
    "investigating": "investigating",
    "completed": "resolved",
    "resolved": "resolved",
}

_STATUS_LABEL_MAP = {
    "open": "Open",
    "investigating": "In Progress",
    "resolved": "Completed",
}

_SEVERITY_RANK = {
    "critical": 4,
    "high": 3,
    "medium": 2,
    "low": 1,
    "informational": 0,
}


def _normalize_status(raw: Optional[str]) -> str:
    val = str(raw or "open").strip().lower()
    return _STATUS_ALIAS_MAP.get(val, val)


def _format_status_label(status: Optional[str]) -> str:
    return _STATUS_LABEL_MAP.get(str(status or "").lower(), str(status or "Open").title())


def _extract_event_name(ev: Dict[str, Any]) -> str:
    norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
    extra = norm.get("extra") if isinstance(norm.get("extra"), dict) else {}
    return (
        ev.get("event_type")
        or norm.get("event_type")
        or norm.get("process_name")
        or extra.get("op")
        or norm.get("action")
        or norm.get("message")
        or ev.get("event_source")
        or "N/A"
    )


def _derive_event_classification(
    ev: Dict[str, Any],
    ev_findings: List[Dict[str, Any]],
) -> str:
    return classify_persisted_event(ev, ev_findings)["classification"]


def _extract_risk_score(
    ev: Dict[str, Any],
    ev_findings: List[Dict[str, Any]],
) -> Optional[float]:
    for f in ev_findings:
        ev_data = f.get("evidence") if isinstance(f.get("evidence"), dict) else {}
        for key in ("risk_score", "score"):
            val = ev_data.get(key)
            if isinstance(val, (int, float)):
                return round(float(val), 2)
    score = ev.get("anomaly_score")
    if isinstance(score, (int, float)):
        return round(float(score), 4)
    return None


def _extract_ml_details(
    ev: Dict[str, Any],
    ev_findings: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Extract persisted LogX ML / risk fields without modifying or fabricating scores."""
    norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
    sources: List[Dict[str, Any]] = []
    for f in ev_findings:
        if isinstance(f.get("evidence"), dict):
            sources.append(f["evidence"])
    sources.append(norm)

    def _pick(*keys):
        for src in sources:
            for k in keys:
                val = src.get(k)
                if val is not None and val != "":
                    return val
        return None

    matched_patterns: List[str] = []
    for src in sources:
        p = src.get("matched_patterns") or src.get("patterns") or src.get("detection_patterns")
        if isinstance(p, list):
            for item in p:
                s = str(item).strip()
                if s and s not in matched_patterns:
                    matched_patterns.append(s)

    return {
        "rf_score": _pick("rf_score", "rf_suspicion_score", "random_forest_score"),
        "dt_score": _pick("dt_score", "decision_tree_score"),
        "if_score": _pick("if_score", "isolation_forest_score"),
        "freq_score": _pick("freq_score", "frequency_baseline_score"),
        "risk_score": _extract_risk_score(ev, ev_findings),
        "risk_classification": _pick("risk_level", "risk_classification"),
        "model_disagreement": _pick("model_disagreement"),
        "evidence_strength": _pick("evidence_strength"),
        "matched_patterns": matched_patterns,
        "detection_reason": _pick("detection_reason", "reason", "rule_title"),
    }


def _build_ti_details_map(user_id: str, access_token: Optional[str]) -> Dict[str, Dict[str, Any]]:
    """Read existing saved Threat Intelligence lookups for the user (zero external API calls)."""
    try:
        store = get_store()
        indicators = store.select("threat_indicators", {"user_id": user_id}, access_token=access_token)
        lookups = store.select("threat_intel_lookups", {"user_id": user_id}, access_token=access_token)
    except Exception:
        return {}

    ind_value_by_id = {
        str(ind.get("id")): str(ind.get("normalized_value") or ind.get("indicator_value") or "").strip()
        for ind in (indicators or [])
        if ind.get("id")
    }

    details: Dict[str, Dict[str, Any]] = {}
    for lk in lookups or []:
        ip = ind_value_by_id.get(str(lk.get("indicator_id") or ""))
        if not ip:
            continue
        entry = details.setdefault(
            ip,
            {
                "ip": ip,
                "score": None,
                "virustotal": None,
                "abuseipdb": None,
                "ip_classification": None,
                "combined_assessment": None,
            },
        )
        tool = str(lk.get("tool_name") or "").lower()
        res = lk.get("result_data") if isinstance(lk.get("result_data"), dict) else {}

        if tool == "virustotal":
            entry["virustotal"] = {
                "status": lk.get("lookup_status"),
                "malicious": res.get("malicious"),
                "suspicious": res.get("suspicious"),
            }
            if isinstance(res.get("malicious"), (int, float)):
                prev = entry["score"]
                if prev is None or float(res["malicious"]) > prev:
                    entry["score"] = float(res["malicious"])
        elif tool == "abuseipdb":
            conf = res.get("abuseConfidenceScore")
            if conf is None:
                conf = res.get("abuse_confidence_score")
            entry["abuseipdb"] = {
                "status": lk.get("lookup_status"),
                "abuse_confidence_score": conf,
                "total_reports": res.get("totalReports") or res.get("total_reports"),
            }
            if isinstance(conf, (int, float)):
                prev = entry["score"]
                if prev is None or float(conf) > prev:
                    entry["score"] = float(conf)

        if res.get("ip_classification") and not entry["ip_classification"]:
            entry["ip_classification"] = res.get("ip_classification")
        if res.get("combined_assessment") and not entry["combined_assessment"]:
            entry["combined_assessment"] = res.get("combined_assessment")

    return details


def _attach_logset_metadata(
    incident: Dict[str, Any],
    evidence_rows: List[Dict[str, Any]],
) -> Dict[str, Any]:
    out = dict(incident)
    logset_ev = next(
        (ev for ev in evidence_rows if ev.get("evidence_type") == "analysis_job"),
        None,
    )
    if logset_ev:
        ev_data = logset_ev.get("evidence_data") if isinstance(logset_ev.get("evidence_data"), dict) else {}
        out["analysis_job_id"] = logset_ev.get("source_record_id") or ev_data.get("analysis_job_id")
        out["logset_name"] = ev_data.get("original_filename") or logset_ev.get("title") or "N/A"
    else:
        out["analysis_job_id"] = out.get("analysis_job_id") or None
        out["logset_name"] = out.get("logset_name") or "N/A"
    out["status_label"] = _format_status_label(out.get("status"))
    return out


def _record_activity(
    incident_id: str,
    user_id: str,
    event_type: str,
    title: str,
    detail: str,
    access_token: Optional[str] = None,
) -> None:
    """Append a real chronological activity entry in incident_evidence (zero migrations)."""
    now = datetime.now(timezone.utc).isoformat()
    IncidentRepository.add_evidence(
        [
            {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "incident_id": incident_id,
                "evidence_type": "activity_log",
                "source_module": "manual",
                "source_record_id": None,
                "title": title,
                "description": detail,
                "evidence_data": {
                    "activity_type": event_type,
                    "recorded_at": now,
                },
            }
        ],
        access_token=access_token,
    )


class IncidentService:
    @staticmethod
    def create_incident(
        user_id: str,
        data: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        title = (data.get("title") or "").strip()
        description = (data.get("description") or "").strip()
        severity = (data.get("severity") or "medium").strip().lower()
        status = _normalize_status(data.get("status"))
        analysis_job_id = str(data.get("analysis_job_id") or "").strip() or None
        raw_source_module = (data.get("source_module") or "").strip().lower().replace(" ", "_")
        source_module = raw_source_module or ("log_analysis" if analysis_job_id else "manual")

        if not title:
            raise ValueError("Incident title is required.")
        if not description:
            raise ValueError("Incident description is required.")
        if severity not in VALID_SEVERITIES:
            raise ValueError(f"Invalid severity '{severity}'. Must be one of {sorted(VALID_SEVERITIES)}.")
        if status not in VALID_INCIDENT_STATUSES:
            raise ValueError(f"Invalid status '{status}'. Must be one of {sorted(VALID_INCIDENT_STATUSES)}.")
        if source_module not in VALID_SOURCE_MODULES:
            raise ValueError(f"Invalid source_module '{source_module}'.")

        linked_job: Optional[Dict[str, Any]] = None
        if analysis_job_id:
            linked_job = LogRepository.get_job(
                analysis_job_id, user_id, access_token=access_token
            )
            if not linked_job:
                raise ValueError("Selected logset was not found or does not belong to your account.")
            if not raw_source_module:
                source_module = "log_analysis"

        incident_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()

        incident = IncidentRepository.create_incident(
            {
                "id": incident_id,
                "user_id": user_id,
                "title": title,
                "description": description,
                "severity": severity,
                "status": status,
                "source_module": source_module,
                "created_at": now,
                "updated_at": now,
            },
            access_token=access_token,
        )

        evidence_items = list(data.get("evidence") or [])
        if linked_job:
            already_linked = any(
                isinstance(ev, dict)
                and (ev.get("source_record_id") or ev.get("reference_id")) == str(linked_job["id"])
                for ev in evidence_items
            )
            if not already_linked:
                total_events = int(linked_job.get("total_events") or 0)
                evidence_items.insert(
                    0,
                    {
                        "evidence_type": "analysis_job",
                        "source_module": "log_analysis",
                        "source_record_id": str(linked_job["id"]),
                        "title": linked_job.get("original_filename") or "Analysed Logset",
                        "description": f"Linked analysed logset ({total_events} records)",
                        "evidence_data": {
                            "analysis_job_id": linked_job["id"],
                            "original_filename": linked_job.get("original_filename"),
                            "detected_format": linked_job.get("detected_format"),
                            "processing_status": linked_job.get("processing_status"),
                            "total_events": total_events,
                            "anomaly_count": int(linked_job.get("anomaly_count") or 0),
                            "normal_count": int(linked_job.get("normal_count") or 0),
                            "completed_at": linked_job.get("completed_at"),
                            "created_at": linked_job.get("created_at"),
                        },
                    },
                )
        saved_evidence = []
        if evidence_items:
            ev_rows = []
            for ev in evidence_items:
                if not isinstance(ev, dict):
                    continue
                ref_id = ev.get("source_record_id") or ev.get("reference_id")
                ev_title = (ev.get("title") or "").strip()
                if not ref_id and not ev_title:
                    continue
                ev_src = (ev.get("source_module") or source_module).strip().lower().replace(" ", "_")
                if ev_src not in VALID_SOURCE_MODULES:
                    ev_src = source_module
                ev_rows.append(
                    {
                        "id": str(uuid.uuid4()),
                        "user_id": user_id,
                        "incident_id": incident_id,
                        "evidence_type": (ev.get("evidence_type") or "manual_note").strip(),
                        "source_module": ev_src,
                        "source_record_id": str(ref_id) if ref_id else None,
                        "title": ev_title or f"Evidence ({ev.get('evidence_type', 'reference')})",
                        "description": (ev.get("description") or ev.get("notes") or "").strip(),
                        "evidence_data": ev.get("evidence_data") or {},
                        "storage_bucket": ev.get("storage_bucket"),
                        "storage_path": ev.get("storage_path"),
                    }
                )
            if ev_rows:
                saved_evidence = IncidentRepository.add_evidence(ev_rows, access_token=access_token)

        enriched = _attach_logset_metadata(incident, saved_evidence)
        enriched["evidence"] = saved_evidence
        return enriched

    @staticmethod
    def get_incident(
        incident_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        inc = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return None
        ev_rows = IncidentRepository.list_evidence(incident_id, user_id, access_token=access_token)
        enriched = _attach_logset_metadata(inc, ev_rows)
        enriched["evidence"] = ev_rows
        return enriched

    @staticmethod
    def get_overview(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        rows = IncidentRepository.list_incidents(user_id, access_token=access_token)
        by_sev = {"critical": 0, "high": 0, "medium": 0, "low": 0}
        open_cnt = 0
        inv_cnt = 0
        res_cnt = 0
        for r in rows:
            st = (r.get("status") or "").lower()
            sv = (r.get("severity") or "").lower()
            if st == "open":
                open_cnt += 1
            elif st == "investigating":
                inv_cnt += 1
            elif st == "resolved":
                res_cnt += 1
            if sv in by_sev:
                by_sev[sv] += 1

        return {
            "total": len(rows),
            "open": open_cnt,
            "investigating": inv_cnt,
            "resolved": res_cnt,
            "critical": by_sev["critical"],
            "by_severity": by_sev,
        }

    @staticmethod
    def list_incidents(
        user_id: str,
        status: Optional[str] = None,
        severity: Optional[str] = None,
        source_module: Optional[str] = None,
        search: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        rows = IncidentRepository.list_incidents(user_id, access_token=access_token)
        q = (search or "").strip().lower()
        st = _normalize_status(status) if status else None
        sv = severity.lower() if severity else None
        sm = source_module.lower().replace(" ", "_") if source_module else None
        df = (date_from or "").strip()
        dt = (date_to or "").strip()

        # Single batch query for all user evidence to eliminate N+1 lookup per incident
        all_evidence = IncidentRepository.list_all_user_evidence(user_id, access_token=access_token)
        ev_by_incident: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        for ev in all_evidence:
            inc_key = str(ev.get("incident_id") or "")
            if inc_key:
                ev_by_incident[inc_key].append(ev)

        enriched_rows: List[Dict[str, Any]] = []
        for r in rows:
            ev_rows = ev_by_incident.get(str(r["id"]), [])
            item = _attach_logset_metadata(r, ev_rows)
            if st and item.get("status") != st:
                continue
            if sv and item.get("severity") != sv:
                continue
            if sm and item.get("source_module") != sm:
                continue
            created = (item.get("created_at") or "")[:10]
            if df and created and created < df:
                continue
            if dt and created and created > dt:
                continue
            if q and q not in (
                item.get("title", "").lower()
                + " "
                + item.get("description", "").lower()
                + " "
                + item.get("incident_number", "").lower()
                + " "
                + item.get("logset_name", "").lower()
            ):
                continue
            enriched_rows.append(item)

        sort_field = "updated_at" if sort_by == "updated_at" else "created_at"
        reverse = sort_order != "asc"
        return sorted(enriched_rows, key=lambda r: r.get(sort_field, ""), reverse=reverse)

    @staticmethod
    def update_incident(
        incident_id: str,
        user_id: str,
        updates: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        existing = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not existing:
            return None

        allowed: Dict[str, Any] = {}
        if "title" in updates:
            val = (updates["title"] or "").strip()
            if not val:
                raise ValueError("Incident title cannot be empty.")
            allowed["title"] = val
        if "description" in updates:
            val = (updates["description"] or "").strip()
            if not val:
                raise ValueError("Incident description cannot be empty.")
            allowed["description"] = val
        if "severity" in updates:
            sev = str(updates["severity"]).strip().lower()
            if sev not in VALID_SEVERITIES:
                raise ValueError("Invalid severity value.")
            allowed["severity"] = sev
        if "status" in updates:
            st = _normalize_status(updates["status"])
            if st not in VALID_INCIDENT_STATUSES:
                raise ValueError("Invalid incident status value.")
            allowed["status"] = st

        if not allowed:
            return IncidentService.get_incident(incident_id, user_id, access_token=access_token)

        old_status = (existing.get("status") or "open").lower()
        old_severity = (existing.get("severity") or "medium").lower()

        updated = IncidentRepository.update_incident(incident_id, user_id, allowed, access_token=access_token)
        if not updated:
            return None

        # Append authentic activity entries for status/severity transitions
        if "status" in allowed and allowed["status"] != old_status:
            new_st = allowed["status"]
            if new_st == "investigating":
                _record_activity(
                    incident_id,
                    user_id,
                    "investigation_started",
                    "Investigation started",
                    f"Status changed from {_format_status_label(old_status)} to In Progress.",
                    access_token=access_token,
                )
            elif new_st == "resolved":
                res_note = (updates.get("resolution_note") or "").strip()
                if res_note:
                    IncidentService.add_investigation_note(
                        incident_id,
                        user_id,
                        content=res_note,
                        analyst_name=updates.get("analyst_name") or "SOC Analyst",
                        analyst_email=updates.get("analyst_email") or "",
                        is_resolution=True,
                        access_token=access_token,
                    )
                _record_activity(
                    incident_id,
                    user_id,
                    "incident_completed",
                    "Incident completed",
                    f"Status changed from {_format_status_label(old_status)} to Completed.",
                    access_token=access_token,
                )
            else:
                _record_activity(
                    incident_id,
                    user_id,
                    "status_changed",
                    "Status changed",
                    f"Status changed from {_format_status_label(old_status)} to {_format_status_label(new_st)}.",
                    access_token=access_token,
                )

        if "severity" in allowed and allowed["severity"] != old_severity:
            _record_activity(
                incident_id,
                user_id,
                "severity_changed",
                "Severity changed",
                f"Severity changed from {old_severity.title()} to {allowed['severity'].title()}.",
                access_token=access_token,
            )

        ev_rows = IncidentRepository.list_evidence(incident_id, user_id, access_token=access_token)
        enriched = _attach_logset_metadata(updated, ev_rows)
        enriched["evidence"] = ev_rows
        return enriched

    @staticmethod
    def record_custom_activity(
        incident_id: str,
        user_id: str,
        activity_type: str,
        title: str,
        detail: str,
        access_token: Optional[str] = None,
    ) -> bool:
        inc = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return False
        _record_activity(incident_id, user_id, activity_type, title, detail, access_token=access_token)
        return True

    @staticmethod
    def get_investigation(
        incident_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inc = IncidentService.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return None

        ev_rows = inc.get("evidence") or []
        analysis_job_id = inc.get("analysis_job_id")
        logset: Optional[Dict[str, Any]] = None
        events: List[Dict[str, Any]] = []
        findings: List[Dict[str, Any]] = []

        if analysis_job_id:
            logset = LogRepository.get_job(analysis_job_id, user_id, access_token=access_token)
            if logset:
                events = LogRepository.list_events(analysis_job_id, user_id, access_token=access_token)
                findings = LogRepository.list_findings(analysis_job_id, user_id, access_token=access_token)

        findings_by_event: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        for f in findings:
            eid = f.get("log_event_id")
            if eid:
                findings_by_event[str(eid)].append(f)

        ti_details_map = _build_ti_details_map(user_id, access_token=access_token)

        log_records: List[Dict[str, Any]] = []
        suspicious_logs = 0
        normal_logs = 0
        unprocessed_logs = 0
        highest_rank = -1
        highest_sev = "N/A"
        ip_stats: Dict[str, Dict[str, int]] = defaultdict(lambda: {"event_count": 0, "finding_count": 0})
        risk_candidates: List[Dict[str, Any]] = []
        seen_event_ids = set()

        for idx, ev in enumerate(events, start=1):
            ev_id = str(ev.get("id") or f"idx-{ev.get('record_index') or idx}")
            if ev_id in seen_event_ids:
                continue
            seen_event_ids.add(ev_id)

            norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
            extra = norm.get("extra") if isinstance(norm.get("extra"), dict) else {}
            ev_findings = findings_by_event.get(ev_id, [])
            canonical = classify_persisted_event(ev, ev_findings)
            det_status = canonical["classification"]

            if det_status == "Suspicious":
                suspicious_logs += 1
            elif det_status == "Normal":
                normal_logs += 1
            else:
                unprocessed_logs += 1

            ev_sev_raw = str(canonical.get("severity") or "informational").lower()
            if ev_findings or ev_sev_raw not in ("informational", ""):
                ev_sev = ev_sev_raw.capitalize()
                ev_rank = _SEVERITY_RANK.get(ev_sev_raw, -1)
                if ev_rank > highest_rank:
                    highest_rank = ev_rank
                    highest_sev = ev_sev
            else:
                ev_sev = "N/A"

            src_ip = ev.get("source_ip") or norm.get("source_ip") or extra.get("addr") or None
            dst_ip = ev.get("destination_ip") or norm.get("destination_ip") or norm.get("dest_ip") or None
            username = ev.get("username") or norm.get("username") or extra.get("acct") or None
            auth_type = extra.get("op") or extra.get("auth_type") or None

            if src_ip:
                ip_stats[str(src_ip)]["event_count"] += 1
                ip_stats[str(src_ip)]["finding_count"] += len(ev_findings)

            ti_entry = ti_details_map.get(str(src_ip)) or ti_details_map.get(str(dst_ip)) or None
            ti_score = f"{ti_entry['score']:g}" if ti_entry and ti_entry.get("score") is not None else None
            ml_details = _extract_ml_details(ev, ev_findings)
            if not ml_details.get("detection_reason") and canonical.get("detection_reason"):
                ml_details["detection_reason"] = canonical["detection_reason"]

            if any(
                ml_details.get(k) is not None
                for k in ("rf_score", "dt_score", "if_score", "freq_score", "risk_score")
            ):
                risk_candidates.append(ml_details)

            log_records.append(
                {
                    "id": ev_id,
                    "record_number": ev.get("record_index") or idx,
                    "event_id": ev.get("event_id") or None,
                    "event_name": _extract_event_name(ev),
                    "event_type": ev.get("event_type") or norm.get("event_type") or None,
                    "auth_type": auth_type,
                    "event_timestamp": ev.get("event_timestamp"),
                    "event_source": ev.get("event_source"),
                    "hostname": ev.get("hostname"),
                    "username": username,
                    "source_ip": src_ip,
                    "destination_ip": dst_ip,
                    "source_port": ev.get("source_port"),
                    "destination_port": ev.get("destination_port"),
                    "protocol": ev.get("protocol"),
                    "detection_status": det_status,
                    "detection_source": canonical["detection_source"],
                    "detection_reason": canonical["detection_reason"],
                    "evaluation_status": canonical["evaluation_status"],
                    "severity": ev_sev,
                    "risk_score": ml_details["risk_score"],
                    "threat_intel_score": ti_score,
                    "threat_intel": ti_entry,
                    "ml_prediction": ev.get("ml_prediction") or "Model Unavailable",
                    "anomaly_score": ev.get("anomaly_score"),
                    "ml_details": ml_details,
                    "findings": ev_findings,
                    "normalised_event": norm,
                    "raw_event": ev.get("raw_event") or {},
                }
            )

        for f in findings:
            f_sev = str(f.get("severity") or "").lower()
            rank = _SEVERITY_RANK.get(f_sev, -1)
            if rank > highest_rank:
                highest_rank = rank
                highest_sev = f_sev.capitalize()

        total_logs = len(log_records)
        if suspicious_logs > 0:
            overall_assessment = "Suspicious"
        elif normal_logs > 0:
            overall_assessment = "Normal"
        else:
            overall_assessment = "N/A"

        # Aggregate actual persisted Risk Analysis (highest risk event, zero fabrication)
        risk_analysis: Optional[Dict[str, Any]] = None
        if risk_candidates:
            top = max(
                risk_candidates,
                key=lambda r: float(r["risk_score"]) if isinstance(r.get("risk_score"), (int, float)) else -1.0,
            )
            all_patterns: List[str] = []
            for r in risk_candidates:
                for p in r.get("matched_patterns") or []:
                    if p not in all_patterns:
                        all_patterns.append(p)
            risk_analysis = {
                "rf_score": top.get("rf_score"),
                "dt_score": top.get("dt_score"),
                "if_score": top.get("if_score"),
                "freq_score": top.get("freq_score"),
                "risk_score": top.get("risk_score"),
                "risk_classification": top.get("risk_classification"),
                "model_disagreement": top.get("model_disagreement"),
                "evidence_strength": top.get("evidence_strength"),
                "matched_patterns": all_patterns,
                "scored_event_count": len(risk_candidates),
            }

        # Build Threat Intelligence indicator summary for side panel
        threat_indicators = []
        for ip, stats in sorted(
            ip_stats.items(),
            key=lambda kv: (kv[1]["finding_count"], kv[1]["event_count"]),
            reverse=True,
        ):
            ti = ti_details_map.get(ip) or {}
            threat_indicators.append(
                {
                    "ip": ip,
                    "internal_event_count": stats["event_count"],
                    "internal_finding_count": stats["finding_count"],
                    "ip_classification": ti.get("ip_classification"),
                    "virustotal": ti.get("virustotal"),
                    "abuseipdb": ti.get("abuseipdb"),
                    "combined_assessment": ti.get("combined_assessment"),
                    "score": ti.get("score"),
                }
            )

        notes = [
            {
                "id": row.get("id"),
                "content": row.get("description") or "",
                "analyst_name": (row.get("evidence_data") or {}).get("analyst_name") or "SOC Analyst",
                "analyst_email": (row.get("evidence_data") or {}).get("analyst_email") or "",
                "is_resolution": bool((row.get("evidence_data") or {}).get("is_resolution")),
                "created_at": (row.get("evidence_data") or {}).get("recorded_at") or row.get("created_at"),
            }
            for row in ev_rows
            if row.get("evidence_type") == "investigation_note"
        ]
        notes.sort(key=lambda n: n.get("created_at") or "", reverse=True)
        resolution_summary = next((n for n in notes if n.get("is_resolution")), None)

        activity_history: List[Dict[str, Any]] = [
            {
                "type": "created",
                "title": f"Incident {inc.get('incident_number') or ''} created",
                "detail": f"Severity: {str(inc.get('severity') or 'medium').title()} | Status: {_format_status_label(inc.get('status'))}",
                "timestamp": inc.get("created_at"),
            }
        ]
        for row in ev_rows:
            etype = row.get("evidence_type")
            edata = row.get("evidence_data") if isinstance(row.get("evidence_data"), dict) else {}
            if etype == "activity_log":
                activity_history.append(
                    {
                        "type": edata.get("activity_type") or "activity",
                        "title": row.get("title") or "Activity",
                        "detail": row.get("description") or "",
                        "timestamp": edata.get("recorded_at") or row.get("created_at"),
                    }
                )
            elif etype == "analysis_job":
                activity_history.append(
                    {
                        "type": "evidence_associated",
                        "title": f"Logset linked: {row.get('title') or 'Analysed Logset'}",
                        "detail": row.get("description") or "",
                        "timestamp": row.get("created_at"),
                    }
                )
            elif etype == "investigation_note":
                text = row.get("description") or ""
                activity_history.append(
                    {
                        "type": "note_added",
                        "title": f"{'Resolution note' if edata.get('is_resolution') else 'Investigation note'} added by {edata.get('analyst_name') or 'SOC Analyst'}",
                        "detail": (text[:120] + "...") if len(text) > 120 else text,
                        "timestamp": edata.get("recorded_at") or row.get("created_at"),
                    }
                )
            else:
                activity_history.append(
                    {
                        "type": "evidence_associated",
                        "title": f"Evidence associated: {row.get('title') or etype}",
                        "detail": row.get("description") or "",
                        "timestamp": row.get("created_at"),
                    }
                )
        activity_history.sort(key=lambda a: a.get("timestamp") or "", reverse=True)

        return {
            "incident": inc,
            "logset": logset,
            "summary": {
                "total_logs": total_logs,
                "total_classified": suspicious_logs + normal_logs,
                "suspicious_logs": suspicious_logs,
                "normal_logs": normal_logs,
                "unprocessed_logs": unprocessed_logs,
                "highest_severity": highest_sev,
                "overall_assessment": overall_assessment,
            },
            "logs": log_records,
            "findings": findings,
            "risk_analysis": risk_analysis,
            "threat_indicators": threat_indicators,
            "notes": notes,
            "resolution_summary": resolution_summary,
            "activity_history": activity_history,
        }

    @staticmethod
    def add_investigation_note(
        incident_id: str,
        user_id: str,
        content: str,
        analyst_name: str = "SOC Analyst",
        analyst_email: str = "",
        is_resolution: bool = False,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inc = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return None
        text = (content or "").strip()
        if not text:
            raise ValueError("Investigation note cannot be empty.")

        now = datetime.now(timezone.utc).isoformat()
        row = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "incident_id": incident_id,
            "evidence_type": "investigation_note",
            "source_module": "manual",
            "source_record_id": None,
            "title": "Resolution Summary" if is_resolution else "Investigation Note",
            "description": text,
            "evidence_data": {
                "analyst_name": (analyst_name or "SOC Analyst").strip(),
                "analyst_email": (analyst_email or "").strip(),
                "is_resolution": bool(is_resolution),
                "recorded_at": now,
            },
        }
        saved = IncidentRepository.add_evidence([row], access_token=access_token)
        IncidentRepository.update_incident(incident_id, user_id, {}, access_token=access_token)
        item = saved[0] if saved else row
        return {
            "id": item.get("id"),
            "content": item.get("description") or text,
            "analyst_name": (item.get("evidence_data") or {}).get("analyst_name") or analyst_name,
            "analyst_email": (item.get("evidence_data") or {}).get("analyst_email") or analyst_email,
            "is_resolution": bool(is_resolution),
            "created_at": now,
        }

    @staticmethod
    def generate_notes_pdf(
        incident_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inv = IncidentService.get_investigation(incident_id, user_id, access_token=access_token)
        if not inv:
            return None
        inc = inv["incident"]
        notes = inv["notes"]
        note_lines = [
            f"[{n.get('created_at') or '—'}] {n.get('analyst_name') or 'SOC Analyst'}"
            f"{' (Resolution)' if n.get('is_resolution') else ''}: {n.get('content')}"
            for n in notes
        ] or ["No investigation notes recorded."]

        sections = [
            {
                "heading": "Incident Information",
                "body": [
                    f"Incident ID: {inc.get('incident_number', '—')}",
                    f"Title: {inc.get('title', '—')}",
                    f"Logset: {inc.get('logset_name', 'N/A')}",
                    f"Status: {_format_status_label(inc.get('status'))}",
                ],
            },
            {
                "heading": f"Investigation Notes ({len(notes)})",
                "body": note_lines,
            },
        ]
        report_name = f"Investigation Notes - {inc.get('incident_number') or inc.get('title')}"
        return ReportService.generate_and_register(
            user_id=user_id,
            report_name=report_name,
            report_category="incident_management",
            source_module="incident_management",
            sections=sections,
            source_references=[incident_id],
            access_token=access_token,
        )

    @staticmethod
    def add_evidence_item(
        incident_id: str,
        user_id: str,
        data: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inc = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return None

        title = (data.get("title") or "").strip()
        if not title:
            raise ValueError("Evidence title is required.")
        evidence_type = (data.get("evidence_type") or "").strip()
        if not evidence_type:
            raise ValueError("Evidence type is required.")

        src_mod = (data.get("source_module") or "manual").strip().lower().replace(" ", "_")
        if src_mod not in VALID_SOURCE_MODULES:
            raise ValueError(f"Invalid source_module '{src_mod}'.")

        ref_id = data.get("source_record_id") or data.get("reference_id")
        row = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "incident_id": incident_id,
            "evidence_type": evidence_type,
            "source_module": src_mod,
            "source_record_id": str(ref_id).strip() if ref_id else None,
            "title": title,
            "description": (data.get("description") or "").strip(),
            "evidence_data": data.get("evidence_data") if isinstance(data.get("evidence_data"), dict) else {},
            "storage_bucket": data.get("storage_bucket"),
            "storage_path": data.get("storage_path"),
        }
        saved = IncidentRepository.add_evidence([row], access_token=access_token)
        IncidentRepository.update_incident(incident_id, user_id, {}, access_token=access_token)
        return saved[0] if saved else None

    @staticmethod
    def remove_evidence_item(
        incident_id: str,
        evidence_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> bool:
        inc = IncidentRepository.get_incident(incident_id, user_id, access_token=access_token)
        if not inc:
            return False
        removed = IncidentRepository.remove_evidence(incident_id, evidence_id, user_id, access_token=access_token)
        if removed > 0:
            IncidentRepository.update_incident(incident_id, user_id, {}, access_token=access_token)
            return True
        return False

    @staticmethod
    def generate_incident_pdf(
        incident_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inv = IncidentService.get_investigation(incident_id, user_id, access_token=access_token)
        if not inv:
            return None

        inc = inv["incident"]
        logset = inv["logset"]
        summary = inv["summary"]
        logs = inv["logs"]
        findings = inv["findings"]
        risk = inv["risk_analysis"]
        ti_list = inv["threat_indicators"]
        notes = inv["notes"]
        resolution = inv["resolution_summary"]
        activity = inv["activity_history"]

        status_label = _format_status_label(inc.get("status"))

        log_lines = [
            f"#{r['record_number']} | {r['event_timestamp'] or 'N/A'} | EventID: {r['event_id'] or 'N/A'} | "
            f"{r['event_name']} | Src: {r['source_ip'] or 'N/A'} -> Dst: {r['destination_ip'] or 'N/A'} | "
            f"Status: {r['detection_status']} | Severity: {r['severity']} | "
            f"Risk: {r['risk_score'] if r['risk_score'] is not None else 'N/A'} | "
            f"TI: {r['threat_intel_score'] or 'N/A'}"
            for r in logs[:250]
        ] or ["No log records linked to this incident."]

        finding_lines = [
            f"[{str(f.get('severity') or 'N/A').upper()}] {f.get('title', 'Finding')} — {f.get('description', '')}"
            for f in findings
        ] or ["No detection findings recorded for the linked logset."]

        risk_lines = (
            [
                f"PU-Bagging Random Forest: {risk.get('rf_score') if risk.get('rf_score') is not None else 'N/A'}",
                f"PU-Bagging Decision Tree: {risk.get('dt_score') if risk.get('dt_score') is not None else 'N/A'}",
                f"Isolation Forest: {risk.get('if_score') if risk.get('if_score') is not None else 'N/A'}",
                f"Frequency Baseline: {risk.get('freq_score') if risk.get('freq_score') is not None else 'N/A'}",
                f"Overall Risk Score: {risk.get('risk_score') if risk.get('risk_score') is not None else 'N/A'}",
                f"Risk Classification: {risk.get('risk_classification') or 'N/A'}",
                f"Model Disagreement: {risk.get('model_disagreement') if risk.get('model_disagreement') is not None else 'N/A'}",
                f"Evidence Strength: {risk.get('evidence_strength') or 'N/A'}",
                f"Matched Patterns: {', '.join(risk.get('matched_patterns') or []) or 'None'}",
                "Note: Model scores are not calibrated probabilities.",
            ]
            if risk
            else ["No ML risk outputs persisted for this logset."]
        )

        ti_lines = [
            f"{t['ip']} | Class: {t.get('ip_classification') or 'N/A'} | "
            f"VT: {(t.get('virustotal') or {}).get('malicious', 'N/A')} malicious | "
            f"AbuseIPDB: {(t.get('abuseipdb') or {}).get('abuse_confidence_score', 'N/A')}% | "
            f"Internal Events: {t['internal_event_count']} ({t['internal_finding_count']} findings)"
            for t in ti_list[:50]
        ] or ["No source IP indicators found in the linked logset."]

        note_lines = [
            f"[{n.get('created_at') or '—'}] {n.get('analyst_name') or 'SOC Analyst'}"
            f"{' (Resolution)' if n.get('is_resolution') else ''}: {n.get('content')}"
            for n in notes
        ] or ["No investigation notes recorded."]

        activity_lines = [
            f"[{a.get('timestamp') or '—'}] {a.get('title')} — {a.get('detail')}"
            for a in activity
        ] or ["No activity recorded."]

        sections = [
            {
                "heading": "Incident Information",
                "body": [
                    f"Incident ID: {inc.get('incident_number', '—')}",
                    f"Title: {inc.get('title', '—')}",
                    f"Description: {inc.get('description') or 'N/A'}",
                    f"Severity: {str(inc.get('severity', '—')).title()}",
                    f"Status: {status_label}",
                    f"Created At: {inc.get('created_at', '—')}",
                    f"Last Updated: {inc.get('updated_at', '—')}",
                ],
            },
            {
                "heading": "Logset Overview & Detection Distribution",
                "body": [
                    f"Logset Name: {(logset or {}).get('original_filename') or inc.get('logset_name') or 'N/A'}",
                    f"Analysis Job ID: {inc.get('analysis_job_id') or 'N/A'}",
                    f"Detected Format: {(logset or {}).get('detected_format') or 'N/A'}",
                    f"Total Logs: {summary['total_logs']}",
                    f"Suspicious Logs: {summary['suspicious_logs']}",
                    f"Normal Logs: {summary['normal_logs']}",
                    f"Highest Detection Severity: {summary['highest_severity']}",
                    f"Overall Logset Assessment: {summary['overall_assessment']}",
                ],
            },
            {
                "heading": f"Log Records ({len(logs)}{' — first 250 shown' if len(logs) > 250 else ''})",
                "body": log_lines,
            },
            {
                "heading": f"Suspicious Findings & Detection Evidence ({len(findings)})",
                "body": finding_lines,
            },
            {
                "heading": "ML Model Outputs & Risk Assessment",
                "body": risk_lines,
            },
            {
                "heading": f"Related Threat Intelligence Results ({len(ti_list)})",
                "body": ti_lines,
            },
            {
                "heading": f"Investigation Notes ({len(notes)})",
                "body": note_lines,
            },
            {
                "heading": f"Activity Timeline ({len(activity)})",
                "body": activity_lines,
            },
            {
                "heading": "Final Resolution Summary",
                "body": (
                    f"[{resolution.get('created_at')}] {resolution.get('analyst_name')}: {resolution.get('content')}"
                    if resolution
                    else ("Incident is marked Completed (no separate resolution note provided)." if inc.get("status") == "resolved" else "Incident has not yet been completed.")
                ),
            },
        ]

        report_name = f"Complete Incident Report - {inc.get('incident_number') or inc.get('title')}"
        return ReportService.generate_and_register(
            user_id=user_id,
            report_name=report_name,
            report_category="incident_management",
            source_module="incident_management",
            sections=sections,
            source_references=[incident_id],
            access_token=access_token,
        )

    @staticmethod
    def delete_incident(
        incident_id: str, user_id: str, access_token: Optional[str] = None
    ) -> bool:
        removed = IncidentRepository.delete_incident(incident_id, user_id, access_token=access_token)
        return removed > 0
