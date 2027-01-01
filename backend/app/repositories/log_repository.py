"""Log analysis jobs, events, findings, and rule matches repository."""

from typing import Any, Dict, List, Optional
from app.repositories.base import get_store


class LogRepository:
    @staticmethod
    def create_job(row: Dict[str, Any], access_token: Optional[str] = None) -> Dict[str, Any]:
        return get_store().insert("analysis_jobs", row, access_token=access_token)

    @staticmethod
    def update_job(job_id: str, user_id: str, updates: Dict[str, Any], access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().update("analysis_jobs", {"id": job_id, "user_id": user_id}, updates, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def get_job(job_id: str, user_id: str, access_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        rows = get_store().select("analysis_jobs", {"id": job_id, "user_id": user_id}, access_token=access_token)
        return rows[0] if rows else None

    @staticmethod
    def list_jobs(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("analysis_jobs", {"user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("created_at", ""), reverse=True)

    @staticmethod
    def insert_events(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("log_events", rows, access_token=access_token)

    @staticmethod
    def list_events(job_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        rows = get_store().select("log_events", {"analysis_job_id": job_id, "user_id": user_id}, access_token=access_token)
        return sorted(rows, key=lambda r: r.get("record_index", 0))

    @staticmethod
    def list_all_user_events(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("log_events", {"user_id": user_id}, access_token=access_token)

    @staticmethod
    def insert_findings(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("detection_findings", rows, access_token=access_token)

    @staticmethod
    def list_findings(job_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("detection_findings", {"analysis_job_id": job_id, "user_id": user_id}, access_token=access_token)

    @staticmethod
    def list_all_user_findings(user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("detection_findings", {"user_id": user_id}, access_token=access_token)

    @staticmethod
    def insert_rule_matches(rows: List[Dict[str, Any]], access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().insert_many("rule_matches", rows, access_token=access_token)

    @staticmethod
    def list_rule_matches(job_id: str, user_id: str, access_token: Optional[str] = None) -> List[Dict[str, Any]]:
        return get_store().select("rule_matches", {"analysis_job_id": job_id, "user_id": user_id}, access_token=access_token)

    @staticmethod
    def delete_job(job_id: str, user_id: str, access_token: Optional[str] = None) -> bool:
        store = get_store()
        for child_table in ("rule_matches", "detection_findings", "log_events"):
            try:
                store.delete(child_table, {"analysis_job_id": job_id, "user_id": user_id}, access_token=access_token)
            except Exception:
                pass
        removed = store.delete("analysis_jobs", {"id": job_id, "user_id": user_id}, access_token=access_token)
        return bool(removed)
