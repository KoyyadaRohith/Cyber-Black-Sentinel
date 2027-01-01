"""Incident Management CRUD API routes (/api/v1/incidents)."""

from flask import Blueprint, g, request
from app.middleware.authentication import require_auth
from app.services.incident_service import IncidentService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

incidents_bp = Blueprint("incidents", __name__)


@incidents_bp.post("/incidents")
@require_auth
def create_incident():
    body = request.get_json(silent=True) or {}
    try:
        inc = IncidentService.create_incident(
            g.current_user_id, body, access_token=g.current_access_token
        )
        return success_response(inc, "Incident created successfully.", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@incidents_bp.get("/incidents/overview")
@require_auth
def get_incidents_overview():
    overview = IncidentService.get_overview(
        g.current_user_id, access_token=g.current_access_token
    )
    return success_response(overview, "Incident overview retrieved.")


@incidents_bp.get("/incidents")
@require_auth
def list_incidents():
    page, limit = parse_pagination(request)
    rows = IncidentService.list_incidents(
        user_id=g.current_user_id,
        status=request.args.get("status"),
        severity=request.args.get("severity"),
        source_module=request.args.get("source_module"),
        search=request.args.get("search"),
        date_from=request.args.get("date_from"),
        date_to=request.args.get("date_to"),
        sort_by=request.args.get("sort_by", "created_at"),
        sort_order=request.args.get("sort_order", "desc"),
        access_token=g.current_access_token,
    )
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "Incidents retrieved successfully.", pagination=meta)


@incidents_bp.get("/incidents/<incident_id>")
@require_auth
def get_incident(incident_id: str):
    inc = IncidentService.get_incident(
        incident_id, g.current_user_id, access_token=g.current_access_token
    )
    if not inc:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response(inc, "Incident retrieved successfully.")


@incidents_bp.patch("/incidents/<incident_id>")
@require_auth
def update_incident(incident_id: str):
    body = request.get_json(silent=True) or {}
    try:
        updated = IncidentService.update_incident(
            incident_id, g.current_user_id, body, access_token=g.current_access_token
        )
        if not updated:
            return error_response("Incident not found.", 404, "NOT_FOUND")
        return success_response(updated, "Incident updated successfully.")
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@incidents_bp.delete("/incidents/<incident_id>")
@require_auth
def delete_incident(incident_id: str):
    deleted = IncidentService.delete_incident(
        incident_id, g.current_user_id, access_token=g.current_access_token
    )
    if not deleted:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response({"deleted": True}, "Incident deleted without removing original source evidence.")


@incidents_bp.post("/incidents/<incident_id>/evidence")
@require_auth
def add_incident_evidence(incident_id: str):
    body = request.get_json(silent=True) or {}
    try:
        ev = IncidentService.add_evidence_item(
            incident_id, g.current_user_id, body, access_token=g.current_access_token
        )
        if not ev:
            return error_response("Incident not found.", 404, "NOT_FOUND")
        return success_response(ev, "Evidence associated with incident.", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@incidents_bp.delete("/incidents/<incident_id>/evidence/<evidence_id>")
@require_auth
def remove_incident_evidence(incident_id: str, evidence_id: str):
    removed = IncidentService.remove_evidence_item(
        incident_id, evidence_id, g.current_user_id, access_token=g.current_access_token
    )
    if not removed:
        return error_response("Incident or evidence record not found.", 404, "NOT_FOUND")
    return success_response(
        {"removed": True},
        "Evidence association removed without deleting original source records.",
    )


@incidents_bp.get("/incidents/<incident_id>/investigation")
@require_auth
def get_incident_investigation(incident_id: str):
    data = IncidentService.get_investigation(
        incident_id, g.current_user_id, access_token=g.current_access_token
    )
    if not data:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response(data, "Incident investigation retrieved successfully.")


@incidents_bp.post("/incidents/<incident_id>/notes")
@require_auth
def add_incident_note(incident_id: str):
    body = request.get_json(silent=True) or {}
    content = body.get("content") or body.get("note") or ""
    analyst_name = body.get("analyst_name") or getattr(g, "current_user_email", None) or "SOC Analyst"
    analyst_email = body.get("analyst_email") or getattr(g, "current_user_email", "") or ""
    try:
        note = IncidentService.add_investigation_note(
            incident_id,
            g.current_user_id,
            content=content,
            analyst_name=analyst_name,
            analyst_email=analyst_email,
            access_token=g.current_access_token,
        )
        if not note:
            return error_response("Incident not found.", 404, "NOT_FOUND")
        return success_response(note, "Investigation note saved.", status_code=201)
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")


@incidents_bp.post("/incidents/<incident_id>/notes/pdf")
@require_auth
def export_incident_notes_pdf(incident_id: str):
    report = IncidentService.generate_notes_pdf(
        incident_id, g.current_user_id, access_token=g.current_access_token
    )
    if not report:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response(report, "Investigation notes PDF generated.", status_code=201)


@incidents_bp.post("/incidents/<incident_id>/activity")
@require_auth
def add_incident_activity(incident_id: str):
    body = request.get_json(silent=True) or {}
    title = (body.get("title") or "").strip()
    detail = (body.get("detail") or "").strip()
    activity_type = (body.get("activity_type") or "ti_lookup").strip()
    if not title:
        return error_response("Activity title is required.", 400, "VALIDATION_ERROR")
    ok = IncidentService.record_custom_activity(
        incident_id,
        g.current_user_id,
        activity_type=activity_type,
        title=title,
        detail=detail,
        access_token=g.current_access_token,
    )
    if not ok:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response({"recorded": True}, "Activity recorded.", status_code=201)


@incidents_bp.post("/incidents/<incident_id>/pdf")
@require_auth
def export_incident_pdf(incident_id: str):
    report = IncidentService.generate_incident_pdf(
        incident_id, g.current_user_id, access_token=g.current_access_token
    )
    if not report:
        return error_response("Incident not found.", 404, "NOT_FOUND")
    return success_response(report, "Complete incident report PDF generated.", status_code=201)
