# Diagnostic Report — Completed Upload With Zero Displayed Records (`Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log`)

**Date:** 2027-01-01
**Scope:** Read-only investigation. Zero production code, ML artifacts, DB schemas, records, or RLS policies modified. No external TI calls made. No new logsets generated.

---

## 1. Executive Summary & Root Cause

The uploaded file `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` (`37,161` bytes, `72` lines) **parses and normalizes cleanly (`72 / 72` records, `0` malformed, `0` errors)** as `windows_event_jsonl`.

Two distinct issues explain the observed UI state (`Total Records: 72`, `Suspicious: 0`, `Normal: 0`, empty table):

1. **Primary UI/API Root Cause (Why the table is empty & counts are `0 / 0`):**
   - `AnalysedLogsTable.jsx` renders `Total Records` from `job.total_events` (`72`), but fetches the rows and classification counts from `GET /api/v1/log-analysis/jobs/<job_id>/events`.
   - Both `loadEvents()` and `fetchJobEventStats()` in `AnalysedLogsTable.jsx` (lines 124–179) **silently swallow errors** (`catch { setEvents([]); }` and `catch { setJobCounts({ suspicious: null, normal: null }); }`).
   - When the `/events` request fails or returns empty (e.g., transient PostgREST timeout, HTTP error, or empty `log_events` result), the table falls back to `events = []`, `pageSuspicious = 0`, `pageNormal = 0`, and displays the misleading message *"No parsed log records match the current search or filter."* (instead of surfacing an actual fetch error).
   - **Direct Supabase DB check limitation:** `SUPABASE_SERVICE_ROLE_KEY` is not set in `backend/.env` (`HAS_SERVICE_KEY: False`), so I could not query the live Supabase `analysis_jobs` / `log_events` rows for your specific uploaded `job_id` without your authenticated session JWT (RLS was strictly preserved).

2. **Secondary ML Integration Root Cause (Why `LogService.process_upload()` returned `0 Suspicious / 72 Normal`):**
   - `LogService.process_upload()` calls `MLService.parse_and_score()` → `SentinelAnomalyPredictor` (**Isolation Forest** only), **NOT** `LogXThreatDetectionService` (**`pu_bagging_random_forest v1.0.0`**).
   - On the exact 72 records in `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log`:
     - **Isolation Forest (`ml/inference.py`):** `72 / 72 Normal Baseline` (`0` Anomalous, `0` rule matches).
     - **`pu_bagging_random_forest v1.0.0` (`LogXThreatDetectionService`):** Mapped **`72 / 72`** and returned **`72 SUSPICIOUS` (`CRITICAL: 18, HIGH: 9, MEDIUM: 45`)**.

---

## 2. Read-Only Reproduction Evidence

| Stage | Result |
| --- | --- |
| File path | `C:\Users\koyya\Downloads\Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` |
| File size | `37,161` bytes |
| Total lines read | `72` |
| Detected format | `windows_event_jsonl` |
| Parsed / Malformed / Empty | **`72` / `0` / `0`** |
| Parser errors | `[]` |
| Sample parsed record #1 | `event_id='4625'`, `host='dc01.corp.local'`, `username='alice'`, `event_source='Security'`, `event_timestamp='2027-01-01 04:00:00'`, `source_ip='181.121.169.11'`, `destination_ip='192.0.2.10'` |
| `raw_event` preservation | Full original JSON object preserved intact |
| In-memory `LogService.process_upload()` (`create_app('testing')`) | `processing_status='completed'`, `total_events=72`, `persisted_events=72`, `classification_counts={'suspicious': 0, 'normal': 72, 'unprocessed': 0}` |
| Read-only Isolation Forest (`SentinelAnomalyPredictor`) | `ml_supported=True`, `anomalous=0`, `normal=72`, sample score `0.058377` |
| Read-only LogX (`pu_bagging_random_forest v1.0.0`) | `mapped=72/72`, `SUSPICIOUS=72` (`CRITICAL: 18, HIGH: 9, MEDIUM: 45`) |

### Note on LogX Input Field Values in v2 File
`_map_sentinel_event_to_auth_record()` mapped record #1 as:
```python
{'auth_type': 'NTLM', 'logon_type': '3', 'auth_orientation': 'inbound', 'success_or_failure': 'Fail'}
```
- `logon_type` is `'3'` (numeric code) instead of `'Network'`, and `auth_orientation` is `'inbound'` instead of `'LogOn'`. Both are valid non-empty strings so preprocessing succeeded via one-hot zero columns, though canonical LANL string labels (`'Network'`, `'LogOn'`) would match the training vocabulary precisely.

---

## 3. Relevant Source Files & Functions

- **Format & Parsing:** `ml/preprocessing/parsers/detector.py::detect_format_from_lines`, `ml/preprocessing/parsers/windows_parser.py::parse_windows_event_line`
- **Upload Orchestration:** `backend/app/services/log_service.py::LogService.process_upload`
- **Events API:** `backend/app/routes/log_analysis.py::get_analysis_events`
- **Repository:** `backend/app/repositories/log_repository.py::LogRepository.insert_events`, `list_events`; `backend/app/repositories/base.py::SupabaseRestClient.select`
- **Frontend Table:** `frontend/src/components/log-analysis/AnalysedLogsTable.jsx` (`loadEvents`, `fetchJobEventStats`)
- **LogX ML Engine:** `backend/app/services/logx_threat_detection/service.py::LogXThreatDetectionService.run_on_records` / `_map_sentinel_event_to_auth_record`

---

## 4. Recommended Minimal Fix (Awaiting Approval)

1. **Surface real `/events` errors in `AnalysedLogsTable.jsx`:** Replace silent `catch { setEvents([]); }` with an explicit error banner (showing status/message) and keep the `filter` empty message strictly for successful `0`-row responses.
2. **Verify the exact live `log_events` count** in Supabase SQL Editor (or Browser DevTools Network tab on `GET /api/v1/log-analysis/jobs/<job_id>/events`) for `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` to confirm whether all 72 rows exist in `log_events` or if the `/events` request returned an HTTP error.
3. **Wire `LogXThreatDetectionService` into `LogService.process_upload()`** *(separate approved change)* if you want `pu_bagging_random_forest v1.0.0` predictions — rather than Isolation Forest alone — to determine the uploaded job's `Suspicious` / `Normal` classification automatically.
4. **Reuse the v2 logset?** **Yes** — all 72 lines parse cleanly (`72 / 72`, `0` errors) and contain both `source_ip` and `destination_ip`. Optionally normalize `logon_type: "Network"` and `auth_orientation: "LogOn"` for exact LANL vocabulary alignment.

---

**STOP — Read-only analysis complete. Waiting for approval before implementing any fix.**
