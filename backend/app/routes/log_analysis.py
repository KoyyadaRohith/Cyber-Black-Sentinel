"""Log Analysis API routes (/api/v1/log-analysis)."""

import csv
import io
import json
import uuid
from typing import Any, Dict, List
from flask import Blueprint, Response, current_app, g, request
from app.middleware.authentication import require_auth
from app.repositories.log_repository import LogRepository
from app.repositories.storage_repository import StorageRepository
from app.services.log_service import LogService, classify_persisted_event
from app.services.report_service import ReportService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

log_analysis_bp = Blueprint("log_analysis", __name__)


def _match_date_range(ts: Any, date_from: str, date_to: str) -> bool:
    if not date_from and not date_to:
        return True
    s = str(ts or "")[:10]
    if not s:
        return False
    if date_from and s < date_from:
        return False
    if date_to and s > date_to:
        return False
    return True


def _filter_findings_list(findings: List[Dict[str, Any]], params: Dict[str, Any]) -> List[Dict[str, Any]]:
    finding_source = (params.get("finding_source") or "").strip().lower()
    severity = (params.get("severity") or "").strip().lower()
    search = (params.get("search") or "").strip().lower()
    date_from = (params.get("date_from") or "").strip()
    date_to = (params.get("date_to") or "").strip()

    out = findings
    if finding_source:
        out = [f for f in out if str(f.get("finding_source") or "").lower() == finding_source]
    if severity:
        out = [f for f in out if str(f.get("severity") or "").lower() == severity]
    if date_from or date_to:
        out = [f for f in out if _match_date_range(f.get("created_at"), date_from, date_to)]
    if search:
        out = [
            f
            for f in out
            if search in str(f.get("title") or "").lower()
            or search in str(f.get("description") or "").lower()
            or search in str(f.get("evidence") or "").lower()
        ]
    return out


@log_analysis_bp.post("/log-analysis/jobs")
@require_auth
def create_analysis_job():
    if "file" not in request.files:
        return error_response("No log file provided under 'file' field.", 400, "MISSING_FILE")
    file_obj = request.files["file"]
    if not file_obj.filename:
        return error_response("Uploaded filename is empty.", 400, "EMPTY_FILENAME")
    try:
        job = LogService.process_upload(
            user_id=g.current_user_id,
            filename=file_obj.filename,
            file_bytes=file_obj.read(),
            access_token=g.current_access_token,
        )
        status_code = 201 if job.get("processing_status") != "failed" else 422
        return success_response(job, "Log analysis job processed.", status_code=status_code)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@log_analysis_bp.post("/log-analysis/uploads/authorize")
@require_auth
def authorize_direct_log_upload():
    """Issue a short-lived RLS-scoped signed upload URL for direct browser-to-Supabase Storage uploads."""
    body = request.get_json(silent=True) or {}
    filename = str(body.get("filename") or "").strip()
    if not filename:
        return error_response("Filename is required.", 400, "EMPTY_FILENAME")

    allowed_exts = current_app.config.get("ALLOWED_LOG_EXTENSIONS", {".log"})
    lower_name = filename.lower()
    if not any(lower_name.endswith(ext) for ext in allowed_exts):
        return error_response(
            f"Unsupported file extension. Allowed: {', '.join(sorted(allowed_exts))}.",
            400,
            "INVALID_EXTENSION",
        )

    raw_size = body.get("size_bytes")
    if raw_size is None:
        return error_response("File size ('size_bytes') is required.", 400, "MISSING_SIZE")
    try:
        size_bytes = int(raw_size)
    except (TypeError, ValueError):
        return error_response("'size_bytes' must be an integer.", 400, "INVALID_SIZE")

    max_bytes = int(current_app.config.get("MAX_CONTENT_LENGTH", 25 * 1024 * 1024))
    if size_bytes <= 0:
        return error_response("Log file must be non-empty.", 400, "EMPTY_FILE")
    if size_bytes > max_bytes:
        max_mb = current_app.config.get("MAX_UPLOAD_MB", 25)
        return error_response(f"Log file exceeds the {max_mb} MB upload limit.", 400, "FILE_TOO_LARGE")

    job_id = str(uuid.uuid4())
    try:
        signed = StorageRepository.create_signed_log_upload_url(
            user_id=g.current_user_id,
            job_id=job_id,
            filename=filename,
            access_token=g.current_access_token,
        )
    except Exception:
        return error_response("Unable to authorize direct storage upload.", 502, "STORAGE_AUTH_ERROR")

    return success_response(
        {
            "job_id": job_id,
            "bucket": signed["bucket"],
            "storage_path": signed["path"],
            "signed_url": signed["signed_url"],
            "token": signed.get("token"),
            "max_bytes": max_bytes,
        },
        "Direct upload authorized.",
        status_code=200,
    )


