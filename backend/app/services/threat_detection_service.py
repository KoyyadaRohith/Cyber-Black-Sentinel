"""New Threat Detection service: Detection Queue, Correlation, Timeline & Explainable Risk Assessment.

Strictly reuses existing tables (detection_findings, log_events, analysis_jobs, rule_matches,
threat_indicators, threat_intel_lookups) without creating duplicate findings or schema changes.
"""

from datetime import datetime
import hashlib
from typing import Any, Dict, List, Optional, Set, Tuple
from app.repositories.log_repository import LogRepository
from app.repositories.threat_repository import ThreatRepository
from app.utils.validators import extract_iocs_from_text

CORRELATION_WINDOW_SECONDS = 24 * 60 * 60  # 24 hours

RISK_RANK = {
    "informational": 0,
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}


def _parse_iso_ts(value: Any) -> Optional[datetime]:
    if not value:
        return None
    text = str(value).strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        try:
            return datetime.strptime(text[:19], "%Y-%m-%d %H:%M:%S")
        except ValueError:
            return None


def _within_window(ts_a: Optional[datetime], ts_b: Optional[datetime]) -> Tuple[bool, Optional[str]]:
    """Return (is_within_window, note). Missing timestamps do not silently assume closeness."""
    if ts_a is None or ts_b is None:
        return True, "Missing timestamp on one or both events; time proximity could not be confirmed."
    try:
        diff = abs((ts_a - ts_b).total_seconds())
    except TypeError:
        # Handle naive vs aware datetimes by comparing naive representations
        diff = abs((ts_a.replace(tzinfo=None) - ts_b.replace(tzinfo=None)).total_seconds())
    return diff <= CORRELATION_WINDOW_SECONDS, None


def _derive_detection_source(finding: Dict[str, Any], event: Dict[str, Any]) -> str:
    norm = event.get("normalised_event") or {}
    ds = norm.get("detection_source")
    if ds in ("rule_based", "ml_anomaly", "both"):
        return ds
    return str(finding.get("finding_source") or "rule_based")


def _extract_event_iocs(event: Dict[str, Any]) -> List[Dict[str, str]]:
    iocs: List[Dict[str, str]] = []
    seen = set()
    for field, ioc_type in (("source_ip", "ip"), ("destination_ip", "ip")):
        val = event.get(field)
        if val and (ioc_type, val) not in seen:
            seen.add((ioc_type, val))
            iocs.append({"type": ioc_type, "value": str(val)})
    raw_text = str(event.get("raw_event") or "")
    if raw_text:
        extracted = extract_iocs_from_text(raw_text)
        for key, ioc_type in (("ips", "ip"), ("domains", "domain"), ("urls", "url"), ("hashes", "hash")):
            for v in extracted.get(key, []):
                if (ioc_type, v) not in seen:
                    seen.add((ioc_type, v))
                    iocs.append({"type": ioc_type, "value": v})
    return iocs[:25]


