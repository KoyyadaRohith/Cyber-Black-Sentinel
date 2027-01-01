"""Vercel Python Function entrypoint for the Cyber Black Sentinel Flask backend.

Reuses the existing Flask application instance exported by `run.py` without
duplicating initialization or starting Flask's local development server.
"""

from run import app

__all__ = ["app"]
