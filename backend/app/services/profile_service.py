"""Service layer for Profile management, Account info, Activity, and Private Avatar storage."""

import uuid
from typing import Any, Dict, List, Optional, Tuple
from app.repositories.base import get_store
from app.repositories.profile_repository import ProfileRepository
from app.repositories.storage_repository import StorageRepository

MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB

ALLOWED_AVATAR_MIMES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
}

EXT_TO_MIME = {
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
}


def _detect_image_mime(content: bytes) -> Optional[str]:
    """Verify actual image magic bytes to prevent disguised uploads."""
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if len(content) >= 12 and content[0:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"
    return None


class ProfileService:
    @staticmethod
    def validate_display_name(raw_name: Any) -> str:
        if not isinstance(raw_name, str):
            raise ValueError("Display name must be a string.")
        cleaned = raw_name.strip()
        if len(cleaned) < 2:
            raise ValueError("Display name must be at least 2 characters.")
        if len(cleaned) > 120:
            raise ValueError("Display name must be 120 characters or fewer.")
        return cleaned

    @staticmethod
    def get_profile(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        profile = ProfileRepository.get_by_user(user_id, access_token=access_token)
        if not profile:
            profile = ProfileRepository.upsert_profile(
                user_id, "SOC Analyst", access_token=access_token
            )
        return profile

    @staticmethod
    def update_profile(
        user_id: str,
        payload: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if "display_name" in payload and payload.get("display_name") is not None:
            display_name = ProfileService.validate_display_name(payload.get("display_name"))
        else:
            existing = ProfileService.get_profile(user_id, access_token=access_token)
            display_name = existing.get("display_name", "SOC Analyst")
        return ProfileRepository.upsert_profile(
            user_id, display_name, access_token=access_token
        )

    @staticmethod
    def get_account_info(
        user_id: str,
        email: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        profile = ProfileService.get_profile(user_id, access_token=access_token)
        return {
            "user_id": user_id,
            "email": email,
            "display_name": profile.get("display_name"),
            "has_avatar": bool(profile.get("avatar_url")),
            "status": "active",
            "created_at": profile.get("created_at"),
            "updated_at": profile.get("updated_at"),
        }

    @staticmethod
    def get_activity(
        user_id: str,
        access_token: Optional[str] = None,
        limit: int = 20,
    ) -> List[Dict[str, Any]]:
        """Collect real, user-scoped activity events from existing database tables only."""
        store = get_store()
        events: List[Dict[str, Any]] = []

        profile = ProfileRepository.get_by_user(user_id, access_token=access_token)
        if profile:
            if profile.get("updated_at"):
                events.append({
                    "id": f"profile-updated-{user_id}",
                    "category": "profile",
                    "action": "Profile Updated",
                    "detail": f"Display name: {profile.get('display_name', 'SOC Analyst')}",
                    "timestamp": profile.get("updated_at"),
                })
            if profile.get("created_at"):
                events.append({
                    "id": f"profile-created-{user_id}",
                    "category": "account",
                    "action": "Profile Initialized",
                    "detail": "Analyst profile record created",
                    "timestamp": profile.get("created_at"),
                })

        sources = [
            ("analysis_jobs", "logs", "Log Analysis Job", "original_filename"),
            ("threat_investigations", "threat", "Threat Investigation", "indicator"),
            ("incidents", "incident", "Incident Recorded", "title"),
            ("security_reports", "report", "Security Report Generated", "title"),
        ]
        for table, category, label, detail_key in sources:
            try:
                rows = store.select(table, {"user_id": user_id}, access_token=access_token)
            except Exception:
                continue
            for row in rows:
                ts = row.get("updated_at") or row.get("created_at")
                if not ts:
                    continue
                events.append({
                    "id": f"{table}-{row.get('id', '')}",
                    "category": category,
                    "action": label,
                    "detail": str(row.get(detail_key) or row.get("incident_number") or "Record activity"),
                    "timestamp": ts,
                })

        events.sort(key=lambda e: e.get("timestamp") or "", reverse=True)
        return events[:limit]

    @staticmethod
    def upload_avatar(
        user_id: str,
        filename: str,
        content: bytes,
        declared_content_type: Optional[str],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not content:
            raise ValueError("Avatar file is empty.")
        if len(content) > MAX_AVATAR_BYTES:
            raise ValueError("Avatar file size must not exceed 2 MB.")

        detected_mime = _detect_image_mime(content)
        if not detected_mime or detected_mime not in ALLOWED_AVATAR_MIMES:
            raise ValueError("Unsupported avatar format. Allowed types: PNG, JPEG, WebP.")

        if declared_content_type and declared_content_type not in ALLOWED_AVATAR_MIMES:
            raise ValueError("Invalid avatar content type. Allowed types: PNG, JPEG, WebP.")

        ext = ALLOWED_AVATAR_MIMES[detected_mime]
        new_filename = f"avatar-{uuid.uuid4().hex}.{ext}"

        existing = ProfileService.get_profile(user_id, access_token=access_token)
        old_path = existing.get("avatar_url")

        storage_path = StorageRepository.upload_avatar(
            user_id=user_id,
            filename=new_filename,
            content=content,
            content_type=detected_mime,
            access_token=access_token,
        )

        updated = ProfileRepository.update_avatar_url(
            user_id=user_id,
            avatar_path=storage_path,
            access_token=access_token,
        )

        if old_path and old_path != storage_path and old_path.startswith(f"{user_id}/"):
            try:
                StorageRepository.delete_avatar_file(old_path, user_id, access_token=access_token)
            except Exception:
                pass

        return updated

    @staticmethod
    def get_avatar(
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Tuple[Optional[bytes], str]:
        profile = ProfileRepository.get_by_user(user_id, access_token=access_token)
        storage_path = profile.get("avatar_url") if profile else None
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return None, "application/octet-stream"

        content = StorageRepository.download_avatar(storage_path, user_id, access_token=access_token)
        if content is None:
            return None, "application/octet-stream"

        ext = storage_path.rsplit(".", 1)[-1].lower() if "." in storage_path else ""
        mime = _detect_image_mime(content) or EXT_TO_MIME.get(ext, "application/octet-stream")
        return content, mime

    @staticmethod
    def delete_avatar(
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        profile = ProfileService.get_profile(user_id, access_token=access_token)
        old_path = profile.get("avatar_url")
        if old_path and old_path.startswith(f"{user_id}/"):
            try:
                StorageRepository.delete_avatar_file(old_path, user_id, access_token=access_token)
            except Exception:
                pass
        return ProfileRepository.update_avatar_url(
            user_id=user_id,
            avatar_path=None,
            access_token=access_token,
        )

    @staticmethod
    def delete_profile(
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        profile = ProfileRepository.get_by_user(user_id, access_token=access_token)
        if profile:
            old_path = profile.get("avatar_url")
            if old_path and old_path.startswith(f"{user_id}/"):
                StorageRepository.delete_avatar_file(old_path, user_id, access_token=access_token)
        removed = ProfileRepository.delete_profile(user_id, access_token=access_token)
        # Also remove the user's preferences record so no orphaned preferences remain
        get_store().delete("user_preferences", {"user_id": user_id}, access_token=access_token)
        return {"deleted": bool(removed), "user_id": user_id}
