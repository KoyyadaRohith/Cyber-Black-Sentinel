"""Incidents and incident_evidence repository with non-destructive deletion."""

from typing import Any, Dict, List, Optional
from app.repositories.base import get_store, utc_now_iso


class IncidentRepository:
    @staticmethod
    def create_incident(row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        return get_store().insert("incidents", row, access_token=access_token)

    @staticmethod
    def add_evidence(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("incident_evidence", rows, access_token=access_token)

    @staticmethod
    def get_incident(incident_id: str, user_id: str, access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().select("incidents", {"id": incident_id, "user_id": user_id}, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def list_incidents(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("incidents", {"user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)

    @staticmethod
    def list_evidence(incident_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("incident_evidence", {"incident_id": incident_id, "user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)

    @staticmethod
    def list_all_user_evidence(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        """Batch-fetch all incident_evidence rows for a user to avoid N+1 queries."""
        return get_store().select("incident_evidence", {"user_id": user_id}, access_token=access_token)

    @staticmethod
    def remove_evidence(
        incident_id: str,
        evidence_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> int:
        # Remove only the association row in incident_evidence; never delete original source records.
        return get_store().delete(
            "incident_evidence",
            {"id": evidence_id, "incident_id": incident_id, "user_id": user_id},
            access_token=access_token,
        )

    @staticmethod
    def update_incident(incident_id: str, user_id: str, updates: Dict[str, Any], access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        payload = dict(updates)
        payload["updated_at"] = utc_now_iso()
        rows = get_store().update("incidents", {"id": incident_id, "user_id": user_id}, payload, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def delete_incident(incident_id: str, user_id: str, access_token: Optional[str] = None) -> int:
        # Delete only incident_evidence links and the incident row; never delete source logs/findings/reports.
        get_store().delete("incident_evidence", {"incident_id": incident_id, "user_id": user_id}, access_token=access_token)
        return get_store().delete("incidents", {"id": incident_id, "user_id": user_id}, access_token=access_token)
