"""Dashboard API routes (/api/v1/dashboard)."""

import httpx
from flask import Blueprint, current_app, g
from app.middleware.authentication import require_auth
from app.services.dashboard_service import DashboardService
from app.utils.responses import error_response, success_response

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.get("/dashboard/summary")
@require_auth
def get_dashboard_summary():
    try:
        summary = DashboardService.get_summary(
            g.current_user_id, access_token=g.current_access_token
        )
        return success_response(summary, "Dashboard summary retrieved successfully.")
    except httpx.TimeoutException:
        current_app.logger.warning("Dashboard summary timed out while querying Supabase.")
        return error_response(
            "Dashboard request timed out while querying the database. Please retry.",
            504,
            "DATABASE_TIMEOUT",
        )
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code if exc.response is not None else 502
        current_app.logger.warning("Dashboard summary Supabase HTTP error: %s", status)
        if status in (401, 403):
            return error_response(
                "Database access denied. Your session may have expired — please sign in again.",
                status,
                "DATABASE_AUTH_ERROR",
            )
        return error_response(
            f"Unable to load dashboard metrics from database (HTTP {status}).",
            502,
            "DATABASE_ERROR",
        )
    except Exception as exc:
        current_app.logger.exception("Dashboard summary failed: %s", exc)
        return error_response(
            "Unable to load dashboard metrics from the backend API.",
            500,
            "DASHBOARD_ERROR",
        )
