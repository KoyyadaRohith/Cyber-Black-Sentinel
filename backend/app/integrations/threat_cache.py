"""Thread-safe in-memory TTL cache for threat-intelligence lookup responses."""

import threading
import time
from typing import Any, Dict, Optional, Tuple

_CACHE_LOCK = threading.Lock()
_CACHE: Dict[Tuple[str, str, str], Tuple[float, Dict[str, Any]]] = {}
_DEFAULT_TTL_SECONDS = 300  # 5 minutes
_MAX_ENTRIES = 500


def get_cached(provider: str, indicator_type: str, value: str) -> Optional[Dict[str, Any]]:
    key = (provider.lower(), indicator_type.lower(), value.strip().lower())
    now = time.monotonic()
    with _CACHE_LOCK:
        entry = _CACHE.get(key)
        if not entry:
            return None
        expires_at, data = entry
        if now >= expires_at:
            del _CACHE[key]
            return None
        return dict(data)


def set_cached(
    provider: str,
    indicator_type: str,
    value: str,
    data: Dict[str, Any],
    ttl_seconds: int = _DEFAULT_TTL_SECONDS,
) -> None:
    if not data:
        return
    key = (provider.lower(), indicator_type.lower(), value.strip().lower())
    expires_at = time.monotonic() + ttl_seconds
    with _CACHE_LOCK:
        if len(_CACHE) >= _MAX_ENTRIES:
            oldest_key = min(_CACHE, key=lambda k: _CACHE[k][0])
            del _CACHE[oldest_key]
        _CACHE[key] = (expires_at, dict(data))


def clear_cache() -> None:
    with _CACHE_LOCK:
        _CACHE.clear()
