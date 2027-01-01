# Cyber Black Sentinel – Complete Log Analysis Fix & Validation Report

**Date:** 2026-12-27  
**Status:** Completed (Pending Project-Owner Approval)

---

## 1. Initial Audit & Root Causes Resolved

1. **Upload Extension Policy:** Reconciled back to **`JSON, JSONL, LOG and TXT`** (`.json`, `.jsonl`, `.log`, `.txt`), with **`.csv` strictly blocked** in both frontend and Flask backend (including CSV-formatted content disguised as `.txt` or `.log`). Historical CSV jobs, events, findings, and reports remain untouched.
2. **ML Artifact Verification (`ml/artifacts/model_metadata.json`):**
   - `windows_event_jsonl`: Isolation Forest v1.0.0, **17 features** (`p05=0.0`, `p01=-0.083333`). Verified intact.
   - `zeek_jsonl`: Isolation Forest v1.0.0, **19 features** (`p05=5.88e-18`, `p01=-0.064789`). Verified intact.
   - `linux_auditd`: Intentionally `Model Unavailable` (`anomaly_score=None`); zero fake scores generated.
3. **Linux `auditd` Parser & Field Extraction (`ml/preprocessing/parsers/linux_auditd_parser.py`):**
   - Extracts `event_type`, `event_id` (audit serial), `event_timestamp`, `host`/`hostname`/`node`, `source_ip` (`addr`/`src`/`saddr`/`rhost`), `destination_ip` (`dst`/`daddr`/`dest`/`dst_ip`), `destination_port`, `protocol`, `username` (`acct`/`uid`/`auid`), `process_name` (`exe`/`comm`), `command_line`, and `extra` (`res`, `success`, `op`, `uid`, `auid`, `pid`, `ppid`, `exit`, `syscall`, `terminal`).
   - Preserves original raw event and does not fabricate missing values.
4. **Rule-Based & Stateful Detection (`backend/app/services/detection_service.py`):**
   - Supports top-level fields + dotted `extra.*` keys (`extra.res`, `extra.success`, `extra.op`).
   - Single-event rules (preserve Windows/Zeek `CBS-SIGMA-001`–`004` untouched):
     - `CBS-AUDITD-001`: Isolated failed `USER_AUTH` → `Low`, **`Needs Review`**.
     - `CBS-AUDITD-002`: Privileged (`root`, `0`, `admin`, `administrator`) failed `USER_AUTH` → `Medium`, **`Needs Review`**.
     - `CBS-AUDITD-003`: Invalid/unknown user (`extra.op|contains: "invalid"`) → `Medium`, **`Needs Review`**.
   - Stateful sequence detection (strict `(source_ip, username)` grouping, missing identities excluded, **duplicate events deduplicated** by `(event_id, epoch, source_ip, username, outcome)`):
     - `CBS-AUTH-SEQ-001`: **5+ failed `USER_AUTH` attempts within 5 minutes (300s)** → **`Suspicious`**, `Medium` (or `High` for privileged account).
     - `CBS-AUTH-SEQ-002`: **3+ failed `USER_AUTH` attempts followed by success within 10 minutes (600s)** → **`Suspicious`**, `High`.
     - `CBS-AUTH-SEQ-003`: Same-IP multi-user authentication spray (3+ failures across 2+ distinct usernames within 30 minutes) → **`Suspicious`**, `High`.
5. **Severity Display Fix (`frontend/src/components/log-analysis/AnalysedLogsTable.jsx`):**
   - Records marked **`Not Fully Evaluated`** with default `informational` severity now render **`Unassessed`** in the UI so analysts are not misled into thinking an un-evaluated event is low risk. Actual DB values and constraints remain unchanged.
6. **Single `Inspect` Action in Security Findings (`frontend/src/components/log-analysis/SecurityFindingsPanel.jsx`):**
   - Removed the duplicate **`View`** button & modal so every finding row exposes exactly **one `Inspect` action** opening the 4-section Finding Inspection Drawer (`Detection Evidence`, `Original Event`, `Normalized Event`, `Investigation Context`).
   - Bottom IOC checkbox grid remains removed.
   - `LogAnalysisPage.jsx` preserves all **5 tabs** (`Overview`, `Upload Logs`, `Analysed Logs`, `Security Findings`, `Analysis History`), with `Upload Security Logs` removed from `Overview` as requested.

---

## 2. Automated Verification Results

| Suite | Result | Notes |
|---|---|---|
| **Backend `pytest`** | **30 passed** (`9.15s`) | Covers Windows, Zeek, Linux `auditd` (isolated failure, 5-failure/5m burst, 3-failure+success/10m, duplicate dedupe, different IPs/users, missing IP, invalid result, invalid op, spray), JSON/JSONL/LOG/TXT allowed, CSV & disguised CSV blocked (`400`), exports, and user isolation. |
| **Frontend `vitest`** | **29 passed** (`10/10` files, `6.42s`) | Verifies client validation (`JSON`, `JSONL`, `LOG`, `TXT` allowed; `CSV` rejected), handoffs, and PDF downloads. |
| **Frontend `vite build`** | **Passed** (`✓ built in 18.14s`) | Production bundle built cleanly (`dist/assets/index-BgKObLbz.js`). |

---

## 3. Files Modified

- `backend/app/config.py`
- `backend/app/services/log_service.py`
- `backend/app/services/detection_service.py`
- `ml/preprocessing/parsers/linux_auditd_parser.py`
- `frontend/src/services/logAnalysisService.js`
- `frontend/src/components/log-analysis/LogUploadPanel.jsx`
- `frontend/src/components/log-analysis/AnalysisOverviewPanel.jsx`
- `frontend/src/components/log-analysis/AnalysedLogsTable.jsx`
- `frontend/src/components/log-analysis/SecurityFindingsPanel.jsx`
- `backend/tests/test_csv_upload_disabled.py`
- `backend/tests/test_linux_auditd_detection.py`
- `frontend/src/services/__tests__/logAnalysisService.test.js`
- `docs/implementation/PHASE_STATUS.md`

---

## 4. Remaining Limitations / Blockers

- **No Linux `auditd` ML model:** `ML Prediction` accurately displays `Model Unavailable` and `Anomaly Score` displays `—`. No fake scores are generated.
- **No live Chrome DevTools automation:** Chrome remote debugging (`DevToolsActivePort`) is not enabled in this host environment, so live Chrome interactive clicks & screenshots were not executed automatically.
- **Database / RLS:** Zero schema changes, migrations, or RLS changes made. Historical CSV analysis jobs remain accessible.
