"""Threat Detection API routes (/api/v1/threat-investigations)."""

from flask import Blueprint, g, request
from app.middleware.authentication import require_auth
from app.services.threat_investigation_service import ThreatInvestigationService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response
from app.utils.validators import sanitize_filename, validate_file_extension

threat_detection_bp = Blueprint("threat_detection", __name__)


@threat_detection_bp.post("/threat-investigations")
@require_auth
def create_investigation():
    body = request.get_json(silent=True) or {}
    indicators = body.get("indicators", [])
    title = (body.get("title") or "Threat Investigation").strip() or "Threat Investigation"
    source_module = body.get("source_module") or "manual"
    source_analysis_job_id = body.get("source_analysis_job_id")
    provider_results = body.get("provider_results")
    try:
        result = ThreatInvestigationService.create_investigation(
            user_id=g.current_user_id,
            indicators=indicators,
            source_module=source_module,
            title=title,
            source_analysis_job_id=source_analysis_job_id,
            provider_results=provider_results,
            access_token=g.current_access_token,
        )
        return success_response(result, "Threat investigation created (live lookups deferred to Phase 6).", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@threat_detection_bp.get("/threat-investigations")
@require_auth
def list_investigations():
    page, limit = parse_pagination(request)
    filters = {
        "search": request.args.get("search", ""),
        "indicator_type": request.args.get("indicator_type", ""),
        "status": request.args.get("status", ""),
        "date_from": request.args.get("date_from", ""),
        "date_to": request.args.get("date_to", ""),
    }
    rows = ThreatInvestigationService.list_investigations_enriched(
        g.current_user_id, filters=filters, access_token=g.current_access_token
    )
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "Threat investigations retrieved.", pagination=meta)


@threat_detection_bp.get("/threat-investigations/<investigation_id>")
@require_auth
def get_investigation(investigation_id: str):
    res = ThreatInvestigationService.get_separate_results(
        investigation_id, g.current_user_id, access_token=g.current_access_token
    )
    if not res:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(res, "Threat investigation retrieved.")


@threat_detection_bp.get("/threat-investigations/<investigation_id>/results")
@require_auth
def get_investigation_results(investigation_id: str):
    res = ThreatInvestigationService.get_separate_results(
        investigation_id, g.current_user_id, access_token=g.current_access_token
    )
    if not res:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(res, "Separate tool results retrieved.")


@threat_detection_bp.get("/threat-investigations/<investigation_id>/summary")
@require_auth
def get_investigation_summary(investigation_id: str):
    res = ThreatInvestigationService.get_consolidated_summary(
        investigation_id, g.current_user_id, access_token=g.current_access_token
    )
    if not res:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(res, "Consolidated investigation summary retrieved.")


@threat_detection_bp.post("/threat-investigations/<investigation_id>/tools/<tool_name>")
@require_auth
def run_investigation_tool(investigation_id: str, tool_name: str):
    try:
        res = ThreatInvestigationService.run_tool(
            investigation_id, tool_name, g.current_user_id, access_token=g.current_access_token
        )
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")
    if not res:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(res, f"{tool_name} lookup evaluated.")


@threat_detection_bp.post("/threat-investigations/<investigation_id>/run-overall")
@require_auth
def run_investigation_overall(investigation_id: str):
    res = ThreatInvestigationService.run_overall(
        investigation_id, g.current_user_id, access_token=g.current_access_token
    )
    if not res:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(res, "Overall investigation results evaluated.")


@threat_detection_bp.post("/threat-investigations/import-pdf")
@require_auth
def import_pdf_indicators():
    if "file" not in request.files:
        return error_response("No PDF file uploaded in 'file' field.", 400, "MISSING_FILE")
    file_obj = request.files["file"]
    safe_name = sanitize_filename(file_obj.filename or "")
    ok, err = validate_file_extension(safe_name, {".pdf"})
    if not ok:
        return error_response(err, 400, "UNSUPPORTED_FILE")
    pdf_bytes = file_obj.read()
    if not pdf_bytes:
        return error_response("Uploaded PDF file is empty.", 400, "EMPTY_FILE")
    if len(pdf_bytes) > 25 * 1024 * 1024:
        return error_response("PDF file exceeds 25 MB limit.", 400, "FILE_TOO_LARGE")

    result = ThreatInvestigationService.import_pdf_indicators(pdf_bytes, safe_name)
    return success_response(result, "PDF indicator extraction completed.")


@threat_detection_bp.post("/threat-investigations/<investigation_id>/pdf")
@require_auth
def export_investigation_pdf(investigation_id: str):
    body = request.get_json(silent=True) or {}
    report_type = body.get("report_type", "Overall Investigation PDF")
    try:
        report = ThreatInvestigationService.generate_investigation_pdf(
            investigation_id, g.current_user_id, report_type, access_token=g.current_access_token
        )
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")
    if not report:
        return error_response("Threat investigation not found.", 404, "NOT_FOUND")
    return success_response(report, "Threat Detection PDF generated.", status_code=201)
