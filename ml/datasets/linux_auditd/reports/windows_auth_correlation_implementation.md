# Windows Authentication Correlation Implementation Report

**Date:** 2027-01-01
**Safeguards preserved:** Zero ML retraining, zero model threshold changes, zero DB schema migrations, zero RLS changes, zero modifications to `CBS-AUDITD-001/002/003`, zero modifications to `Cyber Black LogX`, zero historical data deletions.

---

## 1. Files Modified

1. **`backend/app/services/detection_service.py`:**
   - Added `_classify_auth_event()` separating `('linux_auditd', outcome)` from `('windows', outcome)` (`EventID 4625` → `failed`, `EventID 4624` → `success`).
   - Extended `evaluate_stateful_auth_patterns()` to evaluate Windows authentication events strictly **per event family** (never cross-correlating Windows and Linux).
   - Preserved exact documented thresholds unchanged:
     - `CBS-AUTH-SEQ-001`: `>= 5` failures in `300s`, grouped by `(family, source_ip, username)`, `High` (privileged) / `Medium`.
     - `CBS-AUTH-SEQ-002`: `>= 3` prior failures followed by success in `600s`, grouped by `(family, source_ip, username)`, `High`.
     - `CBS-AUTH-SEQ-003`: `>= 3` failures across `>= 2` distinct usernames in `1800s`, grouped by `(family, source_ip)`, `High`.
   - Emits `matched_evidence.related_record_indices` so earlier participating events in a completed sequence are back-linked consistently.
2. **`backend/app/services/log_service.py`:**
   - Removed the ad-hoc `elif is_auth_fail_ev:` shortcut that flagged every single `4625` / `Fail` as `Suspicious`.
   - Back-links `matched_evidence["related_record_indices"]` to earlier participating events inside batch uploads so the complete attack sequence is marked `Suspicious` consistently.
   - Isolated `4625` failures with no correlated sequence classify as **`Normal`** (explicitly stating the isolated failure did not meet correlation thresholds; *not proof that the event is completely safe*).
   - Preserves `PU-Bagging Random Forest v1.0.0` as `supplementary_evidence` and keeps VirusTotal/AbuseIPDB independent.
3. **`backend/tests/test_windows_auth_correlation.py`:** Added 11 focused unit tests covering isolated `4625`, 4 vs 5 failures in/out of `300s`, `4625`→`4624` in `600s`, 3 failures without success, spray (2 users vs 1 user), missing IP/username, out-of-order timestamps, and Windows/Linux separation.

---

## 2. Batch & Incremental Correlation Behaviour

- **Batch uploads (`LogService.process_upload()`):** Evaluates the complete logset sorted chronologically by `event_timestamp`, then propagates completed `CBS-AUTH-SEQ-001/002/003` matches back to all earlier `related_record_indices` before persisting `log_events` and `detection_findings`.
- **Incremental / future streaming note:** In incremental ingestion where earlier events are already persisted, a later event completing a correlation threshold should update the earlier `log_events` rows listed in `related_event_ids` / `related_record_indices` and attach the shared `detection_findings` row idempotently.

---

## 3. Verification Results

- **Backend pytest (`backend\.venv\Scripts\python.exe -m pytest -q`):** **`82 passed in 25.43s`** (all 71 existing tests + 11 new tests in `test_windows_auth_correlation.py`).
- **Frontend Vitest & Vite build:** Unchanged since immediately preceding pass (`12 / 12` files / `34 / 34` tests, `vite build` clean in `5.73s`) — no frontend files modified in this step.
- **72-record fixture regression (`Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log`):** `Suspicious: 0`, `Normal: 72`, `Unprocessed: 0` (`4625`: 27 `Normal`, `4624`: 45 `Normal`, `0` rule findings) — every failure in the fixture stayed below the documented correlation thresholds (`5/300s`, `3/600s` before success, `3 & >=2 users/1800s`), while all 72 PU-RF `v1.0.0` supplementary scores remained preserved untouched.

---

## 4. Remaining Limitations

- Live incremental cross-job correlation across separate upload jobs is not yet enabled (correlation runs within each complete uploaded logset batch).
- Live browser verification against an authenticated Supabase session was not executed in this turn.
- Linux `CBS-AUDITD-001/002/003` remain unchanged per instructions.
