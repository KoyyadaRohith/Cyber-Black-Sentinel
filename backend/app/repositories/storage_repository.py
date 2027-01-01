"""Private Supabase Storage repository for raw logs and PDF reports."""

from typing import Optional
from flask import current_app
from app.repositories.base import get_store
from app.utils.validators import sanitize_filename


class StorageRepository:
    @staticmethod
    def build_user_path(user_id: str, entity_id: str, filename: str) -> str:
        safe_name = sanitize_filename(filename)
        return f"{user_id}/{entity_id}/{safe_name}"

    @staticmethod
    def upload_log(user_id: str, job_id: str, filename: str, content: bytes, access_token: Optional[str] = None) -> str:
        bucket = current_app.config.get("SUPABASE_STORAGE_LOGS_BUCKET", "security-logs")
        path = StorageRepository.build_user_path(user_id, job_id, filename)
        return get_store().upload_bytes(bucket, path, content, "application/octet-stream", access_token=access_token)

    @staticmethod
    def create_signed_log_upload_url(user_id: str, job_id: str, filename: str, access_token: Optional[str] = None) -> dict:
        bucket = current_app.config.get("SUPABASE_STORAGE_LOGS_BUCKET", "security-logs")
        path = StorageRepository.build_user_path(user_id, job_id, filename)
        return get_store().create_signed_upload_url(bucket, path, access_token=access_token)

    @staticmethod
    def download_log(storage_path: str, user_id: str, access_token: Optional[str] = None) -> Optional[bytes]:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return None
        bucket = current_app.config.get("SUPABASE_STORAGE_LOGS_BUCKET", "security-logs")
        return get_store().download_bytes(bucket, storage_path, access_token=access_token)

    @staticmethod
    def delete_log(storage_path: str, user_id: str, access_token: Optional[str] = None) -> bool:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return False
        bucket = current_app.config.get("SUPABASE_STORAGE_LOGS_BUCKET", "security-logs")
        return get_store().delete_object(bucket, storage_path, access_token=access_token)

    @staticmethod
    def upload_report(user_id: str, report_id: str, filename: str, content: bytes, access_token: Optional[str] = None) -> str:
        bucket = current_app.config.get("SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports")
        path = StorageRepository.build_user_path(user_id, report_id, filename)
        return get_store().upload_bytes(bucket, path, content, "application/pdf", access_token=access_token)

    @staticmethod
    def download_report(storage_path: str, user_id: str, access_token: Optional[str] = None) -> Optional[bytes]:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return None
        bucket = current_app.config.get("SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports")
        return get_store().download_bytes(bucket, storage_path, access_token=access_token)

    @staticmethod
    def delete_report_file(storage_path: str, user_id: str, access_token: Optional[str] = None) -> bool:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return False
        bucket = current_app.config.get("SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports")
        return get_store().delete_object(bucket, storage_path, access_token=access_token)

    @staticmethod
    def upload_avatar(
        user_id: str,
        filename: str,
        content: bytes,
        content_type: str,
        access_token: Optional[str] = None,
    ) -> str:
        bucket = current_app.config.get("SUPABASE_STORAGE_AVATARS_BUCKET", "avatars")
        safe_name = sanitize_filename(filename)
        path = f"{user_id}/{safe_name}"
        return get_store().upload_bytes(bucket, path, content, content_type, access_token=access_token)

    @staticmethod
    def download_avatar(storage_path: str, user_id: str, access_token: Optional[str] = None) -> Optional[bytes]:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return None
        bucket = current_app.config.get("SUPABASE_STORAGE_AVATARS_BUCKET", "avatars")
        return get_store().download_bytes(bucket, storage_path, access_token=access_token)

    @staticmethod
    def delete_avatar_file(storage_path: str, user_id: str, access_token: Optional[str] = None) -> bool:
        if not storage_path or not storage_path.startswith(f"{user_id}/"):
            return False
        bucket = current_app.config.get("SUPABASE_STORAGE_AVATARS_BUCKET", "avatars")
        return get_store().delete_object(bucket, storage_path, access_token=access_token)
