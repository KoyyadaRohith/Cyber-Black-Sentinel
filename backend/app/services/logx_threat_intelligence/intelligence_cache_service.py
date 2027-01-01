"""Per-user 24-hour Threat Intelligence cache and threading.Event in-flight deduplication."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import os
import threading
from typing import Any


class IntelligenceCacheService:
    """User-scoped (user_id, ip_address) cache with 24h TTL and concurrent request dedupe."""

    def __init__(self, ttl_hours: float | None = None) -> None:
        default_ttl = float(os.getenv("THREAT_INTEL_CACHE_TTL_HOURS", "24"))
        self.ttl_hours = default_ttl if ttl_hours is None else float(ttl_hours)
        self._store_lock = threading.Lock()
        self._store: dict[tuple[str, str], dict[str, Any]] = {}
        self._inflight_lock = threading.Lock()
        self._inflight_events: dict[tuple[str, str], threading.Event] = {}

    def get_valid_cached(self, user_id: str, ip_address: str) -> dict[str, Any] | None:
        key = (user_id, ip_address)
        now_utc = datetime.now(timezone.utc)
        with self._store_lock:
            row = self._store.get(key)
            if not row or row.get("lookup_status") not in ("COMPLETED", "PARTIAL"):
                return None
            expires_raw = row.get("expires_at")
            if not expires_raw:
                return None
            try:
                expires_dt = datetime.fromisoformat(str(expires_raw).replace("Z", "+00:00"))
                if expires_dt.tzinfo is None:
                    expires_dt = expires_dt.replace(tzinfo=timezone.utc)
                if expires_dt > now_utc:
                    return dict(row)
            except ValueError:
                return None
            self._store.pop(key, None)
        return None

    def put_cached(self, user_id: str, ip_address: str, record: dict[str, Any]) -> dict[str, Any]:
        if record.get("lookup_status") not in ("COMPLETED", "PARTIAL"):
            return record
        now_utc = datetime.now(timezone.utc)
        expires_at = (now_utc + timedelta(hours=self.ttl_hours)).isoformat()
        stored = {**record, "expires_at": expires_at}
        with self._store_lock:
            self._store[(user_id, ip_address)] = stored
        return stored

    def acquire_inflight_slot(self, user_id: str, ip_address: str) -> tuple[bool, threading.Event]:
        key = (user_id, ip_address)
        with self._inflight_lock:
            existing = self._inflight_events.get(key)
            if existing is not None:
                return False, existing
            evt = threading.Event()
            self._inflight_events[key] = evt
            return True, evt

    def release_inflight_slot(self, user_id: str, ip_address: str, evt: threading.Event) -> None:
        key = (user_id, ip_address)
        with self._inflight_lock:
            if self._inflight_events.get(key) is evt:
                self._inflight_events.pop(key, None)
        evt.set()
