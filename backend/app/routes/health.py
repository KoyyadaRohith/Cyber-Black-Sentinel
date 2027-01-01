from flask import Blueprint, current_app, jsonify

from app.integrations.supabase.client import get_supabase_config
from app.integrations.supabase.database import check_database_connectivity
from app.integrations.supabase.storage import check_storage_availability

health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health_check():
    """Return basic backend health verification payload."""
    return (
        jsonify(
            {
                "status": "success",
                "message": "Cyber Black Sentinel backend is running",
                "version": current_app.config.get("APP_VERSION", "1.0.0"),
            }
        ),
        200,
    )


@health_bp.get("/health/supabase")
def supabase_health_check():
    """Return safe, non-secret Supabase configuration and connectivity status."""
    cfg = get_supabase_config()
    if not cfg.is_configured:
        return (
            jsonify(
                {
                    "status": "degraded",
                    "services": {
                        "supabase_configuration": "not_configured",
                        "database": "not_configured",
                        "authentication": "not_configured",
                        "storage": "not_configured",
                    },
                    "missing": cfg.missing,
                }
            ),
            200,
        )

    db_status = check_database_connectivity()
    storage_info = check_storage_availability()
    auth_status = (
        "configured"
        if (cfg.jwks_url.startswith("https://") or cfg.jwt_secret or cfg.is_configured)
        else "not_configured"
    )

    return (
        jsonify(
            {
                "status": "success" if db_status == "connected" else "degraded",
                "services": {
                    "supabase_configuration": "configured",
                    "database": db_status,
                    "authentication": auth_status,
                    "storage": storage_info["status"],
                },
            }
        ),
        200,
    )
