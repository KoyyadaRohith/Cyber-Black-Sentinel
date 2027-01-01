"""Profile repository aligned with core schema (PK user_id)."""

from typing import Any, Dict, Optional
from app.repositories.base import get_store, utc_now_iso


class ProfileRepository:
    @staticmethod
    def get_by_user(user_id: str, access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().select("profiles", {"user_id": user_id}, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def upsert_profile(
        user_id: str,
        display_name: Optional[str],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        store = get_store()
        existing = ProfileRepository.get_by_user(user_id, access_token=access_token)
        if existing:
            updated = store.update(
                "profiles",
                {"user_id": user_id},
                {
                    "display_name": display_name or existing.get("display_name", "SOC Analyst"),
                    "updated_at": utc_now_iso(),
                },
                access_token=access_token,
            )
            return updated[0] if updated else existing
        return store.insert(
            "profiles",
            {
                "user_id": user_id,
                "display_name": display_name or "SOC Analyst",
                "avatar_url": None,
                "updated_at": utc_now_iso(),
            },
            access_token=access_token,
        )

    @staticmethod
    def update_avatar_url(
        user_id: str,
        avatar_path: Optional[str],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        store = get_store()
        existing = ProfileRepository.get_by_user(user_id, access_token=access_token)
        if existing:
            updated = store.update(
                "profiles",
                {"user_id": user_id},
                {
                    "avatar_url": avatar_path,
                    "updated_at": utc_now_iso(),
                },
                access_token=access_token,
            )
            return updated[0] if updated else existing
        return store.insert(
            "profiles",
            {
                "user_id": user_id,
                "display_name": "SOC Analyst",
                "avatar_url": avatar_path,
                "updated_at": utc_now_iso(),
            },
            access_token=access_token,
        )

    @staticmethod
    def delete_profile(user_id: str, access_token: Optional[str] = None) -> int:
        return get_store().delete("profiles", {"user_id": user_id}, access_token=access_token)
