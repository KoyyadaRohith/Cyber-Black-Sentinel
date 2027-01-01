import os
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

from app.config import CONFIG_MAP  # noqa: E402
from app.middleware.error_handlers import register_error_handlers
from app.routes.dashboard import dashboard_bp
from app.routes.health import health_bp
from app.routes.incidents import incidents_bp
from app.routes.log_analysis import log_analysis_bp
from app.routes.profiles import profiles_bp
from app.routes.reports import reports_bp
from app.routes.logx_threat_detection import logx_threat_detection_bp
from app.routes.logx_threat_intelligence import logx_threat_intelligence_bp
from app.routes.threat_detection import threat_detection_bp
from app.routes.threat_detections import threat_detections_bp


def create_app(config_name=None):
    """Application factory for the Cyber Black Sentinel Flask backend."""
    load_dotenv()

    env_name = config_name or os.environ.get("FLASK_ENV", "development")
    config_cls = CONFIG_MAP.get(env_name, CONFIG_MAP["development"])

    app = Flask(__name__)
    app.config.from_object(config_cls)

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    register_error_handlers(app)

    # Preserve Phase 2 health verification route
    app.register_blueprint(health_bp, url_prefix="/api")

    # Versioned V1.0 module APIs
    app.register_blueprint(profiles_bp, url_prefix="/api/v1")
    app.register_blueprint(dashboard_bp, url_prefix="/api/v1")
    app.register_blueprint(log_analysis_bp, url_prefix="/api/v1")
    app.register_blueprint(logx_threat_detection_bp, url_prefix="/api/v1")
    app.register_blueprint(logx_threat_intelligence_bp, url_prefix="/api/v1")
    app.register_blueprint(threat_detection_bp, url_prefix="/api/v1")
    app.register_blueprint(threat_detections_bp, url_prefix="/api/v1")
    app.register_blueprint(incidents_bp, url_prefix="/api/v1")
    app.register_blueprint(reports_bp, url_prefix="/api/v1")

    return app
