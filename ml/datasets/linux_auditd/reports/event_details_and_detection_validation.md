# Event Details Visibility & Detection Correlation Validation Report

**Date:** 2027-01-01
**Safeguards preserved:** Zero correlation threshold changes, zero ML artifact/threshold changes, zero DB schema or RLS changes, zero historical event deletions, zero modifications to `Cyber Black LogX`.

---

## 1. Root Cause of `Event` Column Displaying `—`

In `ml/preprocessing/parsers/windows_parser.py`:
```python
rec["event_type"] = _first_present(obj, "EventType", "Task", "Level")
```
The 72 JSONL records in `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` provide `EventID` (`4624` / `4625`), **not** `EventType`, `Task`, or `Level`, so `event_type` was stored as `None` and the table rendered `—`.

### Files Changed
1. **`ml/preprocessing/parsers/windows_parser.py`:** Maps documented Windows Security `EventID`s (`4624` → `Successful Logon`, `4625` → `Failed Logon`, `4634` → `Logoff`, `4647` → `User Initiated Logoff`, `4648` → `Explicit Credential Logon`, `4688` → `Process Creation`) when `EventType`/`Task`/`Level` are absent. Does not invent an event type when `EventID` is missing.
2. **`frontend/src/components/log-analysis/AnalysedLogsTable.jsx`:** Added `formatEventLabel(ev)` so **both** new uploads and already-persisted historical jobs immediately render `Successful Logon` / `Failed Logon`.
3. **`frontend/src/components/log-analysis/EventDetailDrawer.jsx`:** Now resolves and displays `Event Type` (`Successful Logon` / `Failed Logon`), `Auth Type / Op`, `Logon Type`, `Auth Orientation`, and `Auth Outcome` directly from `raw_event` / `extra`, alongside the separate **Supplementary ML Evidence** panel (`PU-Bagging Random Forest v1.0.0`).

---

## 2. Why All 72 Records Are Mathematically `Normal` (Exact Distribution)

Evaluated directly on `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` (`72` records, `18` unique source IPs, `8` unique usernames, `27` × `4625` failures, `45` × `4624` successes):

| Rule | Exact Threshold | Observed Maximum in 72-Record Fixture | Matches |
| --- | --- | --- | :---: |
| **`CBS-AUTH-SEQ-001`** | `>= 5` failures in `300s`, grouped by `(source_ip, username)` | Max failures per `(source_ip, username)` = **`3`** (`< 5`) | **0** |
| **`CBS-AUTH-SEQ-002`** | `>= 3` prior failures followed by `4624` in `600s`, grouped by `(source_ip, username)` | Sequence span = **`909.0s`** (`> 600s`) | **0** |
| **`CBS-AUTH-SEQ-003`** | `>= 3` failures across `>= 2` distinct usernames in `1800s`, grouped by `source_ip` | Max distinct failed usernames per IP = **`1`** (`< 2`) | **0** |

Every sample pair with 3 failures (e.g., `('181.121.169.11', 'alice')`, `('35.210.115.3', 'charlie')`, `('162.243.220.83', 'svc_backup')`, `('222.124.14.234', 'opsadmin')`, `('77.239.124.216', 'alice')`) spans `909.0s` (exceeding the `600s` window) and targets only `1` username (below the `2`-username spray threshold).

---

## 3. Detection Column Semantics

In `AnalysedLogsTable.jsx`, the **Detection** column displays **event detection severity** (`Critical`, `High`, `Medium`, `Low`), **not** the supplementary PU-RF model tier (`MEDIUM`/`HIGH`) and **not** the Threat Intelligence status (`HIGH`/`MEDIUM`/`LOW`/`UNKNOWN`). Normal events with zero rule matches display `Low`.

---

## 4. Verification Results

- **Backend pytest (`backend\.venv\Scripts\python.exe -m pytest -q`):** **`82 passed in 24.27s`**
- **Frontend Vitest:** **`12 / 12` test files (`34 / 34` tests passed in `2.49s`)**
- **Frontend Vite production build:** **`dist/` built cleanly in `11.07s`** (`index-DQdMoUiG.js` `194.85 kB`)
- **Remaining Limitation:** Live browser verification against an authenticated Supabase session was not executed in this turn.
