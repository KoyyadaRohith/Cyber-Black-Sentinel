# Cyber Black Sentinel – New Threat Detection Module Report

## 1. Architecture & Module Separation

| Module | Route | Purpose |
|---|---|---|
| **Security Findings** (inside Log Analysis) | `/log-analysis` | Individual suspicious & review-worthy log records organized by Logset with **View** and **Inspect** actions and PDF/CSV/JSONL exports. |
| **Threat Detection** *(New Module)* | `/threat-detection` | Correlates existing Security Findings into multi-finding **Detection Cases** across single or multiple Logsets, assesses explainable qualitative risk, and provides Threat Intelligence & Incident handoffs. |
| **Threat Intelligence** *(Renamed from old Threat Detection)* | `/threat-intelligence` | External IOC lookups (`VirusTotal v3`, `AbuseIPDB v2`, `WHOIS/RDAP`) preserving existing `/api/v1/threat-investigations/*` endpoints and live DB tables. |

## 2. Backend Implementation (Zero Schema / RLS Changes)

- **File:** `backend/app/services/threat_detection_service.py`
  - **Deterministic Correlation Engine (`correlate_detection_cases`):**
    - Uses union-find over transparent evidence attributes: shared `source_ip`, `destination_ip`, `username`, `hostname`, `domain`, `url`, or `file hash` within a 24-hour window (`CORRELATION_WINDOW_SECONDS = 86400`).
    - Notes uncertainty explicitly when timestamps are missing on one or both events.
    - Creates a **Detection Case** (`CASE-<SHA256[:8]>`) **only** when 2 or more findings share verified evidence. Single findings remain in `uncorrelated_findings` rather than inventing artificial cases.
    - Supports **Cross-Logset correlation** (`is_cross_logset`, `contributing_logsets`) without duplicating original events.
    - Includes transparent `correlation_explanation`: `linked_findings`, `matched_attributes`, `timeline_summary`, `supporting_evidence`, and `uncertainty_notes`.
  - **Explainable Risk Assessment (`assess_risk`):**
    - Qualitative levels: `Critical`, `High`, `Medium`, `Low`, `Informational`.
    - Considers severity, detection source (`rule_based`/`ml_anomaly`/`both`), related event frequency, and completed Threat Intelligence matches.
    - No arbitrary numerical scores; explicitly distinguishes Risk Level from Detection Severity and ML anomaly scores.
    - Reports `missing_information` (asset criticality, exposure context, unqueried TI, missing ML model).
- **File:** `backend/app/routes/threat_detections.py`
  - `GET /api/v1/threat-detections/overview` — KPIs including `correlated_cases`, `cross_logset_cases`, `uncorrelated_findings`, and `review_status_persisted: false`.
  - `GET /api/v1/threat-detections/logsets` — Expandable Logset groups containing correlated Detection Cases and uncorrelated findings.
  - `GET /api/v1/threat-detections/cases/<case_id>` — Full case detail, correlation explanation, contributing Logsets, risk assessment, IOCs, and member logs.
  - `GET /api/v1/threat-detections` — Flat Detection Queue (normal events excluded by default; `include_normal=true` supported).
  - `GET /api/v1/threat-detections/<detection_id>` — Enriched single finding detail including `correlation_evidence` and `source_traceability`.

## 3. Frontend Implementation

### A. Security Findings (`frontend/src/components/log-analysis/SecurityFindingsPanel.jsx`)
- **All Log Sets** drill-down preserved in `LogAnalysisPage.jsx` (`All Log Sets` → `Open` → `← Back to All Log Sets`).
- Updated columns: `Event ID`, `Timestamp`, `Source IP`, `Destination IP`, `Username`, `Event Type`, `Severity`, `Detection Result`, `Detection Source`, `Actions`.
- Added **two mandatory actions** on every finding row:
  - **View** — Opens a clean readable Log Event Summary modal.
  - **Inspect** — Opens the 4-section Finding Inspection Drawer (`Detection Evidence`, `Original Event`, `Normalized Event`, `Investigation Context`).
- Bottom IOC checkbox grid remains removed as requested by the project owner.

### B. Threat Detection Workspace (`frontend/src/pages/ThreatDetectionWorkspacePage.jsx`)
- **Service:** `frontend/src/services/threatDetectionWorkspaceService.js`
- **KPI Strip:** Total Findings, Suspicious, Needs Review, Correlated Cases, Cross-Logset Cases, Logsets Tracked.
- **View Switcher:**
  1. **Logsets & Detection Cases** *(default)*: Expandable Logset groups showing summary counts (`Total Analysed`, `Suspicious`, `Needs Review`, `Cases`, `Highest Risk`, `Open Cases: N/A`). Expanding a Logset shows its **Correlated Detection Cases** table (with `Cross-Logset` badges and contributing Logset names), expandable **Contributing Individual Logs** under each case, and **Uncorrelated Findings**.
  2. **All Findings Queue**: Flat filterable table with pagination and optional `Include Normal`.
- **Two mandatory actions on every individual log:**
  - **View Log** — Readable modal showing original event details, source Logset, Event ID, timestamp, raw log, and normalized log.
  - **Inspect Finding** — 4-section drawer:
    - **A. Detection Evidence** (Security Finding ID, classification, detection source, ML prediction, anomaly score, evaluation status, raw event).
    - **B. Correlation Evidence** (Case ID, linked findings count, matched attributes, timeline).
    - **C. Risk Assessment** (Qualitative risk level, explanation, factors, priority, missing information).
    - **D. Source Traceability & Actions** (Original Logset, source module, Analysis Job ID, Event ID, Security Finding ID, Threat Intelligence IOC handoff, Create Incident).
- **View Case Drawer:** Full correlation explanation, uncertainty notes, IOC selection for **Threat Intelligence** handoff, and **Create Incident from Case** modal.

## 4. Pending Schema Dependencies (Not Modified Without Owner Approval)

| Capability | Missing Schema Field | Current Honest Behavior |
|---|---|---|
| Persisted Case / Finding Triage Status (`New → Acknowledged → Investigating → Escalated / Resolved / False Positive`) | `review_status` column on `detection_findings` (or a dedicated `detection_cases` table) | Shown as `Unpersisted` / `Open Cases: N/A`; no fake status-update buttons are rendered. |
| Analyst Notes Persistence | `analyst_notes` column | Not implemented without approved migration. |
| Asset Criticality / Exposure | Asset inventory table / columns | Explicitly listed under `missing_information` in every risk assessment. |

## 5. Verification Results

- **Backend `pytest`:** **28/28 passed** (`16.48s`) — includes `test_cross_logset_correlation_and_logset_groups` verifying cross-logset correlation, `CASE-*` IDs, `contributing_logsets`, `correlation_evidence`, `source_traceability`, and strict user isolation.
- **Frontend `vitest`:** **29/29 passed** (`10/10` test files, `6.32s`).
- **Frontend `vite build`:** **Passed** (`✓ built in 12.58s`).
- **Live Chrome automation:** Not executed in this session because Chrome remote debugging (`DevToolsActivePort`) is not enabled on the host environment.

## 6. Known Limitations

- Correlation runs deterministically in memory over the authenticated user's persisted `detection_findings`, `log_events`, and `analysis_jobs` — no duplicate event table is created.
- Case status changes and analyst notes require owner approval for a database migration before enabling write endpoints.
