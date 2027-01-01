# Threat Detection & Threat Intelligence Test Results

**Date:** 2027-01-01

---

## 1. Automated Tests (Mocked / Unit / Regression)

- **Backend pytest suite (`backend\.venv\Scripts\python.exe -m pytest -q`):** **`71 passed in 28.52s`** (includes 7 new mocked unit tests in `test_ti_status_policy.py` covering `HIGH` via AbuseIPDB `>=75`, `HIGH` via VT ratio `>=10%` excluding timeouts, `MEDIUM`, `LOW` requiring both providers fresh & valid, single-provider outage -> `UNKNOWN`, both down -> `UNKNOWN`, stale VT -> `UNKNOWN`).
- **Previously verified suites in this session:**
  - `test_two_category_classification.py` (rule match, normal completion, ML suspicious, ML normal, Linux `auditd` skipping incompatible Windows ML, legacy normalization, ML failure isolation, unsupported format isolation, 57-record fixture `36 Suspicious / 21 Normal / 0 Other`).
  - `test_auditd_destination_ip.py` (5 tests: `addr` never copied to `destination_ip`, monitored-host metadata, exact `(event_timestamp, event_id)` correlation, valid `ses` correlation ignoring `4294967295`, invalid IP rejection).
  - Frontend Vitest: **`12 / 12` test files (`34 / 34` tests passed)**.
  - Frontend Vite production build: **`dist/` built cleanly in `10.22s`**.

## 2. Live External API Verification (Distinct from Mocked Tests)

- **Single benign IP verified live:** `8.8.8.8`
  - VirusTotal API v3 (`GET /api/v3/ip_addresses/8.8.8.8`): **`COMPLETED`** — `0` malicious, `0` suspicious, `58` harmless, `34` undetected, `0` timeout (`92` engines), `last_analysis_date=2026-12-31T21:52:40+00:00`.
  - AbuseIPDB API v2 (`GET /api/v2/check?ipAddress=8.8.8.8&maxAgeInDays=30`): **`COMPLETED`** — score `0%`, `113` reports, `is_public=true`, `is_whitelisted=true`, `last_reported_at=2027-01-01T05:02:06+00:00`.
  - Combined `compute_threat_intel_status()`: **`LOW`** (`vt_malicious_ratio=0.0`, `vt_stale=false`).

## 3. Remaining Limitations

- Live end-to-end browser upload UI verification against a running Flask + Supabase server was **not** performed in this turn.
- Automated `test_ti_status_policy.py` tests use **mocked** provider dicts; only `8.8.8.8` was queried live to preserve API quotas and avoid submitting sensitive IoCs.
- Linux `auditd` remains **incompatible** with `pu_bagging_random_forest v1.0.0` (missing native `auth_type` and `logon_type`).
