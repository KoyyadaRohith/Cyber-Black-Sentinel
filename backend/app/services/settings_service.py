"""Service layer for user-specific Settings & Preferences (separate from public.profiles)."""

from copy import deepcopy
from typing import Any, Dict, Optional
from app.repositories.base import get_store, utc_now_iso

ALLOWED_LANGUAGES = {"en", "es", "fr", "de", "hi", "te"}
ALLOWED_LANDING_PAGES = {"dashboard", "log-analysis", "threat-detection", "decode", "incidents", "reports"}
ALLOWED_ITEMS_PER_PAGE = {10, 25, 50}
ALLOWED_THEMES = {"light", "dark"}
ALLOWED_SESSION_TIMEOUTS = {15, 30, 60, 120}

DEFAULT_PREFERENCES: Dict[str, Any] = {
    "general": {
        "default_landing_page": "dashboard",
        "items_per_page": 25,
        "auto_refresh_enabled": False,
    },
    "appearance": {
        "theme": "light",
        "sidebar_collapsed": False,
    },
    "security": {
        "session_timeout_minutes": 60,
        "require_confirm_on_delete": True,
    },
    "notifications": {
        "security_alerts": True,
        "critical_risk_alerts": True,
        "incident_updates": True,
        "general_notifications": True,
    },
    "app_language": "en",
    "report_language": "en",
}


def _normalize_row(user_id: str, row: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    base = deepcopy(DEFAULT_PREFERENCES)
    if not row:
        return {
            "user_id": user_id,
            **base,
            "created_at": None,
            "updated_at": None,
        }
    for section in ("general", "appearance", "security", "notifications"):
        stored_section = row.get(section)
        if isinstance(stored_section, dict):
            base[section].update(stored_section)
    if row.get("app_language") in ALLOWED_LANGUAGES:
        base["app_language"] = row["app_language"]
    if row.get("report_language") in ALLOWED_LANGUAGES:
        base["report_language"] = row["report_language"]
    return {
        "user_id": user_id,
        **base,
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at"),
    }


def _merge_and_validate(current: Dict[str, Any], payload: Dict[str, Any]) -> Dict[str, Any]:
    updated = {
        "general": deepcopy(current["general"]),
        "appearance": deepcopy(current["appearance"]),
        "security": deepcopy(current["security"]),
        "notifications": deepcopy(current["notifications"]),
        "app_language": current["app_language"],
        "report_language": current["report_language"],
    }

    if "general" in payload and isinstance(payload["general"], dict):
        g = payload["general"]
        if "default_landing_page" in g:
            val = str(g["default_landing_page"]).strip()
            if val not in ALLOWED_LANDING_PAGES:
                raise ValueError("Invalid default_landing_page.")
            updated["general"]["default_landing_page"] = val
        if "items_per_page" in g:
            val = int(g["items_per_page"])
            if val not in ALLOWED_ITEMS_PER_PAGE:
                raise ValueError("items_per_page must be 10, 25, or 50.")
            updated["general"]["items_per_page"] = val
        if "auto_refresh_enabled" in g:
            updated["general"]["auto_refresh_enabled"] = bool(g["auto_refresh_enabled"])

    if "appearance" in payload and isinstance(payload["appearance"], dict):
        a = payload["appearance"]
        if "theme" in a:
            val = str(a["theme"]).strip().lower()
            if val not in ALLOWED_THEMES:
                raise ValueError("theme must be 'light' or 'dark'.")
            updated["appearance"]["theme"] = val
        if "sidebar_collapsed" in a:
            updated["appearance"]["sidebar_collapsed"] = bool(a["sidebar_collapsed"])

    if "security" in payload and isinstance(payload["security"], dict):
        s = payload["security"]
        if "session_timeout_minutes" in s:
            val = int(s["session_timeout_minutes"])
            if val not in ALLOWED_SESSION_TIMEOUTS:
                raise ValueError("session_timeout_minutes must be 15, 30, 60, or 120.")
            updated["security"]["session_timeout_minutes"] = val
        if "require_confirm_on_delete" in s:
            updated["security"]["require_confirm_on_delete"] = bool(s["require_confirm_on_delete"])

    if "notifications" in payload and isinstance(payload["notifications"], dict):
        n = payload["notifications"]
        for key in (
            "security_alerts",
            "critical_risk_alerts",
            "incident_updates",
            "general_notifications",
        ):
            if key in n:
                updated["notifications"][key] = bool(n[key])

    # Independent language preferences — updating one never overwrites the other
    if "app_language" in payload:
        lang = str(payload["app_language"]).strip().lower()
        if lang not in ALLOWED_LANGUAGES:
            raise ValueError("Unsupported app_language.")
        updated["app_language"] = lang

    if "report_language" in payload:
        lang = str(payload["report_language"]).strip().lower()
        if lang not in ALLOWED_LANGUAGES:
            raise ValueError("Unsupported report_language.")
        updated["report_language"] = lang

    return updated


class SettingsService:
    @staticmethod
    def get_preferences(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        store = get_store()
        rows = store.select("user_preferences", {"user_id": user_id}, access_token=access_token)
        if rows:
            return _normalize_row(user_id, rows[0])
        return _normalize_row(user_id, None)

    @staticmethod
    def update_preferences(
        user_id: str,
        payload: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValueError("Preferences payload must be a JSON object.")

        store = get_store()
        rows = store.select("user_preferences", {"user_id": user_id}, access_token=access_token)
        current = _normalize_row(user_id, rows[0] if rows else None)
        merged = _merge_and_validate(current, payload)
        merged["updated_at"] = utc_now_iso()

        if rows:
            updated_rows = store.update(
                "user_preferences",
                {"user_id": user_id},
                merged,
                access_token=access_token,
            )
            return _normalize_row(user_id, updated_rows[0] if updated_rows else merged)

        created = store.insert(
            "user_preferences",
            {
                "user_id": user_id,
                **merged,
            },
            access_token=access_token,
        )
        return _normalize_row(user_id, created)
