"""Supabase PostgREST / Storage client and safe InMemoryStore for offline testing."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid
import httpx
from flask import current_app


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class InMemoryStore:
    """Thread-local / app-scoped in-memory store for isolated unit & API testing."""

    def __init__(self) -> None:
        self.tables: Dict[str, List[Dict[str, Any]]] = {
            "profiles": [],
            "user_preferences": [],
            "analysis_jobs": [],
            "log_events": [],
            "detection_findings": [],
            "sigma_rules": [],
            "rule_matches": [],
            "threat_investigations": [],
            "threat_indicators": [],
            "threat_intel_lookups": [],
            "incidents": [],
            "incident_evidence": [],
            "security_reports": [],
            "security_report_sources": [],
        }
        self._incident_seq = 0
        self.storage: Dict[str, Dict[str, bytes]] = {
            "security-logs": {},
            "security-reports": {},
            "avatars": {},
        }

    def insert(self, table: str, row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        record = dict(row)
        if table != "profiles":
            record.setdefault("id", str(uuid.uuid4()))
        if table == "incidents" and not record.get("incident_number"):
            self._incident_seq += 1
            record["incident_number"] = f"CBS-{self._incident_seq:06d}"
        record.setdefault("created_at", utc_now_iso())
        self.tables.setdefault(table, []).append(record)
        return dict(record)

    def insert_many(self, table: str, rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return [self.insert(table, r, access_token=access_token) for r in rows]

    def select(
        self,
        table: str,
        filters: Optional[Dict[str, Any]] = None,
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        rows = self.tables.get(table, [])
        if not filters:
            return [dict(r) for r in rows]
        matched = []
        for r in rows:
            if all(r.get(k) == v for k, v in filters.items()):
                matched.append(dict(r))
        return matched

    def update(
        self,
        table: str,
        filters: Dict[str, Any],
        updates: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        updated = []
        for r in self.tables.get(table, []):
            if all(r.get(k) == v for k, v in filters.items()):
                r.update(updates)
                updated.append(dict(r))
        return updated

    def delete(
        self,
        table: str,
        filters: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> int:
        rows = self.tables.get(table, [])
        kept = []
        removed = 0
        for r in rows:
            if all(r.get(k) == v for k, v in filters.items()):
                removed += 1
            else:
                kept.append(r)
        self.tables[table] = kept
        return removed

    def upload_bytes(self, bucket: str, path: str, content: bytes, content_type: str = "application/octet-stream", access_token: Optional[str] = None) -> str:
        self.storage.setdefault(bucket, {})[path] = content
        return path

    def download_bytes(self, bucket: str, path: str, access_token: Optional[str] = None) -> Optional[bytes]:
        return self.storage.get(bucket, {}).get(path)

    def delete_object(self, bucket: str, path: str, access_token: Optional[str] = None) -> bool:
        bucket_map = self.storage.get(bucket, {})
        if path in bucket_map:
            del bucket_map[path]
            return True
        return False

    def create_signed_upload_url(
        self,
        bucket: str,
        path: str,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        return {
            "bucket": bucket,
            "path": path,
            "token": f"inmem-{uuid.uuid4().hex}",
            "signed_url": f"memory://storage/{bucket}/{path}",
        }


class SupabaseRestClient:
    """User-scoped PostgREST & Storage REST client preserving Supabase RLS."""

    def __init__(self, url: str, anon_key: str) -> None:
        self.url = url.rstrip("/")
        self.anon_key = anon_key
        # Persistent pooled HTTP client reuses TLS connections across sequential Supabase REST calls
        self._client = httpx.Client(
            timeout=httpx.Timeout(15.0, connect=8.0),
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )

    def _headers(self, access_token: Optional[str] = None, prefer: str = "return=representation") -> Dict[str, str]:
        if not access_token:
            raise ValueError("User access token is required for RLS-enforced Supabase requests.")
        return {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
            "Prefer": prefer,
        }

    def insert(self, table: str, row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        resp = httpx.post(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(access_token),
            json=row,
            timeout=15.0,
        )
        resp.raise_for_status()
        data = resp.json()
        return data[0] if isinstance(data, list) and data else data

    def insert_many(self, table: str, rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        if not rows:
            return []
        resp = httpx.post(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(access_token),
            json=rows,
            timeout=30.0,
        )
        resp.raise_for_status()
        return resp.json()

    def select(self, table: str, filters: Optional[Dict[str, Any]] = None, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        params = {k: f"eq.{v}" for k, v in (filters or {}).items()}
        resp = self._client.get(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(access_token),
            params=params,
            timeout=15.0,
        )
        resp.raise_for_status()
        return resp.json()

    def update(self, table: str, filters: Dict[str, Any], updates: Dict[str, Any], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        params = {k: f"eq.{v}" for k, v in filters.items()}
        resp = httpx.patch(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(access_token),
            params=params,
            json=updates,
            timeout=15.0,
        )
        resp.raise_for_status()
        return resp.json()

    def delete(self, table: str, filters: Dict[str, Any], access_token: Optional[str] = None) -> int:
        params = {k: f"eq.{v}" for k, v in filters.items()}
        resp = httpx.delete(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(access_token),
            params=params,
            timeout=15.0,
        )
        resp.raise_for_status()
        if resp.status_code == 204 or not (resp.content or b"").strip():
            return 1
        data = resp.json()
        return len(data) if isinstance(data, list) else 0

    def upload_bytes(self, bucket: str, path: str, content: bytes, content_type: str = "application/octet-stream", access_token: Optional[str] = None) -> str:
        if not access_token:
            raise ValueError("User access token is required for RLS-enforced Storage uploads.")
        headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": content_type,
            "x-upsert": "true",
        }
        resp = httpx.post(
            f"{self.url}/storage/v1/object/{bucket}/{path}",
            headers=headers,
            content=content,
            timeout=30.0,
        )
        resp.raise_for_status()
        return path

    def download_bytes(self, bucket: str, path: str, access_token: Optional[str] = None) -> Optional[bytes]:
        if not access_token:
            raise ValueError("User access token is required for RLS-enforced Storage downloads.")
        headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {access_token}",
        }
        resp = httpx.get(
            f"{self.url}/storage/v1/object/{bucket}/{path}",
            headers=headers,
            timeout=30.0,
        )
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        return resp.content

    def delete_object(self, bucket: str, path: str, access_token: Optional[str] = None) -> bool:
        if not access_token:
            raise ValueError("User access token is required for RLS-enforced Storage deletions.")
        headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        resp = httpx.delete(
            f"{self.url}/storage/v1/object/{bucket}",
            headers=headers,
            json={"prefixes": [path]},
            timeout=15.0,
        )
        return resp.status_code in (200, 204)

    def create_signed_upload_url(
        self,
        bucket: str,
        path: str,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not access_token:
            raise ValueError("User access token is required for RLS-enforced signed upload URLs.")
        headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        resp = httpx.post(
            f"{self.url}/storage/v1/object/upload/sign/{bucket}/{path}",
            headers=headers,
            json={},
            timeout=15.0,
        )
        resp.raise_for_status()
        payload = resp.json() if resp.content else {}
        rel_url = str(payload.get("url") or "")
        signed_url = f"{self.url}/storage/v1{rel_url}" if rel_url.startswith("/") else rel_url
        return {
            "bucket": bucket,
            "path": path,
            "token": payload.get("token"),
            "signed_url": signed_url,
        }


def get_store():
    """Return configured data store (SupabaseRestClient when configured, else InMemoryStore)."""
    store = current_app.extensions.get("data_store")
    if store is None:
        url = (current_app.config.get("SUPABASE_URL") or "").strip()
        key = (
            current_app.config.get("SUPABASE_PUBLISHABLE_KEY")
            or current_app.config.get("SUPABASE_ANON_KEY")
            or ""
        ).strip()
        if url and key and not current_app.config.get("TESTING"):
            store = SupabaseRestClient(url, key)
        else:
            store = InMemoryStore()
        current_app.extensions["data_store"] = store
    return store
