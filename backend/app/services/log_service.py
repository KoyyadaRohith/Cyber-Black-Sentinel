"""Log Analysis backend orchestration service aligned with 13-table schema."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid
from flask import current_app

from app.repositories.base import utc_now_iso


def _normalize_timestamp(val: Any) -> Optional[str]:
    """Convert Unix epoch numbers (or numeric strings) to ISO-8601 UTC for PostgreSQL TIMESTAMPTZ."""
    if val is None or val == "":
        return None
    if isinstance(val, (int, float)):
        try:
            return datetime.fromtimestamp(float(val), tz=timezone.utc).isoformat()
        except (OSError, OverflowError, ValueError):
            return None
    s = str(val).strip()
    if not s:
        return None
    try:
        epoch = float(s)
        return datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat()
    except (ValueError, OSError, OverflowError):
        return s
from app.repositories.log_repository import LogRepository
from app.repositories.storage_repository import StorageRepository
from app.services.detection_service import DetectionService
from app.services.ml_service import MLService
from app.utils.validators import extract_iocs_from_text, sanitize_filename, validate_file_extension


def classify_persisted_event(
    ev: Dict[str, Any],
    ev_findings: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Single canonical classification helper shared by Log Analysis, Threat Detection,
    and Incident Management.

    Strictly returns one of two final detection classifications:
    - "Suspicious": matched a deterministic rule or a compatible ML model anomaly.
    - "Normal": all required evaluation stages completed with no suspicious match.

    Processing failures or unsupported/unprocessed records return classification=None
    with technical details in `evaluation_status` and `detection_reason` — never
    converting them to "Normal" or introducing a third detection classification.
    """
    norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
    findings = ev_findings or []
    sev_rank = {"informational": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}

    persisted_cls = str(norm.get("detection_classification") or "").strip()
    persisted_sev = str(norm.get("severity") or "").strip().lower()
    persisted_source = str(norm.get("detection_source") or "").strip() or "none"
    persisted_reason = str(norm.get("detection_reason") or "").strip()
    persisted_eval = str(norm.get("evaluation_status") or "").strip() or "complete"

    is_auditd_ev = str(ev.get("event_source") or "").lower() == "linux_auditd"
    rules = norm.get("rule_matches") if isinstance(norm.get("rule_matches"), list) else []
    ml_pred = str(ev.get("ml_prediction") or "").strip()
    ml_low = ml_pred.lower()
    is_anom = "anomalous" in ml_low or ml_low in ("suspicious", "anomaly", "malicious")
    is_unavail = ml_low in ("model unavailable", "unavailable", "")
    is_ml_error = "error" in ml_low or "failed" in ml_low

    if persisted_cls:
        # Enforce strict two-category final policy (Suspicious / Normal) on legacy persisted rows
        if persisted_cls == "Needs Review":
            if rules or findings or is_anom:
                persisted_cls = "Suspicious"
            else:
                persisted_cls = None
                persisted_eval = "processing_incomplete"
        elif persisted_cls == "Not Fully Evaluated":
            if is_auditd_ev and persisted_eval in ("rule_only_completed", "partial_ml_unavailable", "complete"):
                persisted_cls = "Normal"
                persisted_eval = "rule_only_completed"
            elif rules or findings:
                persisted_cls = "Suspicious"
            else:
                # Keep unprocessed/unsupported records out of both Normal and Suspicious
                persisted_cls = None
                persisted_eval = "partial_ml_unavailable"

        # Derive highest severity across persisted norm.severity & linked findings (without changing classification).
        # Normal events with no matched rules and no linked findings must NOT inherit stale supplementary
        # PU-RF risk tiers (e.g. High/Critical) as their final detection severity.
        if str(persisted_cls).lower() == "normal" and not rules and not findings:
            best_sev = "informational"
        else:
            best_sev = persisted_sev if persisted_sev in sev_rank else "informational"
            for f in findings:
                fs = str(f.get("severity") or "").lower()
                if sev_rank.get(fs, -1) > sev_rank.get(best_sev, -1):
                    best_sev = fs
        return {
            "classification": persisted_cls,
            "detection_source": persisted_source,
            "detection_reason": persisted_reason,
            "severity": best_sev,
            "evaluation_status": persisted_eval,
        }

    # Fallback ONLY for legacy rows saved before normalised_event.detection_classification existed
    if rules and is_anom:
        cls: Optional[str] = "Suspicious"
        src = "both"
        reason = f"Matched {len(rules)} rule(s) and flagged anomalous by ML."
        eval_st = "complete"
    elif rules:
        cls = "Suspicious"
        src = "rule_based"
        reason = str(rules[0].get("reason") or rules[0].get("rule_title") or "Matched deterministic rule.")
        eval_st = "rule_only_completed" if (is_auditd_ev or is_unavail) else "complete"
    elif findings:
        cls = "Suspicious"
        src = str(findings[0].get("finding_source") or "rule_based")
        reason = str(findings[0].get("description") or findings[0].get("title") or "Linked detection finding.")
        eval_st = "complete"
    elif is_anom:
        cls = "Suspicious"
        src = "ml_anomaly"
        reason = "Flagged as anomalous by compatible ML scoring."
        eval_st = "complete"
    elif is_ml_error:
        cls = None
        src = "none"
        reason = f"Evaluation incomplete due to ML inference failure: {ml_pred}"
        eval_st = "ml_inference_failed"
    elif is_auditd_ev and is_unavail:
        cls = "Normal"
        src = "rule_based"
        reason = (
            "No suspicious activity was detected by the executed deterministic rules "
            "(ML model not available for linux_auditd; not proof that the event is completely safe)."
        )
        eval_st = "rule_only_completed"
    elif is_unavail:
        cls = None
        src = "none"
        reason = "No compatible ML model is available and no applicable deterministic rules completed for this format."
        eval_st = "partial_ml_unavailable"
    elif ml_low in ("normal", "benign", "baseline"):
        cls = "Normal"
        src = "none"
        reason = (
            "No suspicious activity was detected by the executed detection methods "
            "(not proof that the event is completely safe)."
        )
        eval_st = "complete"
    else:
        cls = None
        src = "none"
        reason = f"Unrecognized evaluation state: {ml_pred}"
        eval_st = "processing_incomplete"

    best_sev = "informational"
    for f in findings:
        fs = str(f.get("severity") or "").lower()
        if sev_rank.get(fs, -1) > sev_rank.get(best_sev, -1):
            best_sev = fs
    for r in rules:
        rs = str(r.get("severity") or "").lower()
        if sev_rank.get(rs, -1) > sev_rank.get(best_sev, -1):
            best_sev = rs

    return {
        "classification": cls,
        "detection_source": src,
        "detection_reason": reason,
        "severity": best_sev,
        "evaluation_status": eval_st,
    }


