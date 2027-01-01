"""Profile, Avatar, Activity, Account, and Preferences API routes (/api/v1/profile/*)."""

from flask import Blueprint, Response, g, request
from app.middleware.authentication import require_auth
from app.services.profile_service import ProfileService
from app.services.settings_service import SettingsService
from app.utils.responses import error_response, success_response

profiles_bp = Blueprint("profiles", __name__)


@profiles_bp.get("/profile")
@require_auth
def get_profile():
    profile = ProfileService.get_profile(g.current_user_id, access_token=g.current_access_token)
    return success_response(profile, "Profile retrieved successfully.")


@profiles_bp.patch("/profile")
@profiles_bp.put("/profile")
@require_auth
def update_profile():
    body = request.get_json(silent=True) or {}
    try:
        updated = ProfileService.update_profile(
            g.current_user_id,
            body,
            access_token=g.current_access_token,
        )
    except ValueError as exc:
        return error_response(str(exc), 400)
    return success_response(updated, "Profile updated successfully.")


@profiles_bp.delete("/profile")
@require_auth
def delete_profile():
    result = ProfileService.delete_profile(
        g.current_user_id,
        access_token=g.current_access_token,
    )
    return success_response(result, "Profile deleted successfully.")


@profiles_bp.get("/profile/account")
@require_auth
def get_profile_account():
    claims = getattr(g, "current_user_claims", {}) or {}
    info = ProfileService.get_account_info(
        g.current_user_id,
        email=claims.get("email"),
        access_token=g.current_access_token,
    )
    return success_response(info, "Account information retrieved successfully.")


@profiles_bp.get("/profile/activity")
@require_auth
def get_profile_activity():
    activity = ProfileService.get_activity(
        g.current_user_id,
        access_token=g.current_access_token,
    )
    return success_response(activity, "Profile activity retrieved successfully.")


@profiles_bp.get("/profile/preferences")
@require_auth
def get_profile_preferences():
    prefs = SettingsService.get_preferences(
        g.current_user_id,
        access_token=g.current_access_token,
    )
    return success_response(prefs, "Preferences retrieved successfully.")


@profiles_bp.put("/profile/preferences")
@profiles_bp.patch("/profile/preferences")
@require_auth
def update_profile_preferences():
    body = request.get_json(silent=True)
    if body is None:
        return error_response("Invalid JSON payload.", 400)
    try:
        prefs = SettingsService.update_preferences(
            g.current_user_id,
            body,
            access_token=g.current_access_token,
        )
    except (ValueError, TypeError) as exc:
        return error_response(str(exc), 400)
    return success_response(prefs, "Preferences updated successfully.")


@profiles_bp.post("/profile/avatar")
@require_auth
def upload_profile_avatar():
    file_obj = request.files.get("file") or request.files.get("avatar")
    if not file_obj or not file_obj.filename:
        return error_response("No avatar file uploaded.", 400)
    content = file_obj.read()
    try:
        updated = ProfileService.upload_avatar(
            user_id=g.current_user_id,
            filename=file_obj.filename,
            content=content,
            declared_content_type=file_obj.mimetype,
            access_token=g.current_access_token,
        )
    except ValueError as exc:
        return error_response(str(exc), 400)
    return success_response(updated, "Avatar uploaded successfully.", 201)


@profiles_bp.get("/profile/avatar")
@require_auth
def get_profile_avatar():
    content, mime = ProfileService.get_avatar(
        g.current_user_id,
        access_token=g.current_access_token,
    )
    if content is None:
        return error_response("No avatar found for this user.", 404)
    return Response(content, status=200, mimetype=mime, headers={"Cache-Control": "private, max-age=300"})


@profiles_bp.delete("/profile/avatar")
@require_auth
def delete_profile_avatar():
    updated = ProfileService.delete_avatar(
        g.current_user_id,
        access_token=g.current_access_token,
    )
    return success_response(updated, "Avatar removed successfully.")
