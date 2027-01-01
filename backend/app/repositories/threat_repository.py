"""Threat Detection repository aligned with threat_investigations, threat_indicators, and threat_intel_lookups."""

from typing import Any, Dict, List, Optional
from app.repositories.base import get_store


class ThreatRepository:
    @staticmethod
    def create_investigation(row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        return get_store().insert("threat_investigations", row, access_token=access_token)

    @staticmethod
    def get_investigation(investigation_id: str, user_id: str, access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().select(
            "threat_investigations",
            {"id": investigation_id, "user_id": user_id},
            access_token=access_token,
        )
        return rows[0] if rows else None

    @staticmethod
    def list_investigations(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("threat_investigations", {"user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)

    @staticmethod
    def insert_indicators(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("threat_indicators", rows, access_token=access_token)

    @staticmethod
    def list_indicators(investigation_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select(
            "threat_indicators",
            {"investigation_id": investigation_id, "user_id": user_id},
            access_token=access_token,
        )

    @staticmethod
    def insert_lookups(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("threat_intel_lookups", rows, access_token=access_token)

    @staticmethod
    def list_by_investigation(investigation_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select(
            "threat_intel_lookups",
            {"investigation_id": investigation_id, "user_id": user_id},
            access_token=access_token,
        )

    @staticmethod
    def list_all_user_lookups(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("threat_intel_lookups", {"user_id": user_id}, access_token=access_token)

    @staticmethod
    def list_all_user_indicators(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("threat_indicators", {"user_id": user_id}, access_token=access_token)

    @staticmethod
    def update_investigation(
        investigation_id: str,
        user_id: str,
        updates: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        rows = get_store().update(
            "threat_investigations",
            {"id": investigation_id, "user_id": user_id},
            updates,
            access_token=access_token,
        )
        return rows[0] if rows else None

    @staticmethod
    def update_lookup(
        lookup_id: str,
        user_id: str,
        updates: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        rows = get_store().update(
            "threat_intel_lookups",
            {"id": lookup_id, "user_id": user_id},
            updates,
            access_token=access_token,
        )
        return rows[0] if rows else None
