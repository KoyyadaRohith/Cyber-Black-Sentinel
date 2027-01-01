"""Singleton Supabase client and configuration validation."""

from dataclasses import dataclass
from typing import List, Optional
from flask import current_app
from supabase import Client, ClientOptions, create_client


@dataclass
class SupabaseConfigStatus:
    url: str
    public_key: str
    jwks_url: str
    jwt_secret: str
    is_configured: bool
    missing: List[str]


def get_supabase_config() -> SupabaseConfigStatus:
    """Inspect Flask config for Supabase connection settings without exposing secrets."""
    url = (current_app.config.get("SUPABASE_URL") or "").strip().rstrip("/")
    public_key = (
        current_app.config.get("SUPABASE_PUBLISHABLE_KEY")
        or current_app.config.get("SUPABASE_ANON_KEY")
        or ""
    ).strip()
    jwks_url = (current_app.config.get("SUPABASE_JWKS_URL") or "").strip()
    jwt_secret = (current_app.config.get("SUPABASE_JWT_SECRET") or "").strip()

    missing = []
    if not url:
        missing.append("SUPABASE_URL")
    if not public_key:
        missing.append("SUPABASE_PUBLISHABLE_KEY")

    return SupabaseConfigStatus(
        url=url,
        public_key=public_key,
        jwks_url=jwks_url,
        jwt_secret=jwt_secret,
        is_configured=len(missing) == 0,
        missing=missing,
    )


def get_supabase_client() -> Optional[Client]:
    """Return a reusable per-app Supabase Client, or None if unconfigured."""
    existing = current_app.extensions.get("supabase_client")
    if existing is not None:
        return existing

    cfg = get_supabase_config()
    if not cfg.is_configured:
        return None

    options = ClientOptions(postgrest_client_timeout=10, storage_client_timeout=15)
    client = create_client(cfg.url, cfg.public_key, options=options)
    current_app.extensions["supabase_client"] = client
    return client