class LogService:
    @staticmethod
    def process_upload(
        user_id: str,
        filename: str,
        file_bytes: bytes,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        allowed_exts = current_app.config.get("ALLOWED_LOG_EXTENSIONS", {".log"})
        ext = ("." + str(filename or "").strip().rsplit(".", 1)[-1].lower()) if "." in str(filename or "") else ""
        if ext in (".csv", ".json", ".jsonl", ".txt"):
            raise ValueError(
                f"'{ext}' upload support is disabled. Only .log files are accepted."
            )
        valid_ext, ext_msg = validate_file_extension(filename, allowed_exts)
        if not valid_ext:
            raise ValueError(ext_msg)
        if not file_bytes:
            raise ValueError("Uploaded log file is empty.")

        # Parse & score in memory FIRST so failed/unsupported uploads are NEVER saved
        text = file_bytes.decode("utf-8-sig", errors="replace")
        lines = text.splitlines()
        ml_result = MLService.parse_and_score(lines)
        parse_res = ml_result["parse_result"]

        if ml_result["detected_format"] == "csv_log":
            raise ValueError(
                "CSV upload support is temporarily disabled. Supported formats: JSON, JSONL, LOG and TXT."
            )
        if ml_result["detected_format"] == "unsupported" or parse_res.parsed_count == 0:
            err_detail = "; ".join(parse_res.errors) or "Unsupported or empty log format."
            raise ValueError(err_detail)

        job_id = str(uuid.uuid4())
        safe_name = sanitize_filename(filename)
        storage_path = StorageRepository.upload_log(
            user_id, job_id, safe_name, file_bytes, access_token=access_token
        )

        job = LogRepository.create_job(
            {
                "id": job_id,
                "user_id": user_id,
                "original_filename": safe_name,
                "storage_bucket": current_app.config.get("SUPABASE_STORAGE_LOGS_BUCKET", "security-logs"),
                "storage_path": storage_path,
                "file_size": len(file_bytes),
                "content_type": "application/octet-stream",
                "detected_format": ml_result["detected_format"],
                "processing_status": "processing",
                "total_events": 0,
                "normal_count": 0,
                "anomaly_count": 0,
                "rule_finding_count": 0,
                "summary": {"extracted_iocs": {"ips": [], "domains": [], "urls": [], "hashes": []}},
            },
            access_token=access_token,
        )

        try:
            if str(ml_result.get("detected_format") or "").lower() == "linux_auditd":
                from ml.preprocessing.parsers.linux_auditd_parser import enrich_auditd_destinations

                enrich_auditd_destinations(
                    parse_res.records,
                    monitored_host_ip=current_app.config.get("MONITORED_HOST_IP"),
                )

            rule_matches = DetectionService.evaluate_events(parse_res.records)
            matches_by_idx: Dict[int, List[Dict[str, Any]]] = {}
            for rm in rule_matches:
                matches_by_idx.setdefault(rm["record_index"], []).append(rm)
                # Back-link earlier events participating in a completed Windows correlated attack sequence
                ev_payload = rm.get("matched_evidence") if isinstance(rm.get("matched_evidence"), dict) else {}
                if ev_payload.get("event_family") == "windows":
                    for rel_idx in ev_payload.get("related_record_indices") or []:
                        if rel_idx != rm["record_index"] and rel_idx is not None:
                            linked = matches_by_idx.setdefault(rel_idx, [])
                            if not any(existing.get("rule_code") == rm.get("rule_code") for existing in linked):
                                linked.append(rm)

            pred_by_idx = {p["record_index"]: p for p in ml_result["predictions"]}

            # Primary LogX PU-Bagging Random Forest inference for compatible windows_event_jsonl records
            logx_by_idx: Dict[int, Dict[str, Any]] = {}
            logx_inference_error: Optional[str] = None
            is_windows_fmt = str(ml_result.get("detected_format") or "").lower() == "windows_event_jsonl"
            if is_windows_fmt:
                try:
                    from app.services.logx_threat_detection.service import (
                        LogXThreatDetectionService,
                        _map_sentinel_event_to_auth_record,
                    )

                    mapped_logx: List[Dict[str, Any]] = []
                    idx_by_record_id: Dict[str, int] = {}
                    for pos, rec in enumerate(parse_res.records):
                        idx_val = rec.get("record_index")
                        cand_ev = {
                            "id": f"idx-{idx_val}",
                            "event_timestamp": rec.get("event_timestamp"),
                            "event_id": rec.get("event_id"),
                            "event_type": rec.get("event_type"),
                            "source_ip": rec.get("source_ip"),
                            "destination_ip": rec.get("destination_ip"),
                            "hostname": rec.get("host"),
                            "username": rec.get("username"),
                            "raw_event": rec.get("raw_event"),
                            "normalised_event": {"extra": rec.get("extra") or {}},
                        }
                        m = _map_sentinel_event_to_auth_record(cand_ev, pos)
                        if m is not None:
                            mapped_logx.append(m)
                            idx_by_record_id[m["record_id"]] = idx_val
                    if mapped_logx:
                        logx_out = LogXThreatDetectionService.run_on_records(
                            mapped_logx,
                            source_label="windows_event_jsonl",
                            include_low_alerts=False,
                        )
                        inf_ts = utc_now_iso()
                        for det in logx_out.get("detections") or []:
                            rid = det.get("record_id")
                            if rid in idx_by_record_id:
                                det["inference_timestamp"] = inf_ts
                                logx_by_idx[idx_by_record_id[rid]] = det
                except Exception as exc:
                    logx_inference_error = str(exc)

            event_rows = []
            cls_counts = {
                "suspicious": 0,
                "normal": 0,
                "unprocessed": 0,
            }
            for rec in parse_res.records:
                idx = rec.get("record_index")
                pred = pred_by_idx.get(idx, {})
                ml_label = pred.get("anomaly_status", "Model Unavailable")
                ml_low = str(ml_label).lower()
                ml_is_anomalous = "anomalous" in ml_low
                ml_unavailable = ml_label == "Model Unavailable"
                ml_failed = "error" in ml_low or "failed" in ml_low
                rec_rules = matches_by_idx.get(idx, [])
                has_rules = bool(rec_rules)

                is_auditd = str(ml_result.get("detected_format") or "").lower() == "linux_auditd"
                logx_det = logx_by_idx.get(idx)
                model_meta_extra: Dict[str, Any] = {}

                if logx_det is not None:
                    # Preserve full PU-Bagging Random Forest v1.0.0 evidence as SUPPLEMENTARY ML evidence
                    # (documented NTLM protocol shortcut bias: must NOT solely decide Suspicious/Normal).
                    mres = logx_det.get("model_results") or {}
                    rf_tier = str(mres.get("random_forest_tier") or "INVALID").upper()
                    rf_score = mres.get("random_forest_suspicion_score")
                    raw_ev = rec.get("raw_event") if isinstance(rec.get("raw_event"), dict) else {}
                    ev_id_str = str(rec.get("event_id") or "")
                    outcome_low = str(raw_ev.get("success_or_failure") or "").strip().lower()
                    is_auth_fail_ev = ev_id_str == "4625" or outcome_low in ("fail", "failed", "failure")
                    rf_pred_label = (
                        "Suspicious (Ranking)"
                        if rf_tier in ("MEDIUM", "HIGH")
                        else ("Normal (Ranking)" if rf_tier == "LOW" else "Invalid")
                    )
                    model_meta_extra = {
                        "primary_model_name": (logx_det.get("model_metadata") or {}).get("primary_model") or "PU-Bagging Random Forest",
                        "primary_model_version": (logx_det.get("model_metadata") or {}).get("model_version") or "1.0.0",
                        "rf_score": rf_score,
                        "rf_tier": rf_tier,
                        "rf_risk_level": str(logx_det.get("risk_level") or "").lower() or None,
                        "rf_prediction": rf_pred_label,
                        "rf_role": "supplementary_evidence",
                        "applied_threshold": 0.5,
                        "inference_timestamp": logx_det.get("inference_timestamp"),
                        "model_limitation": (
                            "PU-RF v1.0.0 output is an uncalibrated ranking score with documented NTLM protocol bias; "
                            "preserved as supplementary evidence and does not solely determine final classification."
                        ),
                    }
                    if rf_tier == "INVALID":
                        classification = None
                        detection_source = "none"
                        detection_reason = f"Supplementary ML model produced invalid score ({rf_score}); record preserved without classification."
                        eval_status = "ml_inference_failed"
                        cls_counts["unprocessed"] += 1
                    elif has_rules:
                        classification = "Suspicious"
                        detection_source = "both" if ml_is_anomalous else "rule_based"
                        primary_rule = rec_rules[0]
                        detection_reason = primary_rule.get("reason") or (
                            f"Matched verified detection rule: {primary_rule.get('rule_title')} ({primary_rule.get('rule_code')})."
                        )
                        eval_status = "complete"
                        cls_counts["suspicious"] += 1
                    elif ml_is_anomalous:
                        classification = "Suspicious"
                        detection_source = "ml_anomaly"
                        detection_reason = (
                            f"Flagged anomalous by Isolation Forest scoring; "
                            f"PU-RF v1.0.0 supplementary score={rf_score} ({rf_tier})."
                        )
                        eval_status = "complete"
                        cls_counts["suspicious"] += 1
                    else:
                        classification = "Normal"
                        detection_source = "none"
                        if is_auth_fail_ev:
                            detection_reason = (
                                "Isolated failed authentication did not meet correlation thresholds "
                                "(CBS-AUTH-SEQ-001/002/003); PU-RF v1.0.0 supplementary score="
                                f"{rf_score} ({rf_tier}; not proof that the event is completely safe)."
                            )
                        else:
                            detection_reason = (
                                "All required evaluation stages completed with no qualifying suspicious evidence "
                                f"(PU-RF v1.0.0 supplementary score={rf_score}, tier={rf_tier}; "
                                "not proof that the event is completely safe)."
                            )
                        eval_status = "complete"
                        cls_counts["normal"] += 1
                    ml_label = f"{rf_pred_label} · PU-RF v1.0.0"
                elif is_windows_fmt and logx_inference_error:
                    classification = None
                    detection_source = "none"
                    detection_reason = f"Primary ML model inference failed: {logx_inference_error}"
                    eval_status = "ml_inference_failed"
                    cls_counts["unprocessed"] += 1
                elif has_rules and ml_is_anomalous:
                    classification = "Suspicious"
                    detection_source = "both"
                    detection_reason = f"Matched {len(rec_rules)} security rule(s) and flagged anomalous by ML."
                    eval_status = "complete"
                    cls_counts["suspicious"] += 1
                elif has_rules:
                    classification = "Suspicious"
                    detection_source = "rule_based"
                    primary_rule = rec_rules[0]
                    detection_reason = primary_rule.get("reason") or (
                        f"Matched deterministic rule: {primary_rule.get('rule_title')} ({primary_rule.get('rule_code')})."
                    )
                    eval_status = "rule_only_completed" if (is_auditd or ml_unavailable) else "complete"
                    cls_counts["suspicious"] += 1
                elif ml_is_anomalous:
                    classification = "Suspicious"
                    detection_source = "ml_anomaly"
                    detection_reason = "Flagged as anomalous by compatible ML scoring."
                    eval_status = "complete"
                    cls_counts["suspicious"] += 1
                elif ml_failed:
                    # Do NOT convert inference failures into Normal
                    classification = None
                    detection_source = "none"
                    detection_reason = f"ML inference failed: {ml_label}. Record preserved without classification."
                    eval_status = "ml_inference_failed"
                    cls_counts["unprocessed"] += 1
                elif ml_unavailable:
                    if is_auditd:
                        # Approved Linux auditd policy: deterministic rules completed with zero matches -> Normal
                        classification = "Normal"
                        detection_source = "rule_based"
                        detection_reason = (
                            "No suspicious activity was detected by the executed deterministic rules "
                            "(ML model not available for linux_auditd; not proof that the event is completely safe)."
                        )
                        eval_status = "rule_only_completed"
                        cls_counts["normal"] += 1
                    else:
                        # Keep unsupported/unprocessed records out of both Normal and Suspicious
                        classification = None
                        detection_source = "none"
                        detection_reason = (
                            "No compatible ML model is available and no suspicious rules matched for this format. "
                            "Technical evaluation incomplete; not classified as Normal."
                        )
                        eval_status = "partial_ml_unavailable"
                        cls_counts["unprocessed"] += 1
                else:
                    classification = "Normal"
                    detection_source = "none"
                    detection_reason = (
                        "No suspicious activity was detected by the executed ML and rule-based checks "
                        "(not proof that the event is completely safe)."
                    )
                    eval_status = "complete"
                    cls_counts["normal"] += 1

                sev_rank = {"informational": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}
                event_severity = "informational"
                if has_rules:
                    for rm in rec_rules:
                        s = str(rm.get("severity") or "medium").lower()
                        if sev_rank.get(s, 0) > sev_rank.get(event_severity, 0):
                            event_severity = s
                if ml_is_anomalous:
                    s = str(pred.get("priority_tier") or "medium").lower()
                    if sev_rank.get(s, 0) > sev_rank.get(event_severity, 0):
                        event_severity = s if s in sev_rank else "medium"
                if str(classification or "").lower() == "normal":
                    event_severity = "informational"

                event_rows.append(
                    {
                        "id": str(uuid.uuid4()),
                        "user_id": user_id,
                        "analysis_job_id": job_id,
                        "record_index": idx,
                        "event_timestamp": _normalize_timestamp(rec.get("event_timestamp")),
                        "event_source": rec.get("event_source"),
                        "event_type": rec.get("event_type"),
                        "event_id": rec.get("event_id"),
                        "hostname": rec.get("host"),
                        "username": rec.get("username"),
                        "source_ip": rec.get("source_ip"),
                        "destination_ip": rec.get("destination_ip"),
                        "source_port": rec.get("source_port"),
                        "destination_port": rec.get("destination_port"),
                        "protocol": rec.get("protocol"),
                        "model_family": ml_result["model_family"],
                        "ml_prediction": ml_label,
                        "anomaly_score": pred.get("anomaly_score"),
                        "normalised_event": {
                            "process_name": rec.get("process_name"),
                            "command_line": rec.get("command_line"),
                            "rule_matches": rec_rules,
                            "extra": rec.get("extra") or {},
                            "detection_classification": classification,
                            "detection_source": detection_source,
                            "detection_reason": detection_reason,
                            "evaluation_status": eval_status,
                            "severity": event_severity,
                            **model_meta_extra,
                        },
                        "raw_event": rec.get("raw_event") if isinstance(rec.get("raw_event"), dict) else {"raw": str(rec.get("raw_event"))},
                    }
                )

            saved_events = LogRepository.insert_events(event_rows, access_token=access_token)
            event_id_by_idx = {e["record_index"]: e["id"] for e in saved_events}

            finding_rows = []
            for pred in ml_result["predictions"]:
                if "Anomalous" in pred.get("anomaly_status", ""):
                    idx = pred["record_index"]
                    sev = str(pred.get("priority_tier", "medium")).lower()
                    if sev not in ("informational", "low", "medium", "high", "critical"):
                        sev = "medium"
                    finding_rows.append(
                        {
                            "id": str(uuid.uuid4()),
                            "user_id": user_id,
                            "analysis_job_id": job_id,
                            "log_event_id": event_id_by_idx.get(idx),
                            "finding_source": "ml_anomaly",
                            "severity": sev,
                            "title": f"ML Anomaly Prioritization (Record #{idx})",
                            "description": ml_result["disclaimer"],
                            "evidence": {"anomaly_score": pred.get("anomaly_score"), "model_family": ml_result["model_family"]},
                        }
                    )

            for rm in rule_matches:
                idx = rm["record_index"]
                ev_id = event_id_by_idx.get(idx)
                sev = str(rm.get("severity", "medium")).lower()
                if sev not in ("informational", "low", "medium", "high", "critical"):
                    sev = "medium"
                finding_rows.append(
                    {
                        "id": str(uuid.uuid4()),
                        "user_id": user_id,
                        "analysis_job_id": job_id,
                        "log_event_id": ev_id,
                        "finding_source": "rule_based",
                        "severity": sev,
                        "title": f"Rule Match: {rm['rule_title']} ({rm['rule_code']})",
                        "description": rm.get("reason") or f"Deterministic rule match on record #{idx}.",
                        "evidence": rm["matched_evidence"],
                    }
                )

            if finding_rows:
                LogRepository.insert_findings(finding_rows, access_token=access_token)

            extracted_iocs = extract_iocs_from_text(text)
            # Mark job Completed when parsing and rule-based detection finish successfully,
            # even when ML is unavailable (ML limitations are tracked separately in summary).
            final_status = "completed"

            updated = LogRepository.update_job(
                job_id,
                user_id,
                {
                    "detected_format": ml_result["detected_format"],
                    "processing_status": final_status,
                    "total_events": parse_res.parsed_count,
                    "normal_count": ml_result["normal_count"],
                    "anomaly_count": ml_result["anomalous_count"],
                    "rule_finding_count": len(rule_matches),
                    "summary": {
                        "extracted_iocs": extracted_iocs,
                        "ml_supported": ml_result["ml_supported"],
                        "model_family": ml_result["model_family"],
                        "model_version": ml_result["model_version"],
                        "malformed_lines": parse_res.malformed_count,
                        "classification_counts": cls_counts,
                        "limitation": ml_result["limitation"],
                        "disclaimer": ml_result["disclaimer"],
                    },
                    "completed_at": utc_now_iso(),
                },
                access_token=access_token,
            )
            return updated or job
        except Exception:
            # Clean up partial job & uploaded file so failed analyses are never left recorded
            try:
                LogRepository.delete_job(job_id, user_id, access_token=access_token)
            except Exception:
                pass
            try:
                StorageRepository.delete_log(storage_path, user_id, access_token=access_token)
            except Exception:
                pass
            raise
