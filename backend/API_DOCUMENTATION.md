# Backend API Documentation  Cyber Black Sentinel (V1.0)

**Base URL:** `/api/v1` (plus `GET /api/health`)  
**Authentication:** `Authorization: Bearer <supabase_jwt>` required on all `/api/v1/*` endpoints.  
**Response Envelope:** `{"status": "success" | "error", "message": "...", "data": ..., "pagination": {...}}`

---

## Endpoints Implemented

### Health & Profile
- `GET /api/health`  Backend health check (unauthenticated).
- `GET /api/v1/profile`  Retrieve or initialize authenticated analyst profile.
- `PATCH /api/v1/profile`  Update `display_name`.

### Dashboard
- `GET /api/v1/dashboard/summary`  Real user-scoped counts across analysis jobs, anomalies, rule matches, investigations, incidents, reports, and recent activities.

### Log Analysis
- `POST /api/v1/log-analysis/jobs`  Multipart `file` upload; auto-detects format (`windows_event_jsonl`, `zeek_jsonl`, `linux_auditd`), runs ML + Sigma-subset rules, extracts IOCs, and stores raw file + records.
- `GET /api/v1/log-analysis/jobs`  Paginated list of user jobs.
- `GET /api/v1/log-analysis/jobs/<job_id>`  Job metadata.
- `GET /api/v1/log-analysis/jobs/<job_id>/summary`  Analysis Summary + rule matches.
- `GET /api/v1/log-analysis/jobs/<job_id>/events`  Paginated, searchable Analysed Logs.
- `GET /api/v1/log-analysis/jobs/<job_id>/findings`  Filterable findings (`?detection_type=ml_anomaly|sigma_match`).
- `GET /api/v1/log-analysis/jobs/<job_id>/iocs`  Extracted IOCs.
- `POST /api/v1/log-analysis/jobs/<job_id>/pdf`  Generate and register `Log Analysis Summary PDF`, `Complete Analysed Logs PDF`, or `Filtered Findings PDF`.

### Threat Detection (Contracts & Persistence; Live External APIs Deferred to Phase 6)
- `POST /api/v1/threat-investigations`  Validate IOCs (`ip`, `domain`, `url`, `hash`) and create independent records for **WHOIS**, **VirusTotal**, and **AbuseIPDB** only.
- `GET /api/v1/threat-investigations`  Paginated investigation IDs.
- `GET /api/v1/threat-investigations/<investigation_id>` & `/results`  Separate tool results (`WHOIS`, `VirusTotal`, `AbuseIPDB`).
- `GET /api/v1/threat-investigations/<investigation_id>/summary`  Consolidated summary reusing saved lookup records.

### Incident Management
- `POST /api/v1/incidents`  Create incident (`Open`, `Investigating`, `Resolved`) with optional `evidence` links.
- `GET /api/v1/incidents`  Paginated, searchable, filterable (`status`, `severity`, `source_module`, `search`) list.
- `GET /api/v1/incidents/<incident_id>`  Incident details + linked evidence.
- `PATCH /api/v1/incidents/<incident_id>`  Update title, description, severity, or status.
- `DELETE /api/v1/incidents/<incident_id>`  Non-destructive delete (preserves source logs, findings, and reports).

### Automation & Reports
- `POST /api/v1/reports`  Generate and register a ReportLab PDF.
- `GET /api/v1/reports`  Searchable/filterable Report Library.
- `GET /api/v1/reports/<report_id>`  Report metadata.
- `GET /api/v1/reports/<report_id>/download`  Download PDF bytes.
- `DELETE /api/v1/reports/<report_id>`  Delete report metadata and storage object.
- `POST /api/v1/reports/upload`  Upload existing PDF and extract readable text (`pypdf`).
- `POST /api/v1/reports/consolidate`  Generate deterministic 10-section consolidated summary from uploaded PDFs and/or stored database records.
