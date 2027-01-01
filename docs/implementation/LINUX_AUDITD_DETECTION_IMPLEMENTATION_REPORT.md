# Cyber Black Sentinel – Linux auditd Detection Implementation Report

**Date:** 2026-12-27  
**Status:** Completed (Pending Project-Owner Approval)

---

## 1. Summary of Changes

Implemented all three approved fixes from `docs/quality/LINUX_AUDITD_DETECTION_AUDIT.md` with **zero** database schema, migration, RLS, or ML model changes:

1. **Extended `DetectionService` Field Extraction** (`backend/app/services/detection_service.py`)
   - Added `event_type`, `username`, `source_ip`, `extra.res`, `extra.success`, and `extra.op` to `SUPPORTED_SIGMA_FEATURES["fields"]`.
   - Added `_get_record_field(rec, field_name)` supporting safe dotted `extra.*` lookups.
   - Preserved full compatibility with existing Windows and Zeek rules (`CBS-SIGMA-001`–`004`).

2. **Added Deterministic Linux `auditd` Rules** (`backend/app/services/detection_service.py`)
   | Rule ID | Title | Match Criteria | Severity | Classification |
   |---|---|---|---|---|
   | `CBS-AUDITD-001` | Linux Auditd Failed Authentication Attempt | `event_source=linux_auditd`, `event_type=USER_AUTH`, `extra.res=failed` | `Low` | `Needs Review` |
   | `CBS-AUDITD-002` | Linux Auditd Privileged Account Authentication Failure | Same + `username in [root, 0, admin]` | `Medium` | `Needs Review` |
   | `CBS-AUDITD-003` | Linux Auditd Invalid or Unknown User Authentication | `event_source=linux_auditd`, `event_type=USER_AUTH`, `extra.op\|contains="invalid"` | `Medium` | `Needs Review` |

   - An isolated failed login is classified as **`Needs Review`**, **not** `Suspicious`.

3. **Added Stateful Authentication Sequence Detector** (`DetectionService.evaluate_stateful_auth_patterns`)
   - **Thresholds:**
     - `AUTH_FAILURE_BURST_THRESHOLD = 3` failed attempts
     - `AUTH_WINDOW_SECONDS = 300` (5-minute rolling window)
   - **Grouping:** Strict normalized `(source_ip, username)` tuple. Records missing `source_ip` or `username` are **excluded** from stateful grouping so unrelated events are never merged.
   - **Patterns:**
     | Rule ID | Pattern | Severity | Classification |
     |---|---|---|---|
     | `CBS-AUTH-SEQ-001` | Repeated Failed Authentication Attempts (`>= 3` within 300s) | `High` (privileged user) / `Medium` (standard user) | `Suspicious` |
     | `CBS-AUTH-SEQ-002` | Failed Authentication Followed by Successful Login (within 300s) | `High` | `Suspicious` |
   - **Evidence captured:** `pattern_type`, `source_ip`, `username`, `attempt_count`, `threshold`/`failed_attempt_count`, `window_seconds`, `related_event_ids`, `first_seen`, `last_seen`, and plain-English `reason`.

4. **Classification Integration in `LogService`** (`backend/app/services/log_service.py`)
   - Respects rule `recommended_classification`: assigns `Suspicious` if any matched rule is `Suspicious` (preserving Windows/Zeek behavior), or `Needs Review` when all matched rules are `Needs Review` (isolated failures).
   - Stores rule `reason` in both `normalised_event.detection_reason` and `detection_findings.description`.
   - `ML Prediction` remains **`Model Unavailable`** and `anomaly_score` remains **`None`** (`—`) for `linux_auditd`.

---

## 2. Test Results

**New test suite:** `backend/tests/test_linux_auditd_detection.py` (`test_linux_auditd_all_9_scenarios`)

| # | Scenario | Expected | Verified |
|---|---|---|---|
| 1 | Isolated failed login (`alice`, `198.51.100.10`) | `Needs Review` (`rule_based`), NOT `Suspicious` | Passed |
| 2 | Repeated failed logins (3x `root` from `203.0.113.50`) | `Suspicious` (`CBS-AUTH-SEQ-001`, `attempt_count=3`) | Passed |
| 3 | Failed login followed by successful login | `Suspicious` (`CBS-AUTH-SEQ-002`, `High`) | Passed |
| 4 | Successful login without prior failures | 0 rule matches, `Not Fully Evaluated`, `informational` | Passed |
| 5 | Failed logins from different source IPs | `Needs Review` only; no `CBS-AUTH-SEQ-001` | Passed |
| 6 | Failed logins with different usernames | No `CBS-AUTH-SEQ-001` | Passed |
| 7 | Missing source IP | Excluded from burst grouping; no `CBS-AUTH-SEQ-001` | Passed |
| 8 | Missing username (`acct` omitted) | Handled safely; no `CBS-AUTH-SEQ-001` | Passed |
| 9 | Invalid/unknown `res=unknown_status` | 0 rule matches, `Not Fully Evaluated` | Passed |

**Full Regression:**
- **Backend `pytest`:** `30 passed` in `9.56s` (exit code `0`)
- **Frontend `vitest`:** `29 passed` (`10/10` test files, `5.99s`)
- **Frontend `vite build`:** Passed (`✓ built in 18.11s`)

---

## 3. Limitations & Non-Changes

- **ML Model:** No Linux `auditd` ML model was trained or modified; `linux_auditd` records continue to show `Model Unavailable` and `—` anomaly score.
- **Public IPs:** Public IP addresses alone are never classified as `Suspicious`.
- **Existing 30-record test file (`Cyber_Black_Sentinel_Public_IP_Audit_Test.log`):** Because every row in that file uses a distinct `source_ip` and `username`, burst rules (`CBS-AUTH-SEQ-001` / `002`) intentionally do not fire on it; isolated `res=failed` lines will show `Needs Review` when re-analysed.
- **Database / RLS:** Zero schema changes, migrations, or policy changes.
