"""Vercel Python Function entrypoint for the Cyber Black Sentinel Flask backend.

Reuses the existing Flask application instance exported by `run.py` without
duplicating initialization or starting Flask's local development server.
"""

from pathlib import Path
import sys

_BACKEND_DIR = Path(__file__).resolve().parent
_REPO_ROOT = _BACKEND_DIR.parent

# Ensure both repository root (for the `ml` package) and backend/ (for `run`, `app`)
# are discoverable by Python in local and Vercel serverless runtimes.
for _entry in (str(_REPO_ROOT), str(_BACKEND_DIR)):
    if _entry not in sys.path:
        sys.path.insert(0, _entry)

from run import app  # noqa: E402

__all__ = ["app"]
