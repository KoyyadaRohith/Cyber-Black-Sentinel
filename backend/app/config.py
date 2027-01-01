import os

_PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)


class BaseConfig:
    """Shared base configuration without hardcoded secrets."""

    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY") or None
    APP_VERSION = os.environ.get("APP_VERSION", "1.0.0")
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get(
            "CORS_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173"
        ).split(",")
        if origin.strip()
    ]

    MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "25"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024

    SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
    SUPABASE_PUBLISHABLE_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
    SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_JWKS_URL = os.environ.get("SUPABASE_JWKS_URL", "")
    SUPABASE_JWT_SECRET = os.environ.get("SUPABASE_JWT_SECRET", "")
    SUPABASE_STORAGE_LOGS_BUCKET = os.environ.get(
        "SUPABASE_STORAGE_LOGS_BUCKET", "security-logs"
    )
    SUPABASE_STORAGE_REPORTS_BUCKET = os.environ.get(
        "SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports"
    )
    SUPABASE_STORAGE_AVATARS_BUCKET = os.environ.get(
        "SUPABASE_STORAGE_AVATARS_BUCKET", "avatars"
    )

    ML_ARTIFACTS_DIR = os.environ.get(
        "ML_ARTIFACTS_DIR", os.path.join(_PROJECT_ROOT, "ml", "artifacts")
    )
    ALLOWED_LOG_EXTENSIONS = {".log"}
    ALLOWED_PDF_EXTENSIONS = {".pdf"}


class DevelopmentConfig(BaseConfig):
    DEBUG = True
    TESTING = False


class TestingConfig(BaseConfig):
    DEBUG = False
    TESTING = True
    SUPABASE_URL = ""
    SUPABASE_PUBLISHABLE_KEY = ""
    SUPABASE_ANON_KEY = ""
    SUPABASE_JWKS_URL = ""
    SUPABASE_JWT_SECRET = "test-only-jwt-secret-key-32bytes-min"


class ProductionConfig(BaseConfig):
    DEBUG = False
    TESTING = False


CONFIG_MAP = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
