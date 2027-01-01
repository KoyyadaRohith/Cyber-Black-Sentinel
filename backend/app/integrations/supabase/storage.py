"""Supabase Storage connectivity & read-only bucket inspection helper."""

from typing import Dict
from app.integrations.supabase.client import get_supabase_client, get_supabase_config


def check_storage_availability() -> Dict[str, object]:
    """Safely check Supabase Storage availability without modifying buckets or files."""
    cfg = get_supabase_config()
    if not cfg.is_configured:
        return {"status": "not_configured", "buckets": []}
    client = get_supabase_client()
    if client is None:
        return {"status": "not_configured", "buckets": []}
    try:
        buckets = client.storage.list_buckets()
        names = [getattr(b, "name", str(b)) for b in (buckets or [])]
        return {"status": "available", "buckets": names}
    except Exception:
        return {"status": "restricted_or_unavailable", "buckets": []}
