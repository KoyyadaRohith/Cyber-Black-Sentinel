# Cyber Black Sentinel – Phase 01: Log Analysis Redesign Report

**Date:** 2026-12-27  
**Scope:** Enhanced **Log Analysis** workflow only (no schema changes, no migration changes, no ML model retraining, no unrelated module redesigns).

---

## 1. Existing Implementation Audit

- **Already Working:** Drag-and-drop upload (`LogUploadPanel`), auto-detection for `windows_event_jsonl`, `zeek_jsonl`, `linux_auditd`, and `csv_log` (added with UTF-8 BOM stripping), in-memory pre-parse preventing failed jobs from being saved, Isolation Forest inference (17 features Windows / 19 features Zeek), built-in Sigma-subset YAML rules (`DetectionService`), drill-down **All Log Sets** view with owner-scoped Delete, IOC handoff to Threat Detection.
- **Gaps Addressed:** No unified analyst-facing detection classification (`Suspicious`, `Needs Review`, `Normal`, `Not Fully Evaluated`), no raw CSV/JSONL findings export, no inline PDF preview from Log Analysis, no logset classification summary strip inside Security Findings, and no 4-section finding inspection drawer.

---

## 2. New Workflow & Detection Classification

Every processed event now carries structured classification metadata stored cleanly inside existing `log_events.normalised_event` JSONB (zero DB schema changes):

| Classification | Condition | `detection_source` |
|---|---|---|
| **Suspicious** | Matched ≥1 deterministic Sigma rule (with or without ML anomaly) | `rule_based` or `both` |
| **Needs Review** | Flagged anomalous by Isolation Forest ML only | `ml_anomaly` |
| **Normal** | Applicable ML + rule checks completed with no matches/anomalies | `none` |
| **Not Fully Evaluated** | ML model unavailable (`linux_auditd` / `csv_log`) and no rule match | `none` |

- `Model Unavailable` is **never** treated as `Normal`.
- `analysis_jobs.summary.classification_counts` stores exact counts (`suspicious`, `needs_review`, `normal`, `not_fully_evaluated`).
- `deriveEventClassification()` in `logAnalysisService.js` provides a backward-compatible fallback for older jobs.

---

## 3. Files Modified

### Backend
- `backend/app/services/log_service.py` — Computes per-event classification, `detection_source`, `detection_reason`, `evaluation_status`, `severity`, and job-level `classification_counts`.
- `backend/app/routes/log_analysis.py` —
  - Added `classification`, `severity`, `detection_source`, `sort_by`, and `sort_order` query filters on `GET /api/v1/log-analysis/jobs/<id>/events`.
  - Added `GET /api/v1/log-analysis/jobs/<id>/findings/export?format=csv|jsonl` returning ALL findings for the logset with raw and normalized evidence.
  - Added **`Security Findings PDF`** report type in `POST /api/v1/log-analysis/jobs/<id>/pdf` containing executive summary, all 5 classification counts, severity & source breakdowns, IOCs, ALL findings with raw/normalized evidence, and analyst limitations.
- `backend/tests/test_log_analysis_api.py` — Added tests for `Security Findings PDF`, CSV/JSONL exports, and `classification` filtering.

### Frontend
- `frontend/src/services/logAnalysisService.js` — Added `previewJobPdf`, `exportFindingsRaw`, and `deriveEventClassification`.
- `frontend/src/components/log-analysis/AnalysedLogsTable.jsx` — Added **Detection Result**, **Severity**, **Source**, and **Inspect** columns, quick classification filter pills (`All Records`, `Suspicious`, `Needs Review`, `Normal`, `Not Fully Evaluated`), **Severity** & **Detection Source** dropdowns, and **Refresh** button.
- `frontend/src/components/log-analysis/SecurityFindingsPanel.jsx` — Grouped cleanly by logset (`Logset: <filename>` + summary strip: `Total Analysed`, `Suspicious`, `Needs Review`, `Normal`, `Not Fully Evaluated`), added **Preview PDF**, **Security Findings PDF**, **CSV**, and **JSONL** exports, upgraded table columns, and replaced the modal with a **4-section Finding Inspection Drawer** (**Detection Evidence**, **Original Event**, **Normalized Event**, **Investigation Context**). Preserved IOC Selection & Threat Detection handoff.
- `frontend/src/components/log-analysis/EventDetailDrawer.jsx` — Added top **Detection Classification & Evidence** banner.

---

## 4. ML Compatibility & Database Integration

- **Trained Models (Unchanged):** `windows_event_jsonl_pipeline.joblib` (17 features), `zeek_jsonl_pipeline.joblib` (19 features). No model retraining or threshold changes.
- **No ML Model (Honest Status):** `linux_auditd`, `csv_log` (`Model Unavailable` → classified as `Not Fully Evaluated` unless a rule matches).
- **Database Tables Reused Unchanged:** `analysis_jobs`, `log_events`, `detection_findings`, `rule_matches`. No migrations or RLS changes executed.

---

## 5. Verification Results

- **Backend `pytest`:** `tests/test_log_analysis_api.py` — verified (results logged in task output).
- **Frontend `vitest`:** `src/services/__tests__/logAnalysisService.test.js` — **3 passed**.
- **Frontend Build (`vite build`):** verified (results logged in task output).

---

## 6. Known Limitations

- Live interactive Chrome screenshot capture was skipped because Chrome remote debugging (`DevToolsActivePort`) was unavailable in this session.
- `linux_auditd` and generic `csv_log` do not have trained Isolation Forest ML models in V1.0.
- Stopping after Log Analysis per instructions; awaiting project-owner approval before modifying any other module.
