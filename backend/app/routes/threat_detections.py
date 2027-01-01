"""New Threat Detection API routes (/api/v1/threat-detections)."""

from flask import Blueprint, g, request
from app.middleware.authentication import require_auth
from app.services.threat_detection_service import ThreatDetectionService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

threat_detections_bp = Blueprint("threat_detections", __name__)


@threat_detections_bp.get("/threat-detections/overview")
@require_auth
def get_detection_overview():
    ov = ThreatDetectionService.get_overview(
        g.current_user_id, access_token=g.current_access_token
    )
    return success_response(ov, "Threat Detection overview retrieved.")


@threat_detections_bp.get("/threat-detections")
@require_auth
def list_detections():
    page, limit = parse_pagination(request)
    rows = ThreatDetectionService.list_detections(
        g.current_user_id,
        filters=request.args.to_dict(),
        access_token=g.current_access_token,
    )
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "Detection queue retrieved.", pagination=meta)


@threat_detections_bp.get("/threat-detections/logsets")
@require_auth
def list_detection_logsets():
    groups = ThreatDetectionService.list_logset_groups(
        g.current_user_id, access_token=g.current_access_token
    )
    return success_response(groups, "Threat Detection logset groups retrieved.")


@threat_detections_bp.get("/threat-detections/cases/<case_id>")
@require_auth
def get_detection_case_detail(case_id: str):
    detail = ThreatDetectionService.get_case_detail(
        case_id,
        g.current_user_id,
        access_token=g.current_access_token,
    )
    if not detail:
        return error_response("Detection case not found.", 404, "NOT_FOUND")
    return success_response(detail, "Detection case details retrieved.")


@threat_detections_bp.get("/threat-detections/<detection_id>")
@require_auth
def get_detection_detail(detection_id: str):
    detail = ThreatDetectionService.get_detection_detail(
        detection_id,
        g.current_user_id,
        access_token=g.current_access_token,
    )
    if not detail:
        return error_response("Detection record not found.", 404, "NOT_FOUND")
    return success_response(detail, "Detection details retrieved.")
