"""Repository-root Vercel Python Function entrypoint for Cyber Black Sentinel.

Adds both the repository root (for the `ml` package) and `backend/` (for `run`
and `app`) to `sys.path`, then re-exports the existing Flask `app` instance from
`backend/run.py` without starting Flask's local development server.
"""

from pathlib import Path
import sys

_REPO_ROOT = Path(__file__).resolve().parent
_BACKEND_DIR = _REPO_ROOT / "backend"

for _entry in (str(_REPO_ROOT), str(_BACKEND_DIR)):
    if _entry not in sys.path:
        sys.path.insert(0, _entry)

from run import app  # noqa: E402

__all__ = ["app"]
