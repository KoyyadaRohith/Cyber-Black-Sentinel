"""Automation & Reports API routes (/api/v1/reports)."""

from flask import Blueprint, Response, g, request
from app.middleware.authentication import require_auth
from app.repositories.report_repository import ReportRepository
from app.repositories.storage_repository import StorageRepository
from app.services.report_service import ReportService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

reports_bp = Blueprint("reports", __name__)


@reports_bp.post("/reports")
@require_auth
def generate_report():
    body = request.get_json(silent=True) or {}
    report_name = (body.get("report_name") or "Security Report").strip()
    report_category = body.get("report_category", "overall")
    source_module = body.get("source_module", "automation_reports")
    sections = body.get("sections")
    try:
        if not sections and report_category in ("overall", "custom"):
            report = ReportService.generate_data_report(
                user_id=g.current_user_id,
                report_name=report_name,
                report_category=report_category,
                filters=body.get("filters"),
                access_token=g.current_access_token,
            )
        else:
            report = ReportService.generate_and_register(
                user_id=g.current_user_id,
                report_name=report_name,
                report_category=report_category,
                source_module=source_module,
                sections=sections or [{"heading": "Summary", "body": "Generated report."}],
                source_references=body.get("source_references"),
                access_token=g.current_access_token,
            )
        return success_response(report, "Report generated and registered.", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@reports_bp.post("/reports/preview")
@require_auth
def preview_custom_report():
    body = request.get_json(silent=True) or {}
    try:
        preview = ReportService.build_custom_report_data(
            user_id=g.current_user_id,
            payload=body,
            access_token=g.current_access_token,
        )
        preview.pop("sections", None)
        return success_response(preview, "Report preview computed.")
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@reports_bp.post("/reports/generate-custom")
@require_auth
def generate_custom_report():
    body = request.get_json(silent=True) or {}
    try:
        report = ReportService.generate_custom_report(
            user_id=g.current_user_id,
            payload=body,
            access_token=g.current_access_token,
        )
        return success_response(report, "Documentation report generated successfully.", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@reports_bp.get("/reports/history")
@require_auth
def get_reports_history():
    rows = ReportService.list_history(
        user_id=g.current_user_id,
        search=request.args.get("search"),
        activity_type=request.args.get("activity_type"),
        source_module=request.args.get("source_module"),
        status=request.args.get("status"),
        date_from=request.args.get("date_from"),
        date_to=request.args.get("date_to"),
        access_token=g.current_access_token,
    )
    return success_response(rows, "Documentation history retrieved.")


@reports_bp.get("/reports/overview")
@require_auth
def get_reports_overview():
    ov = ReportService.get_overview(g.current_user_id, access_token=g.current_access_token)
    return success_response(ov, "Reports overview retrieved.")


@reports_bp.get("/reports")
@require_auth
def list_reports():
    page, limit = parse_pagination(request)
    rows = ReportService.list_reports(
        user_id=g.current_user_id,
        category=request.args.get("category"),
        source_module=request.args.get("source_module"),
        generation_type=request.args.get("generation_type"),
        status=request.args.get("status"),
        search=request.args.get("search"),
        date_from=request.args.get("date_from"),
        date_to=request.args.get("date_to"),
        sort_order=request.args.get("sort_order", "desc"),
        access_token=g.current_access_token,
    )
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "Reports retrieved successfully.", pagination=meta)


@reports_bp.get("/reports/<report_id>")
@require_auth
def get_report(report_id: str):
    rep = ReportRepository.get_report(report_id, g.current_user_id, access_token=g.current_access_token)
    if not rep:
        return error_response("Report not found.", 404, "NOT_FOUND")
    return success_response(rep, "Report metadata retrieved.")


@reports_bp.get("/reports/<report_id>/sources")
@require_auth
def get_report_sources(report_id: str):
    rep = ReportRepository.get_report(report_id, g.current_user_id, access_token=g.current_access_token)
    if not rep:
        return error_response("Report not found.", 404, "NOT_FOUND")
    sources = ReportRepository.list_sources(report_id, g.current_user_id, access_token=g.current_access_token)
    return success_response(sources, "Report sources retrieved.")


@reports_bp.get("/reports/<report_id>/download")
@require_auth
def download_report(report_id: str):
    rep = ReportRepository.get_report(report_id, g.current_user_id, access_token=g.current_access_token)
    if not rep:
        return error_response("Report not found.", 404, "NOT_FOUND")
    content = StorageRepository.download_report(
        rep["storage_path"], g.current_user_id, access_token=g.current_access_token
    )
    if content is None:
        return error_response("Report file not found in storage.", 404, "FILE_NOT_FOUND")
    disposition = "inline" if request.args.get("inline") == "1" else "attachment"
    return Response(
        content,
        mimetype="application/pdf",
        headers={"Content-Disposition": f'{disposition}; filename="Cyber_Black_Sentinel_{rep["report_name"].replace(" ", "_")}_{rep["id"][:8]}.pdf"'},
    )


@reports_bp.delete("/reports/<report_id>")
@require_auth
def delete_report(report_id: str):
    outcome = ReportService.delete_report(
        report_id, g.current_user_id, access_token=g.current_access_token
    )
    if outcome["status"] == "not_found":
        return error_response("Report not found.", 404, "NOT_FOUND")
    if outcome["status"] == "referenced":
        return error_response(
            "Report is referenced as a source document by another consolidated report and cannot be deleted directly.",
            409,
            "REPORT_REFERENCED",
        )
    if outcome["status"] == "db_delete_failed":
        return error_response(
            outcome.get("error") or "Unable to delete report — DELETE RLS policy may be missing on security_reports.",
            403,
            "DELETE_FAILED",
        )
    return success_response(outcome, "Report deleted successfully.")


@reports_bp.post("/reports/upload")
@require_auth
def upload_report():
    if "file" not in request.files:
        return error_response("No PDF file provided under 'file'.", 400, "MISSING_FILE")
    file_obj = request.files["file"]
    category = request.form.get("report_category", "custom")
    try:
        rep = ReportService.upload_existing_pdf(
            user_id=g.current_user_id,
            filename=file_obj.filename or "uploaded.pdf",
            pdf_bytes=file_obj.read(),
            report_category=category,
            access_token=g.current_access_token,
        )
        msg = (
            "Duplicate PDF detected; existing registered report returned."
            if rep.get("duplicate_detected")
            else "PDF uploaded and registered in Report Library."
        )
        return success_response(rep, msg, status_code=200 if rep.get("duplicate_detected") else 201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@reports_bp.post("/reports/consolidate")
@require_auth
def consolidate_reports():
    uploaded = []
    for f in request.files.getlist("files"):
        if f and f.filename:
            uploaded.append({"filename": f.filename, "bytes": f.read()})
    from_records = True
    source_report_ids = []
    report_name = "Consolidated Security Summary"
    if request.is_json:
        body = request.get_json(silent=True) or {}
        from_records = bool(body.get("from_stored_records", True))
        source_report_ids = body.get("source_report_ids") or []
        report_name = (body.get("report_name") or report_name).strip()
    else:
        from_records = request.form.get("from_stored_records", "true").lower() != "false"
        raw_ids = request.form.get("source_report_ids", "")
        if raw_ids:
            source_report_ids = [s.strip() for s in raw_ids.split(",") if s.strip()]
        if request.form.get("report_name"):
            report_name = request.form.get("report_name").strip()
    res = ReportService.consolidate_reports(
        user_id=g.current_user_id,
        uploaded_files=uploaded,
        from_stored_records=from_records,
        source_report_ids=source_report_ids,
        report_name=report_name,
        access_token=g.current_access_token,
    )
    return success_response(res, "Consolidated summary report generated.", status_code=201)
