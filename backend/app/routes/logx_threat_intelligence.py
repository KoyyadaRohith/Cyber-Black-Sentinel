"""Integrated LogX Threat Intelligence API routes (/api/v1/threat-intelligence/*)."""

from flask import Blueprint, g, request
from app.middleware.authentication import require_auth
from app.services.logx_threat_intelligence.service import (
    RateLimitExceededError,
    get_ti_service,
)
from app.utils.pagination import paginate_list, parse_pagination
from app.utils.responses import error_response, success_response

logx_threat_intelligence_bp = Blueprint("logx_threat_intelligence", __name__)


@logx_threat_intelligence_bp.get("/threat-intelligence/summary")
@require_auth
def get_ti_summary():
    svc = get_ti_service()
    summary = svc.get_summary(g.current_user_id, access_token=g.current_access_token)
    return success_response(summary, "Threat Intelligence summary retrieved.")


@logx_threat_intelligence_bp.get("/threat-intelligence/history")
@require_auth
def list_ti_history():
    page, limit = parse_pagination(request)
    svc = get_ti_service()
    rows = svc.list_history(g.current_user_id, access_token=g.current_access_token)
    items, meta = paginate_list(rows, page, limit)
    return success_response(items, "Threat Intelligence history retrieved.", pagination=meta)


@logx_threat_intelligence_bp.post("/threat-intelligence/lookup")
@require_auth
def lookup_single_ip():
    body = request.get_json(silent=True) or {}
    ip = str(body.get("ip_address") or body.get("ip") or "").strip()
    if not ip:
        return error_response("Field 'ip_address' is required.", 400, "VALIDATION_ERROR")

    svc = get_ti_service()
    try:
        result = svc.lookup_ip(
            ip,
            g.current_user_id,
            force_refresh=bool(body.get("force_refresh", False)),
            access_token=g.current_access_token,
        )
        status_code = 400 if result.get("lookup_status") == "INVALID_IP" else 200
        return success_response(result, "IP intelligence lookup completed.", status_code=status_code)
    except RateLimitExceededError as exc:
        return error_response(str(exc), 429, "RATE_LIMITED")


@logx_threat_intelligence_bp.post("/threat-intelligence/bulk-lookup")
@require_auth
def bulk_lookup_ips():
    body = request.get_json(silent=True) or {}
    ips = body.get("ip_addresses") or body.get("ips")
    if not isinstance(ips, list):
        return error_response("Field 'ip_addresses' must be a list.", 400, "VALIDATION_ERROR")

    svc = get_ti_service()
    try:
        results = svc.bulk_lookup(
            ips,
            g.current_user_id,
            force_refresh=bool(body.get("force_refresh", False)),
            access_token=g.current_access_token,
        )
        return success_response(results, "Bulk IP intelligence lookup completed.")
    except ValueError as exc:
        return error_response(str(exc), 400, "VALIDATION_ERROR")
    except RateLimitExceededError as exc:
        return error_response(str(exc), 429, "RATE_LIMITED")
