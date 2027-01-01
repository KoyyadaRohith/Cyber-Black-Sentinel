"""Integrated LogX Threat Detection API routes (/api/v1/threat-detection/*)."""

from flask import Blueprint, g, request
from app.middleware.authentication import require_auth
from app.services.logx_threat_detection.service import LogXThreatDetectionService
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

logx_threat_detection_bp = Blueprint("logx_threat_detection", __name__)


@logx_threat_detection_bp.get("/threat-detection/summary")
@require_auth
def get_logx_detection_summary():
    summary = LogXThreatDetectionService.get_summary(
        g.current_user_id, access_token=g.current_access_token
    )
    return success_response(summary, "LogX Threat Detection summary retrieved.")


@logx_threat_detection_bp.get("/threat-detection/analysis")
@require_auth
def get_logx_model_analysis():
    try:
        info = LogXThreatDetectionService.get_model_analysis()
        return success_response(info, "LogX model analysis and metadata retrieved.")
    except (FileNotFoundError, ValueError) as exc:
        return error_response(str(exc), 500, "MODEL_ANALYSIS_ERROR")


@logx_threat_detection_bp.get("/threat-detection/results")
@require_auth
def list_logx_detection_results():
    page, limit = parse_pagination(request)
    rows = LogXThreatDetectionService.list_results(
        g.current_user_id,
        filters=request.args.to_dict(),
        access_token=g.current_access_token,
    )
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "LogX detection results retrieved.", pagination=meta)


@logx_threat_detection_bp.get("/threat-detection/results/<detection_id>")
@require_auth
def get_logx_detection_detail(detection_id: str):
    detail = LogXThreatDetectionService.get_result_detail(
        detection_id,
        g.current_user_id,
        access_token=g.current_access_token,
    )
    if not detail:
        return error_response("Detection result not found.", 404, "NOT_FOUND")
    return success_response(detail, "LogX detection detail retrieved.")


@logx_threat_detection_bp.post("/threat-detection/run")
@require_auth
def run_logx_detection():
    body = request.get_json(silent=True) or {}
    window_seconds = body.get("window_seconds", 300)
    try:
        window_seconds = int(window_seconds)
        if window_seconds <= 0:
            raise ValueError("window_seconds must be positive")
    except (TypeError, ValueError):
        return error_response("window_seconds must be a positive integer.", 400, "VALIDATION_ERROR")

    if body.get("analysis_job_id"):
        result = LogXThreatDetectionService.run_on_analysis_job(
            str(body["analysis_job_id"]),
            g.current_user_id,
            access_token=g.current_access_token,
            window_seconds=window_seconds,
        )
        if result is None:
            return error_response("Analysis job not found.", 404, "NOT_FOUND")
        return success_response(result, "LogX Threat Detection executed on analysis job.")

    records = body.get("records")
    if isinstance(records, list):
        try:
            result = LogXThreatDetectionService.run_on_records(
                records,
                source_label=body.get("source_label"),
                window_seconds=window_seconds,
                include_low_alerts=bool(body.get("include_low_alerts", False)),
            )
            return success_response(result, "LogX Threat Detection executed.")
        except ValueError as exc:
            return error_response(str(exc), 400, "VALIDATION_ERROR")

    return error_response(
        "Provide either 'analysis_job_id' or a non-empty 'records' array.",
        400,
        "VALIDATION_ERROR",
    )