def _match_threat_intel(
    iocs: List[Dict[str, str]],
    indicators: List[Dict[str, Any]],
    lookups: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    if not iocs or not indicators:
        return []
    ioc_values = {i["value"].strip().lower() for i in iocs}
    matched_ind_ids = {
        ind["id"]: ind
        for ind in indicators
        if str(ind.get("normalized_value") or ind.get("indicator_value") or "").strip().lower() in ioc_values
    }
    if not matched_ind_ids:
        return []

    matches = []
    for lk in lookups:
        ind = matched_ind_ids.get(lk.get("indicator_id"))
        if not ind or lk.get("lookup_status") != "completed":
            continue
        data = lk.get("result_data") or {}
        tool = lk.get("tool_name")
        summary = ""
        is_flagged = False
        if tool == "virustotal":
            stats = data.get("last_analysis_stats") or {}
            mal = int(stats.get("malicious") or 0)
            susp = int(stats.get("suspicious") or 0)
            is_flagged = mal > 0 or susp > 0
            summary = f"VirusTotal: {mal} malicious, {susp} suspicious"
        elif tool == "abuseipdb":
            score = int(data.get("abuseConfidenceScore") or 0)
            reports = int(data.get("totalReports") or 0)
            is_flagged = score >= 50
            summary = f"AbuseIPDB: {score}% confidence ({reports} reports)"
        elif tool == "whois":
            summary = f"WHOIS/RDAP: {data.get('registrar') or data.get('network_name') or 'Record available'}"
        matches.append({
            "indicator": ind.get("indicator_value"),
            "indicator_type": ind.get("indicator_type"),
            "provider": tool,
            "summary": summary,
            "flagged": is_flagged,
            "lookup_timestamp": lk.get("lookup_timestamp"),
            "investigation_id": lk.get("investigation_id"),
        })
    return matches


def assess_risk(
    severity: str,
    detection_source: str,
    related_count: int,
    ti_matches: List[Dict[str, Any]],
    evaluation_status: str,
) -> Dict[str, Any]:
    """Explainable qualitative risk assessment without arbitrary numeric scores."""
    sev = str(severity or "informational").lower()
    if sev not in RISK_RANK:
        sev = "informational"

    rank = RISK_RANK[sev]
    factors: List[Dict[str, str]] = [
        {
            "factor": "Detection Severity",
            "value": sev.capitalize(),
            "impact": "Baseline qualitative risk derived from the persisted finding severity.",
        },
        {
            "factor": "Detection Source",
            "value": detection_source.replace("_", " ").title(),
            "impact": (
                "Corroborated by both deterministic rule matching and ML anomaly scoring."
                if detection_source == "both"
                else "Rule-based match provides explicit signature evidence."
                if detection_source == "rule_based"
                else "Unsupervised ML anomaly only — requires analyst review."
                if detection_source == "ml_anomaly"
                else "No rule match or ML anomaly triggered."
            ),
        },
        {
            "factor": "Related Activity Frequency",
            "value": f"{related_count} related event(s)",
            "impact": (
                "Multiple events share attributes (IP/user/host); investigate for correlation."
                if related_count >= 3
                else "Limited related activity found in stored log events."
            ),
        },
    ]

    flagged_ti = [m for m in ti_matches if m.get("flagged")]
    if ti_matches:
        factors.append({
            "factor": "Threat Intelligence Context",
            "value": f"{len(flagged_ti)} flagged / {len(ti_matches)} completed lookup(s)",
            "impact": (
                "External providers reported abuse/detections for an associated indicator."
                if flagged_ti
                else "Completed provider lookups exist with no flagged detections."
            ),
        })
        if flagged_ti and rank < RISK_RANK["high"]:
            rank = RISK_RANK["high"]
    else:
        factors.append({
            "factor": "Threat Intelligence Context",
            "value": "Not yet queried",
            "impact": "No saved external intelligence found for indicators on this event.",
        })

    if detection_source == "both" and rank < RISK_RANK["high"]:
        rank = RISK_RANK["high"]
    if related_count >= 5 and detection_source in ("rule_based", "both") and rank < RISK_RANK["high"]:
        rank = min(RISK_RANK["critical"], rank + 1)

    level_name = next((k.capitalize() for k, v in RISK_RANK.items() if v == rank), "Informational")

    missing_info: List[str] = [
        "Asset criticality classification (not stored in schema).",
        "External/internal exposure context (not stored in schema).",
    ]
    if not ti_matches:
        missing_info.append("Threat Intelligence lookup has not been executed for associated IOCs.")
    if evaluation_status == "partial_ml_unavailable":
        missing_info.append("No compatible ML model was available for this log format.")

    priority = (
        "Immediate Investigation"
        if rank >= 4
        else "High Priority Review"
        if rank == 3
        else "Standard Analyst Triage"
        if rank == 2
        else "Low Priority / Monitor"
    )

    explanation = (
        f"Assigned '{level_name}' risk based on {sev.capitalize()} severity, "
        f"{detection_source.replace('_', ' ')} evidence, {related_count} related event(s), "
        f"and {len(flagged_ti)} flagged Threat Intelligence match(es). "
        "This qualitative assessment is distinct from the original detection severity and is not an attack probability."
    )

    return {
        "risk_level": level_name,
        "recommended_priority": priority,
        "assessment_status": "Incomplete Evidence" if len(missing_info) >= 3 else "Evidence-Based Assessment",
        "explanation": explanation,
        "factors": factors,
        "missing_information": missing_info,
    }


def _find_related_events(
    target_event: Dict[str, Any],
    all_events: List[Dict[str, Any]],
    limit: int = 20,
) -> List[Dict[str, Any]]:
    if not target_event:
        return []
    tid = target_event.get("id")
    attrs = [
        ("source_ip", target_event.get("source_ip")),
        ("destination_ip", target_event.get("destination_ip")),
        ("username", target_event.get("username")),
        ("hostname", target_event.get("hostname")),
    ]
    active_attrs = [(k, str(v).strip().lower()) for k, v in attrs if v and str(v).strip()]
    if not active_attrs:
        return []

    related = []
    for ev in all_events:
        if ev.get("id") == tid:
            continue
        reasons = []
        for field, val in active_attrs:
            ev_val = ev.get(field)
            if ev_val and str(ev_val).strip().lower() == val:
                reasons.append(f"Shared {field}: {ev_val}")
        if reasons:
            related.append({
                "id": ev.get("id"),
                "analysis_job_id": ev.get("analysis_job_id"),
                "event_id": ev.get("event_id"),
                "record_index": ev.get("record_index"),
                "event_timestamp": ev.get("event_timestamp"),
                "event_type": ev.get("event_type"),
                "event_source": ev.get("event_source"),
                "source_ip": ev.get("source_ip"),
                "destination_ip": ev.get("destination_ip"),
                "username": ev.get("username"),
                "hostname": ev.get("hostname"),
                "ml_prediction": ev.get("ml_prediction"),
                "correlation_reasons": reasons,
            })

    related.sort(key=lambda r: r.get("event_timestamp") or "")
    return related[:limit]


def _extract_correlation_keys(record: Dict[str, Any]) -> Dict[str, Set[str]]:
    """Return deterministic correlation attributes for a single finding record."""
    keys: Dict[str, Set[str]] = {
        "source_ip": set(),
        "destination_ip": set(),
        "username": set(),
        "hostname": set(),
        "domain": set(),
        "url": set(),
        "hash": set(),
    }
    ev = record.get("_event") or {}
    for field in ("source_ip", "destination_ip", "username", "hostname"):
        val = str(ev.get(field) or "").strip()
        if val and val.lower() not in ("unknown", "none", "n/a", "-", "—"):
            keys[field].add(val)
    for ioc in record.get("iocs") or []:
        t = ioc.get("type")
        v = str(ioc.get("value") or "").strip()
        if t in ("domain", "url", "hash") and v:
            keys[t].add(v)
    return keys


def _pair_shared_attributes(a: Dict[str, Any], b: Dict[str, Any]) -> List[str]:
    """Return human-readable shared correlation attributes between two findings."""
    ka = a["_corr_keys"]
    kb = b["_corr_keys"]
    reasons: List[str] = []
    labels = {
        "source_ip": "Source IP",
        "destination_ip": "Destination IP",
        "username": "Username",
        "hostname": "Hostname",
        "domain": "Domain",
        "url": "URL",
        "hash": "File Hash",
    }
    for field, label in labels.items():
        shared = sorted({v for v in ka[field]} & {v for v in kb[field]})
        for val in shared:
            reasons.append(f"Same {label}: {val}")
    title_a = str(a.get("detection_name") or "").strip().lower()
    title_b = str(b.get("detection_name") or "").strip().lower()
    if title_a and title_a == title_b and reasons:
        reasons.append(f"Repeated Detection Pattern: {a.get('detection_name')}")
    return reasons


def _make_case_id(finding_ids: List[str]) -> str:
    digest = hashlib.sha256("|".join(sorted(finding_ids)).encode("utf-8")).hexdigest()[:8].upper()
    return f"CASE-{digest}"


def _serialize_member_finding(rec: Dict[str, Any]) -> Dict[str, Any]:
    ev = rec.get("_event") or {}
    f = rec.get("_finding") or {}
    return {
        "finding_id": f.get("id"),
        "detection_name": rec.get("detection_name"),
        "analysis_job_id": rec.get("logset_id"),
        "logset_name": rec.get("logset_name"),
        "log_event_id": rec.get("log_event_id"),
        "event_id": rec.get("event_id"),
        "event_timestamp": rec.get("detection_time"),
        "source_ip": rec.get("source_ip"),
        "destination_ip": rec.get("destination_ip"),
        "username": rec.get("username"),
        "hostname": rec.get("hostname"),
        "event_type": rec.get("event_type"),
        "severity": rec.get("severity"),
        "detection_source": rec.get("detection_source"),
        "classification": rec.get("classification"),
        "ml_prediction": ev.get("ml_prediction"),
        "anomaly_score": ev.get("anomaly_score"),
        "detection_reason": rec.get("_detection_reason"),
        "evaluation_status": rec.get("_evaluation_status"),
        "rule_matches": rec.get("_rule_matches") or [],
        "evidence_payload": f.get("evidence") or {},
        "raw_event": ev.get("raw_event") or {},
        "normalised_event": ev.get("normalised_event") or {},
        "iocs": rec.get("iocs") or [],
        "risk_level": rec.get("risk_level"),
        "risk_assessment": rec.get("_risk_assessment"),
        "threat_intel_matches": rec.get("_ti_matches") or [],
    }


def correlate_detection_cases(
    records: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Dict[str, Any]]]:
    """Deterministically correlate findings into Detection Cases (2+ related findings only).

    Single findings with no verified relationship remain uncorrelated rather than
    fabricating artificial cases.
    """
    n = len(records)
    if n == 0:
        return [], [], {}

    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    pair_reasons: Dict[Tuple[int, int], List[str]] = {}
    pair_notes: Dict[Tuple[int, int], List[str]] = {}

    for i in range(n):
        ts_i = _parse_iso_ts(records[i].get("detection_time"))
        for j in range(i + 1, n):
            shared = _pair_shared_attributes(records[i], records[j])
            if not shared:
                continue
            ts_j = _parse_iso_ts(records[j].get("detection_time"))
            within, note = _within_window(ts_i, ts_j)
            if not within:
                continue
            union(i, j)
            pair_reasons[(i, j)] = shared
            if note:
                pair_notes[(i, j)] = [note]

    groups: Dict[int, List[int]] = {}
    for idx in range(n):
        groups.setdefault(find(idx), []).append(idx)

    cases: List[Dict[str, Any]] = []
    uncorrelated: List[Dict[str, Any]] = []
    finding_to_case: Dict[str, Dict[str, Any]] = {}

    for member_idxs in groups.values():
        if len(member_idxs) < 2:
            uncorrelated.append(_serialize_member_finding(records[member_idxs[0]]))
            continue

        members = [records[i] for i in member_idxs]
        members.sort(key=lambda r: str(r.get("detection_time") or ""))
        finding_ids = [str(m["id"]) for m in members]
        case_id = _make_case_id(finding_ids)

        matched_attrs: List[str] = []
        seen_attr = set()
        uncertainty_notes: List[str] = []
        seen_note = set()
        idx_set = set(member_idxs)
        for (pi, pj), reasons in pair_reasons.items():
            if pi in idx_set and pj in idx_set:
                for r in reasons:
                    if r not in seen_attr:
                        seen_attr.add(r)
                        matched_attrs.append(r)
                for nt in pair_notes.get((pi, pj), []):
                    if nt not in seen_note:
                        seen_note.add(nt)
                        uncertainty_notes.append(nt)

        uncertainty_notes.append(
            "Sharing attributes (IP, username, hostname, or IOC) indicates correlation for analyst review — it does not prove a single coordinated attack."
        )

        # Contributing logsets
        logset_map: Dict[str, str] = {}
        for m in members:
            lid = str(m.get("logset_id") or "")
            if lid and lid not in logset_map:
                logset_map[lid] = m.get("logset_name") or "Unknown logset"
        contributing_logsets = [{"id": k, "name": v} for k, v in logset_map.items()]
        is_cross_logset = len(contributing_logsets) > 1

        # Unique IOCs and TI matches across members
        merged_iocs: List[Dict[str, str]] = []
        seen_ioc = set()
        merged_ti: List[Dict[str, Any]] = []
        seen_ti = set()
        for m in members:
            for ioc in m.get("iocs") or []:
                k = (ioc["type"], ioc["value"])
                if k not in seen_ioc:
                    seen_ioc.add(k)
                    merged_iocs.append(ioc)
            for ti in m.get("_ti_matches") or []:
                tk = (ti.get("provider"), ti.get("indicator"), ti.get("investigation_id"))
                if tk not in seen_ti:
                    seen_ti.add(tk)
                    merged_ti.append(ti)

        # Aggregate detection source & highest severity
        sources = {m.get("detection_source") for m in members}
        if "both" in sources or ({"rule_based", "ml_anomaly"}.issubset(sources)):
            agg_source = "both"
        elif "rule_based" in sources:
            agg_source = "rule_based"
        else:
            agg_source = "ml_anomaly"

        highest_sev = max(
            (str(m.get("severity") or "informational").lower() for m in members),
            key=lambda s: RISK_RANK.get(s, 0),
        )
        eval_statuses = {m.get("_evaluation_status") for m in members}
        agg_eval = "partial_ml_unavailable" if "partial_ml_unavailable" in eval_statuses else "complete"

        risk = assess_risk(highest_sev, agg_source, len(members), merged_ti, agg_eval)

        timestamps = [str(m.get("detection_time")) for m in members if m.get("detection_time")]
        first_seen = min(timestamps) if timestamps else None
        last_seen = max(timestamps) if timestamps else None

        primary_ioc = merged_iocs[0]["value"] if merged_iocs else None
        title_counts: Dict[str, int] = {}
        for m in members:
            t = str(m.get("detection_name") or "Security Finding")
            title_counts[t] = title_counts.get(t, 0) + 1
        top_title = max(title_counts.items(), key=lambda kv: kv[1])[0]
        if len(title_counts) > 1:
            case_name = f"Correlated: {top_title} (+{len(title_counts) - 1} related pattern(s))"
        else:
            case_name = f"Correlated: {top_title} ({len(members)}x)"

        corr_explanation = {
            "linked_findings": finding_ids,
            "matched_attributes": matched_attrs,
            "timeline_summary": (
                f"{len(members)} findings observed between {first_seen} and {last_seen}."
                if first_seen and last_seen
                else f"{len(members)} findings grouped with incomplete timestamp coverage."
            ),
            "supporting_evidence": (
                f"Grouped deterministically using {len(matched_attrs)} shared attribute link(s)"
                f"{' across ' + str(len(contributing_logsets)) + ' logsets' if is_cross_logset else ' within the same logset'}."
            ),
            "uncertainty_notes": uncertainty_notes,
        }

        serialized_members = [_serialize_member_finding(m) for m in members]
        case_obj = {
            "case_id": case_id,
            "detection_name": case_name,
            "finding_count": len(members),
            "primary_ioc": primary_ioc,
            "iocs": merged_iocs,
            "shared_attributes": matched_attrs,
            "first_seen": first_seen,
            "last_seen": last_seen,
            "is_cross_logset": is_cross_logset,
            "contributing_logsets": contributing_logsets,
            "severity": highest_sev,
            "detection_source": agg_source,
            "risk_level": risk["risk_level"],
            "risk_assessment": risk,
            "threat_intel_matches": merged_ti,
            "correlation_explanation": corr_explanation,
            "status": None,
            "status_persisted": False,
            "member_findings": serialized_members,
        }
        cases.append(case_obj)

        for fid in finding_ids:
            finding_to_case[fid] = {
                "case_id": case_id,
                "case_name": case_name,
                "finding_count": len(members),
                "matched_attributes": matched_attrs,
                "is_cross_logset": is_cross_logset,
                "contributing_logsets": contributing_logsets,
                "first_seen": first_seen,
                "last_seen": last_seen,
                "supporting_evidence": corr_explanation["supporting_evidence"],
                "uncertainty_notes": uncertainty_notes,
            }

    cases.sort(
        key=lambda c: (RISK_RANK.get(c["risk_level"].lower(), 0), c["finding_count"], c.get("last_seen") or ""),
        reverse=True,
    )
    return cases, uncorrelated, finding_to_case


