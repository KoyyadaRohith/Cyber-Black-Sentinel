# Cyber Black Sentinel — Vercel Deployment Report

**Date:** 2027-01-01  
**Deployment Status:** **NOT DEPLOYED YET (BLOCKED ON CLI/AUTH & PYTHON BUNDLE LIMIT)**  
**Vercel CLI:** Not installed (`VERCEL_CLI=NOT_INSTALLED`)

---

## 1. Selected Production Architecture (Honest Runtime Assessment)

### Measured Backend Python Bundle Size (`backend/.venv/Lib/site-packages`)

| Package | Measured Size |
| --- | --- |
| `scipy` | `112.85 MB` |
| `pandas` | `71.97 MB` |
| `sklearn` | `42.10 MB` |
| `numpy` | `33.08 MB` |
| `reportlab` | `8.45 MB` |
| `pypdf` | `4.07 MB` |
| `joblib` | `1.97 MB` |
| `flask` / `yaml` / `httpx` / `jwt` / `supabase` | `2.39 MB` |
| **Selected Subtotal** | **`276.90 MB`** |
| **Total `site-packages`** | **`401.37 MB`** |

Plus ML artifacts: **`8.22 MB`** (`ml/artifacts/`).

**Blocker:** `276.90 MB`–`401.37 MB` **exceeds** Vercel's 250 MB uncompressed Python Serverless Function bundle limit. Per project rules, required ML libraries and model artifacts are **not** silently removed.

### Recommended Smallest Viable Production Topology

1. **Frontend → Vercel Project A (`frontend/`)**
   - Config file prepared: [`frontend/vercel.json`](../frontend/vercel.json)
   - Framework: `Vite` | Build command: `npm run build` | Output directory: `dist`
   - Includes SPA rewrite `/(.*) -> /index.html` and security headers.
   - Env vars (names only): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`.
2. **Backend → Persistent Python Container Host** (Render, Railway, Fly.io, or Google Cloud Run)
   - Root directory: `backend/`
   - Entrypoint: `run:app` (served with `gunicorn -w 2 -b 0.0.0.0:$PORT run:app` or equivalent)
   - Supports full `scikit-learn` / `pandas` / `scipy` / `ReportLab` stack, 25 MB uploads, model warm-in-memory reuse, and longer PDF/analysis durations without Vercel's 250 MB serverless limit.
   - Env vars (names only): see [`production_environment_variables.md`](production_environment_variables.md).

## 2. Verification Completed Locally

- `frontend/` `npm run build`: **PASSED in `5.29s`** (`2250 modules transformed`).
- `frontend/vercel.json`: **Created and verified**.
- Backend `/health` and `/health/supabase` endpoints: **Present and non-secret** (`backend/app/routes/health.py`).
- Preview / Production URLs & Deployment IDs: **Pending** (requires GitHub push + Vercel login + backend host deployment).