@log_analysis_bp.post("/log-analysis/jobs/from-storage")
@require_auth
def create_analysis_job_from_storage():
    """Validate ownership of a privately uploaded log object and run existing analysis pipeline."""
    body = request.get_json(silent=True) or {}
    storage_path = str(body.get("storage_path") or "").strip()
    filename = str(body.get("filename") or "").strip()

    if not storage_path or not filename:
        return error_response("'storage_path' and 'filename' are required.", 400, "MISSING_FIELDS")
    if storage_path.startswith("/") or ".." in storage_path.split("/") or "\\" in storage_path:
        return error_response("Invalid storage path.", 400, "INVALID_PATH")
    if not storage_path.startswith(f"{g.current_user_id}/"):
        return error_response("Access denied: storage object does not belong to the authenticated user.", 403, "FORBIDDEN")

    allowed_exts = current_app.config.get("ALLOWED_LOG_EXTENSIONS", {".log"})
    if not any(filename.lower().endswith(ext) for ext in allowed_exts):
        return error_response(
            f"Unsupported file extension. Allowed: {', '.join(sorted(allowed_exts))}.",
            400,
            "INVALID_EXTENSION",
        )

    file_bytes = StorageRepository.download_log(
        storage_path=storage_path,
        user_id=g.current_user_id,
        access_token=g.current_access_token,
    )
    if file_bytes is None:
        return error_response("Uploaded log object not found in private storage.", 404, "NOT_FOUND")
    if len(file_bytes) == 0:
        return error_response("Uploaded log file is empty.", 400, "EMPTY_FILE")
    max_bytes = int(current_app.config.get("MAX_CONTENT_LENGTH", 25 * 1024 * 1024))
    if len(file_bytes) > max_bytes:
        max_mb = current_app.config.get("MAX_UPLOAD_MB", 25)
        return error_response(f"Log file exceeds the {max_mb} MB upload limit.", 400, "FILE_TOO_LARGE")

    try:
        job = LogService.process_upload(
            user_id=g.current_user_id,
            filename=filename,
            file_bytes=file_bytes,
            access_token=g.current_access_token,
        )
        status_code = 201 if job.get("processing_status") != "failed" else 422
        return success_response(job, "Log analysis job processed from storage.", status_code=status_code)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@log_analysis_bp.get("/log-analysis/jobs")
@require_auth
def list_analysis_jobs():
    page, limit = parse_pagination(request)
    jobs = LogRepository.list_jobs(g.current_user_id, access_token=g.current_access_token)

    q = (request.args.get("search") or "").strip().lower()
    status = (request.args.get("status") or "").strip().lower()
    fmt = (request.args.get("format") or "").strip().lower()
    date_from = (request.args.get("date_from") or "").strip()
    date_to = (request.args.get("date_to") or "").strip()

    if q:
        jobs = [
            j
            for j in jobs
            if q in str(j.get("original_filename") or "").lower()
            or q in str(j.get("detected_format") or "").lower()
            or q in str(j.get("id") or "").lower()
        ]
    if status:
        if status == "completed":
            jobs = [
                j
                for j in jobs
                if str(j.get("processing_status") or "").lower() in ("completed", "partially_completed")
            ]
        else:
            jobs = [j for j in jobs if str(j.get("processing_status") or "").lower() == status]
    if fmt:
        jobs = [j for j in jobs if str(j.get("detected_format") or "").lower() == fmt]
    if date_from or date_to:
        jobs = [j for j in jobs if _match_date_range(j.get("created_at"), date_from, date_to)]

    items, meta = paginate_list(jobs, page, limit)
    return success_response(items, "Analysis jobs retrieved.", pagination=meta)