class ThreatDetectionService:
    """Central detection queue, correlation, timeline & risk assessment built on real records."""

    @staticmethod
    def _build_enriched_findings(
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Dict[str, Any]], Dict[str, Dict[str, Any]]]:
        findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        events = LogRepository.list_all_user_events(user_id, access_token=access_token)
        jobs = LogRepository.list_jobs(user_id, access_token=access_token)
        indicators = ThreatRepository.list_all_user_indicators(user_id, access_token=access_token)
        lookups = ThreatRepository.list_all_user_lookups(user_id, access_token=access_token)

        ev_by_id = {e["id"]: e for e in events if e.get("id")}
        job_by_id = {j["id"]: j for j in jobs if j.get("id")}

        records: List[Dict[str, Any]] = []
        for f in findings:
            ev = ev_by_id.get(f.get("log_event_id"), {})
            job = job_by_id.get(f.get("analysis_job_id"), {})
            norm = ev.get("normalised_event") or {}
            det_source = _derive_detection_source(f, ev)
            iocs = _extract_event_iocs(ev)
            ti_matches = _match_threat_intel(iocs, indicators, lookups)
            related = _find_related_events(ev, events, limit=15) if ev else []
            eval_status = norm.get("evaluation_status") or (
                "partial_ml_unavailable" if ev.get("ml_prediction") == "Model Unavailable" else "complete"
            )
            risk = assess_risk(f.get("severity", "informational"), det_source, len(related), ti_matches, eval_status)
            raw_cls = norm.get("detection_classification")
            classification = "Suspicious" if raw_cls in ("Suspicious", "Needs Review", None, "") else raw_cls

            rec: Dict[str, Any] = {
                "id": f.get("id"),
                "is_normal_reference": False,
                "detection_time": ev.get("event_timestamp") or f.get("created_at"),
                "detection_name": f.get("title"),
                "source_module": "log_analysis",
                "logset_id": f.get("analysis_job_id"),
                "logset_name": job.get("original_filename") or "Unknown logset",
                "log_event_id": f.get("log_event_id"),
                "event_id": ev.get("event_id"),
                "source_ip": ev.get("source_ip"),
                "destination_ip": ev.get("destination_ip"),
                "username": ev.get("username"),
                "hostname": ev.get("hostname"),
                "event_type": ev.get("event_type"),
                "primary_ioc": iocs[0]["value"] if iocs else None,
                "iocs": iocs,
                "ioc_count": len(iocs),
                "severity": str(f.get("severity") or "informational").lower(),
                "detection_source": det_source,
                "classification": classification,
                "risk_level": risk["risk_level"],
                "risk_priority": risk["recommended_priority"],
                "related_count": len(related),
                "ti_flagged_count": sum(1 for m in ti_matches if m.get("flagged")),
                "review_status": None,  # Not persisted in current schema without migration
                "_event": ev,
                "_finding": f,
                "_detection_reason": norm.get("detection_reason") or f.get("description"),
                "_evaluation_status": eval_status,
                "_rule_matches": norm.get("rule_matches") or [],
                "_risk_assessment": risk,
                "_ti_matches": ti_matches,
            }
            rec["_corr_keys"] = _extract_correlation_keys(rec)
            records.append(rec)

        return records, events, jobs, ev_by_id, job_by_id

    @staticmethod
    def _build_queue_items(
        user_id: str,
        access_token: Optional[str] = None,
        include_normal: bool = False,
    ) -> List[Dict[str, Any]]:
        records, events, _jobs, _ev_by_id, job_by_id = ThreatDetectionService._build_enriched_findings(
            user_id, access_token=access_token
        )
        flagged_event_ids = {r["log_event_id"] for r in records if r.get("log_event_id")}

        items: List[Dict[str, Any]] = []
        for r in records:
            items.append({k: v for k, v in r.items() if not k.startswith("_") and k != "iocs"})

        if include_normal:
            for ev in events:
                if ev.get("id") in flagged_event_ids:
                    continue
                norm = ev.get("normalised_event") or {}
                cls = norm.get("detection_classification")
                if cls != "Normal":
                    continue
                job = job_by_id.get(ev.get("analysis_job_id"), {})
                items.append({
                    "id": f"event-{ev.get('id')}",
                    "is_normal_reference": True,
                    "detection_time": ev.get("event_timestamp") or ev.get("created_at"),
                    "detection_name": ev.get("event_type") or f"Log Event #{ev.get('record_index')}",
                    "source_module": "log_analysis",
                    "logset_id": ev.get("analysis_job_id"),
                    "logset_name": job.get("original_filename") or "Unknown logset",
                    "log_event_id": ev.get("id"),
                    "event_id": ev.get("event_id"),
                    "source_ip": ev.get("source_ip"),
                    "destination_ip": ev.get("destination_ip"),
                    "username": ev.get("username"),
                    "hostname": ev.get("hostname"),
                    "event_type": ev.get("event_type"),
                    "primary_ioc": ev.get("source_ip") or ev.get("destination_ip"),
                    "ioc_count": 0,
                    "severity": "informational",
                    "detection_source": "none",
                    "classification": cls,
                    "risk_level": "Informational",
                    "risk_priority": "Low Priority / Monitor",
                    "related_count": 0,
                    "ti_flagged_count": 0,
                    "review_status": None,
                })

        return items

    @staticmethod
    def get_overview(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        records, _events, jobs, _ev_by_id, _job_by_id = ThreatDetectionService._build_enriched_findings(
            user_id, access_token=access_token
        )
        cases, uncorrelated, _fmap = correlate_detection_cases(records)
        return {
            "total_detections": len(records),
            "suspicious": sum(1 for q in records if q["classification"] == "Suspicious"),
            "critical_risk": sum(1 for q in records if q["risk_level"] == "Critical"),
            "high_risk": sum(1 for q in records if q["risk_level"] == "High"),
            "medium_risk": sum(1 for q in records if q["risk_level"] == "Medium"),
            "low_risk": sum(1 for q in records if q["risk_level"] == "Low"),
            "correlated_cases": len(cases),
            "cross_logset_cases": sum(1 for c in cases if c["is_cross_logset"]),
            "uncorrelated_findings": len(uncorrelated),
            "logsets": [{"id": j["id"], "name": j.get("original_filename")} for j in jobs],
            "review_status_persisted": False,
        }

    @staticmethod
    def list_logset_groups(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        """Return Logset-organized Threat Detection groups with correlated cases & uncorrelated findings."""
        records, _events, jobs, _ev_by_id, _job_by_id = ThreatDetectionService._build_enriched_findings(
            user_id, access_token=access_token
        )
        cases, uncorrelated, _fmap = correlate_detection_cases(records)

        groups: List[Dict[str, Any]] = []
        for j in jobs:
            jid = j.get("id")
            ls_records = [r for r in records if r.get("logset_id") == jid]
            ls_cases = [
                c for c in cases if any(cl["id"] == jid for cl in c["contributing_logsets"])
            ]
            ls_uncorr = [u for u in uncorrelated if u.get("logset_id") == jid]

            all_risk_levels = [c["risk_level"] for c in ls_cases] + [u["risk_level"] for u in ls_uncorr]
            highest_risk = (
                max(all_risk_levels, key=lambda r: RISK_RANK.get(r.lower(), 0))
                if all_risk_levels
                else "Informational"
            )

            groups.append({
                "logset_id": jid,
                "logset_name": j.get("original_filename") or "Unknown logset",
                "format": j.get("detected_format"),
                "created_at": j.get("created_at"),
                "total_analysed": j.get("total_events") or 0,
                "suspicious_findings": sum(1 for r in ls_records if r["classification"] == "Suspicious"),
                "correlated_case_count": len(ls_cases),
                "uncorrelated_count": len(ls_uncorr),
                "highest_risk": highest_risk,
                "open_cases": None,  # Requires persisted case status schema
                "status_persisted": False,
                "cases": ls_cases,
                "uncorrelated_findings": ls_uncorr,
            })

        return groups

    @staticmethod
    def get_case_detail(
        case_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        records, _events, _jobs, _ev_by_id, _job_by_id = ThreatDetectionService._build_enriched_findings(
            user_id, access_token=access_token
        )
        cases, _uncorr, _fmap = correlate_detection_cases(records)
        return next((c for c in cases if c["case_id"] == case_id), None)

    @staticmethod
    def list_detections(
        user_id: str,
        filters: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        include_normal = str(filters.get("include_normal", "")).lower() in ("1", "true", "yes")
        items = ThreatDetectionService._build_queue_items(
            user_id, access_token=access_token, include_normal=include_normal
        )

        search = (filters.get("search") or "").strip().lower()
        severity = (filters.get("severity") or "").strip().lower()
        risk_level = (filters.get("risk_level") or "").strip().lower()
        det_source = (filters.get("detection_source") or "").strip().lower()
        logset_id = (filters.get("logset_id") or "").strip()
        date_from = (filters.get("date_from") or "").strip()
        date_to = (filters.get("date_to") or "").strip()

        if severity:
            items = [i for i in items if i["severity"] == severity]
        if risk_level:
            items = [i for i in items if i["risk_level"].lower() == risk_level]
        if det_source:
            items = [i for i in items if i["detection_source"] == det_source]
        if logset_id:
            items = [i for i in items if i["logset_id"] == logset_id]
        if date_from:
            items = [i for i in items if str(i.get("detection_time") or "")[:10] >= date_from]
        if date_to:
            items = [i for i in items if str(i.get("detection_time") or "")[:10] <= date_to]
        if search:
            items = [
                i for i in items
                if any(
                    search in str(i.get(k) or "").lower()
                    for k in ("detection_name", "source_ip", "destination_ip", "username", "hostname", "primary_ioc", "logset_name", "event_id")
                )
            ]

        sort_by = (filters.get("sort_by") or "detection_time").strip().lower()
        reverse = (filters.get("sort_order") or "desc").strip().lower() == "desc"
        if sort_by == "risk_level":
            items.sort(key=lambda i: RISK_RANK.get(i["risk_level"].lower(), 0), reverse=reverse)
        elif sort_by == "severity":
            items.sort(key=lambda i: RISK_RANK.get(i["severity"].lower(), 0), reverse=reverse)
        else:
            items.sort(key=lambda i: str(i.get("detection_time") or ""), reverse=reverse)

        return items

    @staticmethod
    def get_detection_detail(
        detection_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        findings = LogRepository.list_all_user_findings(user_id, access_token=access_token)
        events = LogRepository.list_all_user_events(user_id, access_token=access_token)
        jobs = LogRepository.list_jobs(user_id, access_token=access_token)
        indicators = ThreatRepository.list_all_user_indicators(user_id, access_token=access_token)
        lookups = ThreatRepository.list_all_user_lookups(user_id, access_token=access_token)

        ev_by_id = {e["id"]: e for e in events if e.get("id")}
        job_by_id = {j["id"]: j for j in jobs if j.get("id")}

        finding = next((f for f in findings if f.get("id") == detection_id), None)
        if not finding:
            # Handle optional reference view of normal events ("event-<uuid>")
            if detection_id.startswith("event-"):
                raw_ev_id = detection_id[len("event-"):]
                ev = ev_by_id.get(raw_ev_id)
                if not ev:
                    return None
                job = job_by_id.get(ev.get("analysis_job_id"), {})
                iocs = _extract_event_iocs(ev)
                related = _find_related_events(ev, events)
                norm = ev.get("normalised_event") or {}
                eval_status = norm.get("evaluation_status") or "complete"
                risk = assess_risk("informational", "none", len(related), [], eval_status)
                return {
                    "detection_id": detection_id,
                    "is_normal_reference": True,
                    "finding": None,
                    "event": ev,
                    "logset": {"id": job.get("id"), "name": job.get("original_filename"), "format": job.get("detected_format")},
                    "detection_evidence": {
                        "classification": norm.get("detection_classification") or "Normal",
                        "reason": norm.get("detection_reason") or "No suspicious indicators matched.",
                        "ml_prediction": ev.get("ml_prediction"),
                        "anomaly_score": ev.get("anomaly_score"),
                        "detection_source": "none",
                        "evaluation_status": eval_status,
                        "rule_matches": [],
                    },
                    "risk_assessment": risk,
                    "iocs": iocs,
                    "threat_intel_matches": [],
                    "related_activities": related,
                    "timeline": sorted(
                        related + [{
                            "id": ev.get("id"),
                            "event_id": ev.get("event_id"),
                            "event_timestamp": ev.get("event_timestamp"),
                            "event_type": ev.get("event_type"),
                            "source_ip": ev.get("source_ip"),
                            "is_primary": True,
                            "correlation_reasons": ["Selected detection event"],
                        }],
                        key=lambda t: t.get("event_timestamp") or "",
                    ),
                    "review_status": None,
                }
            return None

        ev = ev_by_id.get(finding.get("log_event_id"), {})
        job = job_by_id.get(finding.get("analysis_job_id"), {})
        norm = ev.get("normalised_event") or {}
        det_source = _derive_detection_source(finding, ev)
        iocs = _extract_event_iocs(ev)
        ti_matches = _match_threat_intel(iocs, indicators, lookups)
        related = _find_related_events(ev, events)
        eval_status = norm.get("evaluation_status") or (
            "partial_ml_unavailable" if ev.get("ml_prediction") == "Model Unavailable" else "complete"
        )
        risk = assess_risk(finding.get("severity", "informational"), det_source, len(related), ti_matches, eval_status)

        # Resolve deterministic correlation case membership for this finding
        all_records, _e2, _j2, _eb2, _jb2 = ThreatDetectionService._build_enriched_findings(
            user_id, access_token=access_token
        )
        _cases, _uncorr, finding_to_case = correlate_detection_cases(all_records)
        case_membership = finding_to_case.get(str(finding.get("id")))

        timeline = sorted(
            related + [{
                "id": ev.get("id"),
                "event_id": ev.get("event_id"),
                "event_timestamp": ev.get("event_timestamp") or finding.get("created_at"),
                "event_type": ev.get("event_type") or finding.get("title"),
                "source_ip": ev.get("source_ip"),
                "destination_ip": ev.get("destination_ip"),
                "is_primary": True,
                "correlation_reasons": ["Primary detection event"],
            }],
            key=lambda t: t.get("event_timestamp") or "",
        )

        return {
            "detection_id": finding.get("id"),
            "is_normal_reference": False,
            "finding": finding,
            "event": ev,
            "logset": {
                "id": job.get("id"),
                "name": job.get("original_filename") or "Unknown logset",
                "format": job.get("detected_format"),
            },
            "detection_evidence": {
                "classification": "Suspicious" if norm.get("detection_classification") in ("Suspicious", "Needs Review", None, "") else norm.get("detection_classification"),
                "reason": norm.get("detection_reason") or finding.get("description"),
                "ml_prediction": ev.get("ml_prediction"),
                "anomaly_score": ev.get("anomaly_score"),
                "detection_source": det_source,
                "evaluation_status": eval_status,
                "rule_matches": norm.get("rule_matches") or [],
                "evidence_payload": finding.get("evidence") or {},
            },
            "correlation_evidence": case_membership,
            "source_traceability": {
                "logset_name": job.get("original_filename") or "Unknown logset",
                "analysis_job_id": finding.get("analysis_job_id"),
                "event_id": ev.get("event_id"),
                "log_event_id": finding.get("log_event_id"),
                "security_finding_id": finding.get("id"),
                "source_module": "log_analysis",
            },
            "risk_assessment": risk,
            "iocs": iocs,
            "threat_intel_matches": ti_matches,
            "related_activities": related,
            "timeline": timeline,
            "review_status": None,
            "review_status_note": "Analyst triage status persistence requires adding columns to detection_findings (pending project-owner approval).",
        }
