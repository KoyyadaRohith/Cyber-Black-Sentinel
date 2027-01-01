# Final Threat Detection Pipeline Validation Report

**Date:** 2027-01-01
**Safeguards preserved:** Zero DB schema migrations, zero RLS changes, zero modifications to production ML artifacts or `RiskAssessmentEngine v2.0.0`, zero modifications to `Cyber Black LogX`, zero deletions of historical data, zero threshold manipulation.

---

## 1. Root Causes Fixed

1. **Silent frontend API error swallowing (`AnalysedLogsTable.jsx`):**
   - Replaced silent `catch { setEvents([]); }` and `catch { setJobCounts(...); }` with explicit `eventsError` and `statsError` states.
   - Displays a clear red error panel with HTTP status/message, requested endpoint (`GET /api/v1/log-analysis/jobs/<job_id>/events`), and a **Retry** button.
   - Shows `—` instead of fake `0` counts on the `Suspicious` / `Normal` cards when the API request fails.
   - Keeps *"No parsed log records match the current search or filter."* strictly for successful `0`-row responses.
2. **Noncanonical authentication feature mapping (`backend/app/services/logx_threat_detection/service.py`):**
   - Added `_WINDOWS_LOGON_TYPE_MAP` mapping documented Windows numeric codes (`"2"` → `"Interactive"`, `"3"` → `"Network"`, `"4"` → `"Batch"`, `"5"` → `"Service"`, `"7"` → `"Unlock"`, `"8"` → `"NetworkCleartext"`, `"9"` → `"NewCredentials"`, `"10"` → `"RemoteInteractive"`, `"11"` → `"CachedInteractive"`).
   - Added `_CANONICAL_ORIENTATIONS` (`LogOn`, `LogOff`, `TGS`, `TGT`, `AuthMap`, `ScreenLock`, `ScreenUnlock`) — **never** passes `"inbound"` as `LogOn`; derives `LogOn` from `EventID` `4624`/`4625`/`4648` and `LogOff` from `4634`/`4647`.
   - Normalized `success_or_failure` strictly to `"Success"` or `"Fail"`.
   - Preserves refusal to fabricate `auth_type` / `logon_type` (Linux `auditd` still returns `None`).
3. **Upload pipeline wired to `pu_bagging_random_forest v1.0.0` (`backend/app/services/log_service.py`):**
   - `LogService.process_upload()` now runs `LogXThreatDetectionService.run_on_records()` on compatible `windows_event_jsonl` records as the **primary** model-driven classifier (`rf_tier in ("MEDIUM", "HIGH")` → `Suspicious`, `LOW` → `Normal`, `INVALID` / error → `None` + `ml_inference_failed`).
   - Persists `primary_model_name`, `primary_model_version`, `rf_score`, `rf_tier`, `applied_threshold` (`0.5`), and `inference_timestamp` in `normalised_event`.
   - Isolation Forest remains supplementary and does **not** overwrite the primary LogX model classification.

---

## 2. 72-Record Fixture Regression Results (`Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log`)

*Executed in-memory via `create_app('testing')` + `LogService.process_upload()` — fixture only, not ground-truth ML accuracy.*

| Metric | Observed Value |
| --- | --- |
| `processing_status` | `completed` |
| `detected_format` | `windows_event_jsonl` |
| `total_events` / persisted `log_events` | **`72` / `72`** |
| Canonical `auth_type` | `{'NTLM': 72}` |
| Canonical `logon_type` | `{'Network': 72}` *(mapped from `3`)* |
| Canonical `auth_orientation` | `{'LogOn': 72}` *(derived from `4624`/`4625`, never `'inbound'`)* |
| Canonical `success_or_failure` | `{'Fail': 27, 'Success': 45}` |
| Final `detection_classification` | **`{'Suspicious': 72}`** (`Normal: 0`, `Unprocessed: 0`) |
| `rf_tier` breakdown | `{'MEDIUM': 54, 'HIGH': 18}` |
| `rf_score` distribution | **`min = 0.7400`**, **`median = 0.8486`**, **`max = 0.9621`** |
| Sample persisted metadata (`ev[0]`) | `PU-Bagging Random Forest v1.0.0`, `rf_score=0.740021`, `rf_tier=MEDIUM`, `threshold=0.5`, `Suspicious`, `ml_anomaly`, `severity=high` |

### Why All 72 Records Genuinely Scored `Suspicious` (`>= 0.74`)
Per `ml/artifacts/logx_threat_detection/pu_bagging_random_forest_v1.0.0_metadata.json`:
> **`"Known-positive training/evaluation records are 100% NTLM (auth_type_NTLM)."`**

Because **100% (`72 / 72`)** of the records in the v2 test logset use `auth_type=NTLM`, `logon_type=Network`, `auth_orientation=LogOn`, and non-machine user accounts (`is_machine_account_src=0`), every single event falls inside the exact subspace that `pu_bagging_random_forest v1.0.0` learned as positive. That is **expected distribution shift / training-bias behavior** — thresholds (`0.5` / `0.9`) were **not** manipulated.

---

## 3. Threat Intelligence Separation

- VirusTotal v3 (`GET /api/v3/ip_addresses/{ip}`) and AbuseIPDB v2 (`GET /api/v2/check`) remain completely separate from ML detection (`compute_threat_intel_status()`, `sentinel_ti_status_v1`).
- Live verification of all **18** unique IPv4 addresses already completed cleanly (`18/18 COMPLETED`, `HIGH: 13 | MEDIUM: 4 | LOW: 0 | UNKNOWN: 1`) in `screenshot_ip_live_intelligence_report.md` and was **not** unnecessarily repeated.

---

## 4. Automated Test & Build Verification (vs. Live Application)

- **Automated — Backend pytest:** **`71 passed in 24.06s`**
- **Automated — Frontend Vitest:** **`12 / 12` test files (`34 / 34` tests passed in `3.90s`)**
- **Automated — Frontend production build:** **`vite build` succeeded in `11.36s`** (`dist/assets/index-IMXSw4Mq.js` `194.85 kB`)
- **Live Browser / Supabase Check (Remaining Limitation):** Because `SUPABASE_SERVICE_ROLE_KEY` is not set in `backend/.env` and live browser session interaction was not run in this turn, verify the updated `AnalysedLogsTable.jsx` error/retry banner and newly uploaded `log_events` directly in your authenticated browser session.

---

**STOP — Detection pipeline corrected and validated. Waiting for your approval before any further changes or dataset phases.**