@log_analysis_bp.get("/log-analysis/jobs/<job_id>")
@require_auth
def get_analysis_job(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    return success_response(job, "Analysis job retrieved.")


@log_analysis_bp.delete("/log-analysis/jobs/<job_id>")
@require_auth
def delete_analysis_job(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    try:
        deleted = LogRepository.delete_job(job_id, g.current_user_id, access_token=g.current_access_token)
    except Exception:
        return error_response(
            "Database denied deleting this log set. Run 09_LOG_DELETE_RLS_ADDITIVE.sql in Supabase SQL Editor to enable owner-scoped DELETE policies.",
            403,
            "DELETE_FORBIDDEN",
        )
    if not deleted:
        return error_response(
            "Unable to delete log set — DELETE RLS policy may be missing on analysis_jobs. Run 09_LOG_DELETE_RLS_ADDITIVE.sql in Supabase SQL Editor.",
            403,
            "DELETE_FORBIDDEN",
        )
    storage_path = job.get("storage_path")
    if storage_path:
        try:
            StorageRepository.delete_log(storage_path, g.current_user_id, access_token=g.current_access_token)
        except Exception:
            pass
    return success_response({"deleted": True, "id": job_id}, "Log analysis job deleted.")


@log_analysis_bp.get("/log-analysis/jobs/<job_id>/summary")
@require_auth
def get_analysis_summary(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    rule_matches = LogRepository.list_rule_matches(job_id, g.current_user_id, access_token=g.current_access_token)
    return success_response(
        {
            "job": job,
            "rule_matches": rule_matches,
        },
        "Analysis summary retrieved.",
    )


@log_analysis_bp.get("/log-analysis/jobs/<job_id>/events")
@require_auth
def get_analysis_events(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    page, limit = parse_pagination(request)
    events = LogRepository.list_events(job_id, g.current_user_id, access_token=g.current_access_token)
    findings = LogRepository.list_findings(job_id, g.current_user_id, access_token=g.current_access_token)
    findings_by_event: Dict[str, List[Dict[str, Any]]] = {}
    for f in findings:
        eid = f.get("log_event_id")
        if eid:
            findings_by_event.setdefault(str(eid), []).append(f)

    # Canonicalize every event through classify_persisted_event so Analysed Logs,
    # Security Findings, and Incident Management always agree 100% on status & severity.
    enriched_events: List[Dict[str, Any]] = []
    for ev in events:
        ev_id_key = str(ev.get("id") or "")
        canonical = classify_persisted_event(ev, findings_by_event.get(ev_id_key, []))
        norm = dict(ev.get("normalised_event") or {})
        norm["detection_classification"] = canonical["classification"]
        norm["detection_source"] = canonical["detection_source"]
        norm["detection_reason"] = canonical["detection_reason"]
        norm["evaluation_status"] = canonical["evaluation_status"]
        norm["severity"] = canonical["severity"]
        copy_ev = dict(ev)
        copy_ev["normalised_event"] = norm
        enriched_events.append(copy_ev)
    events = enriched_events

    q = (request.args.get("search") or "").strip().lower()
    date_from = (request.args.get("date_from") or "").strip()
    date_to = (request.args.get("date_to") or "").strip()

    exact_filters = {
        "event_source": (request.args.get("event_source") or "").strip().lower(),
        "event_type": (request.args.get("event_type") or "").strip().lower(),
        "event_id": (request.args.get("event_id") or "").strip().lower(),
        "hostname": (request.args.get("hostname") or "").strip().lower(),
        "username": (request.args.get("username") or "").strip().lower(),
        "source_ip": (request.args.get("source_ip") or "").strip().lower(),
        "destination_ip": (request.args.get("destination_ip") or "").strip().lower(),
        "ml_prediction": (request.args.get("ml_prediction") or "").strip().lower(),
    }

    for field, target in exact_filters.items():
        if target:
            events = [e for e in events if target in str(e.get(field) or "").lower()]

    classification = (request.args.get("classification") or "").strip().lower()
    if classification:
        events = [
            e for e in events
            if str((e.get("normalised_event") or {}).get("detection_classification") or "").lower() == classification
        ]

    severity_f = (request.args.get("severity") or "").strip().lower()
    if severity_f:
        events = [
            e for e in events
            if str((e.get("normalised_event") or {}).get("severity") or "").lower() == severity_f
        ]

    det_source = (request.args.get("detection_source") or "").strip().lower()
    if det_source:
        events = [
            e for e in events
            if str((e.get("normalised_event") or {}).get("detection_source") or "").lower() == det_source
        ]

    if date_from or date_to:
        events = [e for e in events if _match_date_range(e.get("event_timestamp"), date_from, date_to)]

    if q:
        events = [
            e
            for e in events
            if any(
                q in str(e.get(k) or "").lower()
                for k in (
                    "normalised_event",
                    "event_id",
                    "event_source",
                    "event_type",
                    "hostname",
                    "username",
                    "source_ip",
                    "destination_ip",
                    "protocol",
                    "ml_prediction",
                )
            )
        ]

    sort_by = (request.args.get("sort_by") or "record_index").strip().lower()
    sort_order = (request.args.get("sort_order") or "asc").strip().lower()
    reverse = sort_order == "desc"
    if sort_by in ("record_index", "event_timestamp", "event_type", "event_source", "anomaly_score"):
        events = sorted(
            events,
            key=lambda e: (e.get(sort_by) is None, e.get(sort_by) if e.get(sort_by) is not None else ""),
            reverse=reverse,
        )
    elif sort_by == "severity":
        sev_rank = {"informational": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}
        events = sorted(
            events,
            key=lambda e: sev_rank.get(str((e.get("normalised_event") or {}).get("severity") or "informational").lower(), 0),
            reverse=reverse,
        )

    items, meta = paginate_list(events, page, limit)
    return success_response(items, "Analysed log events retrieved.", pagination=meta)


@log_analysis_bp.get("/log-analysis/jobs/<job_id>/findings")
@require_auth
def get_analysis_findings(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    findings = LogRepository.list_findings(job_id, g.current_user_id, access_token=g.current_access_token)
    findings = _filter_findings_list(findings, request.args)
    if "page" in request.args or "limit" in request.args:
        page, limit = parse_pagination(request)
        items, meta = paginate_list(findings, page, limit)
        return success_response(items, "Detection findings retrieved.", pagination=meta)
    return success_response(findings, "Detection findings retrieved.")


@log_analysis_bp.get("/log-analysis/jobs/<job_id>/findings/export")
@require_auth
def export_findings_raw(job_id: str):
    """Export ALL findings belonging to a logset in CSV or JSONL with raw & normalized evidence."""
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    fmt = (request.args.get("format") or "csv").strip().lower()
    if fmt not in ("csv", "jsonl"):
        return error_response("Invalid export format. Use 'csv' or 'jsonl'.", 400, "INVALID_FORMAT")

    findings = LogRepository.list_findings(job_id, g.current_user_id, access_token=g.current_access_token)
    events = LogRepository.list_events(job_id, g.current_user_id, access_token=g.current_access_token)
    findings_by_event: Dict[str, List[Dict[str, Any]]] = {}
    for f in findings:
        eid = f.get("log_event_id")
        if eid:
            findings_by_event.setdefault(str(eid), []).append(f)

    # Canonicalize every event through classify_persisted_event so Analysed Logs,
    # Security Findings, and Incident Management always agree 100% on status & severity.
    enriched_events: List[Dict[str, Any]] = []
    for ev in events:
        ev_id_key = str(ev.get("id") or "")
        canonical = classify_persisted_event(ev, findings_by_event.get(ev_id_key, []))
        norm = dict(ev.get("normalised_event") or {})
        norm["detection_classification"] = canonical["classification"]
        norm["detection_source"] = canonical["detection_source"]
        norm["detection_reason"] = canonical["detection_reason"]
        norm["evaluation_status"] = canonical["evaluation_status"]
        norm["severity"] = canonical["severity"]
        copy_ev = dict(ev)
        copy_ev["normalised_event"] = norm
        enriched_events.append(copy_ev)
    events = enriched_events
    ev_by_id = {e["id"]: e for e in events if e.get("id")}

    safe_base = str(job.get("original_filename") or job_id).rsplit(".", 1)[0]
    enriched_rows = []
    for f in findings:
        ev = ev_by_id.get(f.get("log_event_id"), {})
        norm = ev.get("normalised_event") or {}
        enriched_rows.append({
            "finding_id": f.get("id"),
            "analysis_job_id": job_id,
            "logset_filename": job.get("original_filename"),
            "log_event_id": f.get("log_event_id"),
            "event_id": ev.get("event_id"),
            "event_timestamp": ev.get("event_timestamp"),
            "source_ip": ev.get("source_ip"),
            "destination_ip": ev.get("destination_ip"),
            "username": ev.get("username"),
            "hostname": ev.get("hostname"),
            "event_type": ev.get("event_type"),
            "event_source": ev.get("event_source"),
            "severity": f.get("severity"),
            "finding_source": f.get("finding_source"),
            "detection_classification": norm.get("detection_classification"),
            "detection_reason": norm.get("detection_reason") or f.get("description"),
            "ml_prediction": ev.get("ml_prediction"),
            "anomaly_score": ev.get("anomaly_score"),
            "title": f.get("title"),
            "evidence": f.get("evidence") or {},
            "normalised_event": norm,
            "raw_event": ev.get("raw_event") or {},
            "created_at": f.get("created_at"),
        })

    if fmt == "jsonl":
        body = "\n".join(json.dumps(r, default=str) for r in enriched_rows)
        return Response(
            body,
            mimetype="application/x-ndjson",
            headers={"Content-Disposition": f'attachment; filename="{safe_base}_findings.jsonl"'},
        )

    buf = io.StringIO()
    cols = [
        "finding_id", "analysis_job_id", "logset_filename", "event_id", "event_timestamp",
        "source_ip", "destination_ip", "username", "hostname", "event_type", "event_source",
        "severity", "finding_source", "detection_classification", "detection_reason",
        "ml_prediction", "anomaly_score", "title", "evidence", "raw_event", "created_at",
    ]
    writer = csv.DictWriter(buf, fieldnames=cols)
    writer.writeheader()
    for r in enriched_rows:
        row_copy = dict(r)
        row_copy["evidence"] = json.dumps(r["evidence"], default=str)
        row_copy["raw_event"] = json.dumps(r["raw_event"], default=str)
        writer.writerow({k: row_copy.get(k) for k in cols})

    return Response(
        buf.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_base}_findings.csv"'},
    )


@log_analysis_bp.get("/log-analysis/jobs/<job_id>/iocs")
@require_auth
def get_analysis_iocs(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    return success_response(job.get("summary", {}).get("extracted_iocs", {}), "Extracted IOCs retrieved.")


@log_analysis_bp.post("/log-analysis/jobs/<job_id>/pdf")
@require_auth
def export_analysis_pdf(job_id: str):
    job = LogRepository.get_job(job_id, g.current_user_id, access_token=g.current_access_token)
    if not job:
        return error_response("Analysis job not found.", 404, "NOT_FOUND")
    body = request.get_json(silent=True) or {}
    report_type = body.get("report_type", "Log Analysis Summary PDF")
    if report_type not in (
        "Log Analysis Summary PDF",
        "Complete Analysed Logs PDF",
        "Filtered Findings PDF",
        "Security Findings PDF",
    ):
        return error_response("Invalid log analysis PDF type.", 400, "INVALID_REPORT_TYPE")

    events = LogRepository.list_events(job_id, g.current_user_id, access_token=g.current_access_token)
    findings = LogRepository.list_findings(job_id, g.current_user_id, access_token=g.current_access_token)
    findings_by_event: Dict[str, List[Dict[str, Any]]] = {}
    for f in findings:
        eid = f.get("log_event_id")
        if eid:
            findings_by_event.setdefault(str(eid), []).append(f)

    # Canonicalize every event through classify_persisted_event so Analysed Logs,
    # Security Findings, and Incident Management always agree 100% on status & severity.
    enriched_events: List[Dict[str, Any]] = []
    for ev in events:
        ev_id_key = str(ev.get("id") or "")
        canonical = classify_persisted_event(ev, findings_by_event.get(ev_id_key, []))
        norm = dict(ev.get("normalised_event") or {})
        norm["detection_classification"] = canonical["classification"]
        norm["detection_source"] = canonical["detection_source"]
        norm["detection_reason"] = canonical["detection_reason"]
        norm["evaluation_status"] = canonical["evaluation_status"]
        norm["severity"] = canonical["severity"]
        copy_ev = dict(ev)
        copy_ev["normalised_event"] = norm
        enriched_events.append(copy_ev)
    events = enriched_events
    summary_meta = job.get("summary") or {}

    if report_type == "Log Analysis Summary PDF":
        sev_counts: Dict[str, int] = {}
        for f in findings:
            s = str(f.get("severity") or "informational").lower()
            sev_counts[s] = sev_counts.get(s, 0) + 1
        iocs = summary_meta.get("extracted_iocs") or {}
        sections = [
            {
                "heading": "Analysis Job Metadata",
                "body": (
                    f"Job ID: {job['id']} | File: {job['original_filename']} | "
                    f"Format: {job['detected_format']} | Status: {job['processing_status']} | "
                    f"Completed: {job.get('completed_at') or 'N/A'}"
                ),
            },
            {
                "heading": "Event & Detection Summary",
                "body": (
                    f"Total Events: {job.get('total_events', 0)} | "
                    f"Normal Baseline: {job.get('normal_count', 0)} | "
                    f"Anomalous: {job.get('anomaly_count', 0)} | "
                    f"Rule Findings: {job.get('rule_finding_count', 0)}"
                ),
            },
            {
                "heading": "Severity Breakdown & Model Information",
                "body": (
                    f"Model Family: {summary_meta.get('model_family') or 'Unavailable'} | "
                    f"ML Supported: {summary_meta.get('ml_supported', False)} | "
                    f"Severities: {sev_counts or 'None'}"
                ),
            },
            {
                "heading": "Extracted IOCs Summary",
                "body": (
                    f"IPs: {len(iocs.get('ips', []))} | Domains: {len(iocs.get('domains', []))} | "
                    f"URLs: {len(iocs.get('urls', []))} | Hashes: {len(iocs.get('hashes', []))}"
                ),
            },
            {
                "heading": "Observations & Limitations",
                "body": summary_meta.get("limitation") or summary_meta.get("disclaimer") or "Analysis completed with verified parsers.",
            },
        ]
    elif report_type == "Complete Analysed Logs PDF":
        event_lines = [
            (
                f"#{e.get('record_index')} | {e.get('event_timestamp') or 'N/A'} | "
                f"{e.get('event_source') or '-'} | {e.get('event_type') or '-'} | "
                f"EventID={e.get('event_id') or '-'} | Host={e.get('hostname') or '-'} | "
                f"User={e.get('username') or '-'} | Src={e.get('source_ip') or '-'} -> "
                f"Dst={e.get('destination_ip') or '-'} ({e.get('protocol') or '-'}) | "
                f"ML={e.get('ml_prediction') or '-'} (Score={e.get('anomaly_score')})"
            )
            for e in events
        ]
        sections = [
            {
                "heading": "Complete Analysed Logs Metadata",
                "body": (
                    f"File: {job['original_filename']} | Format: {job['detected_format']} | "
                    f"Total Records Included: {len(event_lines)}. "
                    "Note: Raw JSON payloads are omitted from PDF rows for readability."
                ),
            },
            {
                "heading": "Analysed Log Records",
                "body": event_lines or "No parsed log events recorded for this job.",
            },
        ]
    elif report_type == "Security Findings PDF":
        ev_by_id = {e["id"]: e for e in events if e.get("id")}
        cls_counts = summary_meta.get("classification_counts") or {}
        if not cls_counts or "suspicious" not in cls_counts:
            cls_counts = {"suspicious": 0, "normal": 0, "unprocessed": 0}
            for e in events:
                c = str((e.get("normalised_event") or {}).get("detection_classification") or "").lower()
                if c == "suspicious":
                    cls_counts["suspicious"] += 1
                elif c == "normal":
                    cls_counts["normal"] += 1
                else:
                    cls_counts["unprocessed"] += 1
        sev_counts: Dict[str, int] = {}
        src_counts: Dict[str, int] = {}
        for f in findings:
            s = str(f.get("severity") or "informational").lower()
            sev_counts[s] = sev_counts.get(s, 0) + 1
            src = str(f.get("finding_source") or "unknown")
            src_counts[src] = src_counts.get(src, 0) + 1
        iocs = summary_meta.get("extracted_iocs") or {}

        detail_lines = []
        for f in findings:
            ev = ev_by_id.get(f.get("log_event_id"), {})
            norm = ev.get("normalised_event") or {}
            detail_lines.append(
                f"Finding: {f.get('id')} | [{str(f.get('severity') or 'info').upper()}] "
                f"{norm.get('detection_classification') or 'Flagged'} ({f.get('finding_source')}) | "
                f"Title: {f.get('title')} | Time: {ev.get('event_timestamp') or 'N/A'} | "
                f"Src: {ev.get('source_ip') or '-'} -> Dst: {ev.get('destination_ip') or '-'} | "
                f"User: {ev.get('username') or '-'} | Host: {ev.get('hostname') or '-'} | "
                f"ML: {ev.get('ml_prediction') or 'Model Unavailable'} (Score={ev.get('anomaly_score')}) | "
                f"Reason: {norm.get('detection_reason') or f.get('description') or ''} | "
                f"Evidence: {json.dumps(f.get('evidence') or {}, default=str)} | "
                f"Raw: {json.dumps(ev.get('raw_event') or {}, default=str)[:400]}"
            )

        sections = [
            {
                "heading": "Executive Summary & Report Metadata",
                "body": (
                    f"Logset: {job['original_filename']} | Job ID: {job['id']} | "
                    f"Format: {job['detected_format']} | Status: {job['processing_status']} | "
                    f"Total Analysed: {job.get('total_events', 0)} | "
                    f"Suspicious: {cls_counts.get('suspicious', 0)} | "
                    f"Normal: {cls_counts.get('normal', 0)}"
                ),
            },
            {
                "heading": "Severity & Detection-Source Breakdown",
                "body": (
                    f"Total Findings Included: {len(findings)} | "
                    f"Severity Breakdown: {sev_counts or 'None'} | "
                    f"Detection Sources: {src_counts or 'None'}"
                ),
            },
            {
                "heading": "Associated Indicators of Compromise (IOCs)",
                "body": (
                    f"IPs: {iocs.get('ips', [])} | Domains: {iocs.get('domains', [])} | "
                    f"URLs: {iocs.get('urls', [])} | Hashes: {iocs.get('hashes', [])}"
                ),
            },
            {
                "heading": "Complete Security Findings & Supporting Evidence",
                "body": detail_lines or "No suspicious or review-worthy findings were recorded for this logset.",
            },
            {
                "heading": "Analyst Interpretation Limitations",
                "body": (
                    (summary_meta.get("limitation") or "")
                    + " "
                    + (summary_meta.get("disclaimer") or "Anomaly scores are not probabilities; Model Unavailable never indicates an event is normal.")
                ).strip(),
            },
        ]
    else:
        filters = body.get("filters") or {}
        filtered = _filter_findings_list(findings, filters)
        finding_lines = [
            (
                f"[{str(f.get('severity') or 'info').upper()}] ({f.get('finding_source')}) "
                f"{f.get('title')} — {f.get('description') or ''} | "
                f"Event ID: {f.get('log_event_id') or 'N/A'}"
            )
            for f in filtered
        ]
        sections = [
            {
                "heading": "Filtered Findings Scope",
                "body": (
                    f"File: {job['original_filename']} | Applied Filters: {filters or 'None'} | "
                    f"Matched Findings: {len(filtered)} of {len(findings)}"
                ),
            },
            {
                "heading": "Security Findings",
                "body": finding_lines or "No security findings matched the selected filters.",
            },
        ]

    report = ReportService.generate_and_register(
        user_id=g.current_user_id,
        report_name=f"{job['original_filename']} - {report_type}",
        report_category="log_analysis",
        source_module="log_analysis",
        sections=sections,
        source_references=[job_id],
        access_token=g.current_access_token,
    )
    return success_response(report, "Log analysis PDF generated and registered.", status_code=201)
