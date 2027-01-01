# Cyber Black Sentinel – Backend

Python Flask REST API backend for Cyber Black Sentinel V1.0.

## Current Phase Status
Phase 4 modular backend implemented (`GET /api/health` + `/api/v1/*` blueprints for Profile, Dashboard, Log Analysis, Threat Detection, Incident Management, and Automation & Reports). Live Supabase schema execution remains pending owner access/approval.

## Directory Structure
- `app/routes/`: Flask Blueprints (`health.py`, `profiles.py`, `dashboard.py`, `log_analysis.py`, `threat_detection.py`, `incidents.py`, `reports.py`)
- `app/services/`: Business logic (`ml_service.py`, `detection_service.py`, `log_service.py`, `threat_investigation_service.py`, `incident_service.py`, `pdf_service.py`, `report_service.py`, `dashboard_service.py`)
- `app/repositories/`: User-scoped Supabase PostgREST/Storage repositories & `InMemoryStore` test backend
- `app/middleware/`: Bearer JWT auth (`authentication.py`) & centralized error handling (`error_handlers.py`)
- `app/utils/`: Validators, pagination, and JSON response envelopes
- `migrations/`: Draft incremental SQL schema (`001_initial_schema.sql`, not yet applied)
- `tests/`: Pytest suite (8/8 passing)

## Commands
```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe run.py
```
