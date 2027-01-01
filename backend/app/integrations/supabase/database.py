"""User-scoped Supabase database access preserving Row Level Security (RLS)."""

from typing import Any, Dict, List, Optional
import httpx
from app.integrations.supabase.client import get_supabase_client, get_supabase_config


def check_database_connectivity() -> str:
    """Perform a non-destructive read-only connectivity check against Supabase PostgREST."""
    cfg = get_supabase_config()
    if not cfg.is_configured:
        return "not_configured"
    client = get_supabase_client()
    if client is None:
        return "not_configured"
    try:
        # Query OpenAPI root schema via PostgREST without assuming specific custom tables exist
        resp = client.postgrest.session.get(f"{cfg.url}/rest/v1/", timeout=8.0)
        if resp.status_code in (200, 401):
            return "connected"
        return f"error_http_{resp.status_code}"
    except Exception:
        return "unreachable"


def user_scoped_select(
    table: str,
    access_token: str,
    filters: Optional[Dict[str, Any]] = None,
    limit: int = 50,
) -> List[Dict[str, Any]]:
    """Execute a stateless per-request read-only query forwarding the user's Bearer JWT."""
    if not access_token:
        raise ValueError("User access token is required for RLS-enforced queries.")
    cfg = get_supabase_config()
    if not cfg.is_configured:
        raise RuntimeError("Supabase client is not configured.")

    params: Dict[str, str] = {"select": "*", "limit": str(limit)}
    for col, val in (filters or {}).items():
        params[col] = f"eq.{val}"

    resp = httpx.get(
        f"{cfg.url}/rest/v1/{table}",
        headers={
            "apikey": cfg.public_key,
            "Authorization": f"Bearer {access_token}",
        },
        params=params,
        timeout=10.0,
    )
    resp.raise_for_status()
    return resp.json()
