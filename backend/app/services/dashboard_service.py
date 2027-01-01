"""Dashboard summary service aggregating real user-owned records (13-table schema)."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from app.repositories.incident_repository import IncidentRepository
from app.repositories.log_repository import LogRepository
from app.repositories.report_repository import ReportRepository
from app.repositories.threat_repository import ThreatRepository


def _parse_iso(ts: Optional[str]) -> Optional[datetime]:
    if not ts or not isinstance(ts, str):
        return None
    try:
        cleaned = ts.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _categorize_finding(finding: Dict[str, Any]) -> str:
    text = " ".join(
        str(finding.get(k) or "")
        for k in ("category", "rule_name", "title", "description", "finding_source")
    ).lower()
    if any(kw in text for kw in ("login", "logon", "auth", "brute", "credential", "ssh", "4625")):
        return "Suspicious Login"
    if any(kw in text for kw in ("malware", "ransom", "trojan", "payload", "powershell", "4688", "sysmon")):
        return "Malware Activity"
    if any(kw in text for kw in ("policy", "privilege", "sudo", "audit", "uac", "4672")):
        return "Policy Violation"
    if any(kw in text for kw in ("exfil", "dns", "upload", "outbound", "tunnel", "c2")):
        return "Data Exfiltration"
    return "Others"


class DashboardService:
    @staticmethod
    def get_summary(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        jobs = LogRepository.list_jobs(user_id, access_token=access_token)
        findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        investigations = ThreatRepository.list_investigations(user_id, access_token=access_token)
        incidents = IncidentRepository.list_incidents(user_id, access_token=access_token)
        reports = ReportRepository.list_reports(user_id, access_token=access_token)

        # Compute total_events directly from analysis_jobs metadata instead of pulling every raw log_events JSONB row
        total_events = sum(int(j.get("total_events") or 0) for j in jobs)
        completed_jobs = sum(
            1 for j in jobs if j.get("processing_status") in ("completed", "partially_completed")
        )
        total_anomalies = sum(int(j.get("anomaly_count") or 0) for j in jobs)
        total_rule_matches = sum(int(j.get("rule_finding_count") or 0) for j in jobs)

        open_incidents = sum(1 for i in incidents if i.get("status") == "open")
        investigating_incidents = sum(1 for i in incidents if i.get("status") == "investigating")
        resolved_incidents = sum(1 for i in incidents if i.get("status") == "resolved")
        active_incidents = open_incidents + investigating_incidents

        # Separate pending Threat Intelligence lookups from Incident Management active investigations
        pending_threat_investigations = sum(
            1
            for inv in investigations
            if str(inv.get("investigation_status") or inv.get("status") or "").lower() == "pending"
        )
        # Dashboard "Active Investigations" KPI matches Incident Management ("In Progress" / investigating)
        active_investigations = investigating_incidents

        # Keep only findings belonging to active analysis jobs & deduplicate per unique event
        # (keeping highest severity per event) so counts never double-count or exceed Total Events.
        valid_job_ids = {j.get("id") for j in jobs if j.get("id")}
        sev_rank = {"critical": 4, "high": 3, "medium": 2, "low": 1}

        def _normalize_severity(val: Any) -> Optional[str]:
            s = str(val or "").strip().lower()
            return s if s in sev_rank else None

        deduped_findings_by_event: Dict[Any, Dict[str, Any]] = {}
        for f in findings:
            jid = f.get("analysis_job_id")
            if jid and valid_job_ids and jid not in valid_job_ids:
                continue
            eid = f.get("log_event_id") or f.get("id")
            key = (jid, eid)
            existing = deduped_findings_by_event.get(key)
            if existing is None:
                deduped_findings_by_event[key] = f
            else:
                cur_rank = sev_rank.get(_normalize_severity(f.get("severity")) or "", 0)
                ex_rank = sev_rank.get(_normalize_severity(existing.get("severity")) or "", 0)
                if cur_rank > ex_rank:
                    deduped_findings_by_event[key] = f

        deduped_findings = list(deduped_findings_by_event.values())

        # Last 24 hours Threat Activity using strict UTC comparison (inclusive of 24h boundary)
        now_utc = datetime.now(timezone.utc)
        cutoff = now_utc - timedelta(hours=24)
        recent_findings_24h: List[Dict[str, Any]] = []
        for f in deduped_findings:
            dt = _parse_iso(f.get("created_at") or f.get("event_timestamp"))
            if dt is not None and cutoff <= dt <= now_utc:
                recent_findings_24h.append(f)

        sev_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "unclassified": 0}
        for f in recent_findings_24h:
            sev = _normalize_severity(f.get("severity"))
            if sev is not None:
                sev_counts[sev] += 1
            else:
                sev_counts["unclassified"] += 1

        classified_total_24h = (
            sev_counts["critical"]
            + sev_counts["high"]
            + sev_counts["medium"]
            + sev_counts["low"]
        )

        # Top Alert Categories derived from deduplicated findings
        category_order = [
            "Suspicious Login",
            "Malware Activity",
            "Policy Violation",
            "Data Exfiltration",
            "Others",
        ]
        cat_counts = {cat: 0 for cat in category_order}
        for f in deduped_findings:
            cat_counts[_categorize_finding(f)] += 1
        total_findings = len(deduped_findings)
        top_alert_categories = [
            {
                "category": cat,
                "count": cat_counts[cat],
                "percentage": round((cat_counts[cat] / total_findings) * 100)
                if total_findings > 0
                else 0,
            }
            for cat in category_order
        ]

        # Recent Security Events from detection_findings joined with job metadata
        jobs_by_id = {j.get("id"): j for j in jobs if j.get("id")}
        sorted_findings = sorted(
            findings,
            key=lambda f: f.get("created_at") or f.get("event_timestamp") or "",
            reverse=True,
        )
        recent_security_events = []
        for f in sorted_findings[:8]:
            job = jobs_by_id.get(f.get("analysis_job_id"), {})
            recent_security_events.append(
                {
                    "id": f.get("id"),
                    "timestamp": f.get("event_timestamp") or f.get("created_at"),
                    "event": f.get("title") or f.get("rule_name") or f.get("description") or "Security Finding",
                    "source": f.get("finding_source") or job.get("log_format") or job.get("original_filename") or "Log Analysis",
                    "severity": str(f.get("severity") or "informational").capitalize(),
                    "status": f.get("status") or None,
                }
            )

        # Chronological SOC Activity Feed reconstructed from real records
        recent_activities: List[Dict[str, Any]] = []
        for j in jobs[:4]:
            recent_activities.append(
                {
                    "type": "analysis_job",
                    "module": "Log Analysis",
                    "title": f"Analysed {j.get('original_filename') or 'security log'}",
                    "reference": j.get("id"),
                    "timestamp": j.get("created_at"),
                }
            )
        for f in sorted_findings[:4]:
            recent_activities.append(
                {
                    "type": "finding",
                    "module": "Log Analysis",
                    "title": f.get("title") or f.get("rule_name") or "New security finding detected",
                    "reference": f.get("id"),
                    "timestamp": f.get("created_at"),
                }
            )
        for inv in investigations[:4]:
            inv_status = inv.get("investigation_status") or inv.get("status") or "pending"
            inv_title = inv.get("title") or inv.get("target_value") or "indicator"
            recent_activities.append(
                {
                    "type": "investigation",
                    "module": "Threat Intelligence",
                    "title": f"Investigation ({inv_status}): {inv_title}",
                    "reference": inv.get("id"),
                    "timestamp": inv.get("created_at"),
                }
            )
        for i in incidents[:4]:
            recent_activities.append(
                {
                    "type": "incident",
                    "module": "Incident Management",
                    "title": f"{i.get('incident_number') or 'Incident'}: {i.get('title')}",
                    "reference": i.get("incident_number") or i.get("id"),
                    "timestamp": i.get("updated_at") or i.get("created_at"),
                }
            )
        for r in reports[:4]:
            recent_activities.append(
                {
                    "type": "report",
                    "module": "Documentation",
                    "title": f"Report: {r.get('report_name')}",
                    "reference": r.get("id"),
                    "timestamp": r.get("created_at"),
                }
            )
        recent_activities.sort(key=lambda x: x.get("timestamp") or "", reverse=True)

        return {
            # Existing fields preserved
            "total_analysis_jobs": len(jobs),
            "completed_analysis_jobs": completed_jobs,
            "total_anomalies": total_anomalies,
            "rule_based_findings": total_rule_matches,
            "threat_investigations": len(investigations),
            "active_incidents": active_incidents,
            "resolved_incidents": resolved_incidents,
            "generated_reports": sum(1 for r in reports if r.get("generation_type") == "generated"),
            "uploaded_reports": sum(1 for r in reports if r.get("generation_type") == "uploaded"),
            "recent_activities": recent_activities[:8],
            # Enriched SOC Module 01 fields
            "total_events": total_events,
            "security_alerts": total_findings,
            "open_incidents": open_incidents,
            "investigating_incidents": investigating_incidents,
            "total_incidents": len(incidents),
            "active_investigations": active_investigations,
            "pending_threat_investigations": pending_threat_investigations,
            "threat_activity_24h": {
                "detected_threats": classified_total_24h,
                "critical_severity": sev_counts["critical"],
                "high_severity": sev_counts["high"],
                "medium_severity": sev_counts["medium"],
                "low_severity": sev_counts["low"],
                "unclassified_severity": sev_counts["unclassified"],
                "geolocation_available": False,
            },
            "top_alert_categories": top_alert_categories,
            "recent_security_events": recent_security_events,
        }
