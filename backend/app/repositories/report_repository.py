"""Security reports & report sources repository aligned with 13-table schema."""

from typing import Any, Dict, List, Optional
from app.repositories.base import get_store


class ReportRepository:
    @staticmethod
    def create_report(row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        return get_store().insert("security_reports", row, access_token=access_token)

    @staticmethod
    def add_sources(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("security_report_sources", rows, access_token=access_token)

    @staticmethod
    def get_report(report_id: str, user_id: str, access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().select("security_reports", {"id": report_id, "user_id": user_id}, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def update_report(
        report_id: str,
        user_id: str,
        updates: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        rows = get_store().update(
            "security_reports",
            {"id": report_id, "user_id": user_id},
            updates,
            access_token=access_token,
        )
        return rows[0] if rows else None

    @staticmethod
    def list_reports(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("security_reports", {"user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)

    @staticmethod
    def list_sources(report_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select(
            "security_report_sources",
            {"report_id": report_id, "user_id": user_id},
            access_token=access_token,
        )
        return sorted(rows, key=lambda r: r.get("source_order", 0))

    @staticmethod
    def list_referencing_sources(source_report_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select(
            "security_report_sources",
            {"source_report_id": source_report_id, "user_id": user_id},
            access_token=access_token,
        )

    @staticmethod
    def delete_sources_for_report(report_id: str, user_id: str, access_token: Optional[str] = None) -> int:
        return get_store().delete(
            "security_report_sources",
            {"report_id": report_id, "user_id": user_id},
            access_token=access_token,
        )

    @staticmethod
    def delete_report(report_id: str, user_id: str, access_token: Optional[str] = None) -> int:
        return get_store().delete("security_reports", {"id": report_id, "user_id": user_id}, access_token=access_token)
