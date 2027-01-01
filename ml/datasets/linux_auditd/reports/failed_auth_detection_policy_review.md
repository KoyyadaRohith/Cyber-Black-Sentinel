# Failed Authentication Detection Policy Review

**Date:** 2027-01-01
**Scope:** Strictly read-only policy review. Zero code, threshold, ML artifact, DB schema, RLS, or Threat Intelligence changes made.

---

## 1. Existing Authentication Detection Rules Inventory

Source: `backend/app/services/detection_service.py` and `backend/app/services/log_service.py`.

### A. Static Single-Event Rules (YAML Subset — `linux_auditd` Only)

| Rule Code | Scope | Trigger | Severity | Current Classification |
| --- | --- | --- | :---: | :---: |
| `CBS-AUDITD-001` | `linux_auditd` / `USER_AUTH` | Single failed event (`extra.res: failed`) | `low` | `Suspicious` |
| `CBS-AUDITD-002` | `linux_auditd` / `USER_AUTH` | Single failed event targeting `root`/`0`/`admin`/`administrator` | `medium` | `Suspicious` |
| `CBS-AUDITD-003` | `linux_auditd` / `USER_AUTH` | Single event with `extra.op` containing `invalid` | `medium` | `Suspicious` |

### B. Stateful Correlation Rules (Already Documented — Currently `linux_auditd` Only)

| Rule Code | Pattern | Grouping Key | Threshold | Time Window | Severity |
| --- | --- | --- | --- | --- | :---: |
| `CBS-AUTH-SEQ-001` | Repeated failed logins (brute force) | `(source_ip, username)` | **`>= 5` failures** (`AUTH_FAILURE_BURST_THRESHOLD`) | **`300s`** (5 min) | `High` (privileged) / `Medium` |
| `CBS-AUTH-SEQ-002` | Failed auth followed by success | `(source_ip, username)` | **`>= 3` prior failures** (`AUTH_FAIL_THEN_SUCCESS_MIN`) | **`600s`** (10 min) | `High` |
| `CBS-AUTH-SEQ-003` | Multi-user password spray | `source_ip` | **`>= 3` failures** across **`>= 2` distinct usernames** (`SPRAY_IP_THRESHOLD`, `SPRAY_MIN_DISTINCT_USERS`) | **`1800s`** (30 min) | `High` |

*Deduplication & safety:* Records missing `source_ip`, `username`, or valid `event_timestamp` are intentionally **excluded** from grouping so unrelated events are never merged. Buffers reset after a correlated `CBS-AUTH-SEQ-002` success sequence.

### C. Current Ad-Hoc Rule in `log_service.py` (Windows `4625` Issue)

In `backend/app/services/log_service.py` (lines 362–369):
```python
elif is_auth_fail_ev:  # EventID == "4625" or success_or_failure == "Fail"
    classification = "Suspicious"
```
This branch currently flags **every single** Windows `EventID 4625` / `Fail` record as `Suspicious`, bypassing correlation completely — even for an isolated typo.

---

## 2. Gap Analysis

1. **Windows `4624`/`4625` events never reach `evaluate_stateful_auth_patterns()`** because lines 234 & 349 restrict sequence evaluation to `event_source == "linux_auditd" and event_type == "USER_AUTH"`.
2. **Ad-hoc `elif is_auth_fail_ev:` in `log_service.py`** over-flags isolated failed Windows logins as `Suspicious` instead of requiring a correlated pattern (`CBS-AUTH-SEQ-001` / `002` / `003`).
3. **Linux `auditd` `CBS-AUDITD-001`** also matches single isolated failures (`low`), though it is explicitly documented as a single-event YAML rule.

---

## 3. Proposed Policy Change (No New Thresholds Invented — Awaiting Approval)

Reuse the **exact existing documented thresholds** (`5 / 300s`, `3 / 600s`, `3 & 2 users / 1800s`):

1. **Extend `evaluate_stateful_auth_patterns()`** to also accept Windows authentication events (`EventID 4625` → `failed`, `EventID 4624` → `success`, using existing `source_ip`, `username`, `event_timestamp`) — keeping `linux_auditd` behavior intact.
2. **Remove the ad-hoc `elif is_auth_fail_ev:` branch** in `log_service.py` so:
   - An **isolated** failed Windows `4625` login (no matching burst/spray/fail-then-success sequence and no other rule match) classifies as **`Normal`** (with explicit note that an isolated failure was observed without meeting correlation thresholds; *not proof the event is completely safe*).
   - **Correlated** patterns (`CBS-AUTH-SEQ-001`, `002`, `003`) classify as **`Suspicious`** with full evidence (`attempt_count`, `window_seconds`, `related_event_ids`, `targeted_usernames`).
3. **Preserve untouched:**
   - All existing `CBS-AUTH-SEQ-*` thresholds, time windows, and grouping keys.
   - `PU-Bagging Random Forest v1.0.0` as `supplementary_evidence`.
   - Independent VirusTotal & AbuseIPDB Threat Intelligence (`sentinel_ti_status_v1`).
   - Two-category UI (`Suspicious` / `Normal`), DB schema, and RLS.

### Expected Effect on `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` (72 Records)
- Isolated `4625` failures that do **not** hit `5 / 300s`, `3 / 600s` (before success), or `3 & >=2 users / 1800s` will drop from `Suspicious` → **`Normal`**.
- Repeated failure bursts, failed-then-success sequences, and multi-user password sprays will remain **`Suspicious`** with correlated rule evidence.
- *Optional separate decision:* confirm whether you also want `CBS-AUDITD-001` (single isolated Linux `auditd` failure, `low`) kept or retired in favor of `CBS-AUTH-SEQ-001..003`.

---

**STOP — Read-only policy review complete. Waiting for your approval before modifying any code.**
