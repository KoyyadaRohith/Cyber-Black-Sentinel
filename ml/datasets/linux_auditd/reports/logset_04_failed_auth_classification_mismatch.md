# Diagnostic Report: Logset 04 Failed Authentication Classification Mismatch

**Date:** 2027-01-01  
**Mode:** Strictly Read-Only Investigation (zero source code, rule, threshold, ML artifact, DB schema, or logset changes)  
**Target Logset:** `Cyber_Black_Sentinel_Auth_Failure_Correlation_Test_Logset_04.log`  
**Observed Live Result:** `Total records: 54` | `Suspicious: 0` | `Normal: 54` | `Processing status: Completed` | `DETECTION: Low`

---

## 1. Executive Summary & Exact Root Cause

The `Suspicious: 0 | Normal: 54` result on Logset 04 is **NOT** caused by a parser failure, a dropped `EventID 4625`, an overwritten classification from Isolation Forest, or a frontend display bug.

It is the **direct, intentional result of the subsequent approved Windows Authentication Correlation implementation** (`windows_auth_correlation_implementation.md`), which **removed** the earlier ad-hoc single-failure shortcut (`elif is_auth_fail_ev:`) from `backend/app/services/log_service.py`.

Timeline comparison:
1. **`production_safe_detection_validation.md` (earlier report, 12:30 PM):** Flagged every single `EventID 4625` / `Fail` record as `Suspicious` via an ad-hoc `elif is_auth_fail_ev:` shortcut.
2. **`failed_auth_detection_policy_review.md` (12:38 PM):** Determined that isolated single login failures can represent ordinary user mistakes and should not automatically be classified as `Suspicious`.
3. **`windows_auth_correlation_implementation.md` (12:46 PM — CURRENT LIVE CODE):** **Removed** the individual-failure shortcut and replaced it with stateful correlation evaluation using exact documented thresholds (`CBS-AUTH-SEQ-001`, `CBS-AUTH-SEQ-002`, `CBS-AUTH-SEQ-003`).

Because Logset 04 contains **2 failures followed by 1 success per `(source_ip, username)`**, every sequence falls **below** all three active correlation thresholds — so `DetectionService.evaluate_stateful_auth_patterns()` produces **0 rule matches**, and `LogService.process_upload()` classifies all 54 events as **`Normal`**.

---

## 2. Database Inspection Status (RLS Safeguard Respected)

A read-only query against Supabase PostgREST (`GET /rest/v1/analysis_jobs`) returned **`HTTP 403 Forbidden`** because `backend/.env` does not hold a service-role key (only publishable/anon credentials, and RLS correctly prevents unauthenticated reads of tenant rows). No local copy of `Cyber_Black_Sentinel_Auth_Failure_Correlation_Test_Logset_04.log` or Logset 03 exists inside the project workspace.

Per strict safeguards, RLS was **not** bypassed, no credentials were requested or exposed, and no jobs were re-uploaded or deleted.

---

## 3. Code-Level Pipeline Trace (`EventID 4625` / `Fail`)

| Pipeline Stage | File & Symbol | Live Behaviour on Logset 04 |
| --- | --- | --- |
| 1. Windows JSONL Parser | `ml/preprocessing/parsers/` | Preserves `EventID` (`4624`/`4625`) and `raw_event.success_or_failure` (`Success`/`Fail`). |
| 2. Event Classification | `backend/app/services/detection_service.py` → `_classify_auth_event()` | Maps `event_id == "4625"` → `("windows", "failed")` and `event_id == "4624"` → `("windows", "success")`. |
| 3. Stateful Correlation | `DetectionService.evaluate_stateful_auth_patterns()` | Evaluates exact thresholds (see Section 4 below). **0 matches** when each `(source_ip, username)` has only 2 failures + 1 success. |
| 4. Back-linking | `backend/app/services/log_service.py` (lines 250–258) | Back-links `matched_evidence["related_record_indices"]` only when a correlation rule fires. With 0 matches, `matches_by_idx` is empty. |
| 5. Supplementary ML | `LogXThreatDetectionService.run_on_records()` | Stores `PU-Bagging Random Forest v1.0.0` output with `rf_role: "supplementary_evidence"`. Does **not** decide `Suspicious`/`Normal`. |
| 6. Final Classification | `backend/app/services/log_service.py` (lines 381–397) | When `has_rules` is `False` and `ml_is_anomalous` is `False`, sets `classification = "Normal"`, `detection_source = "none"`, and explicitly logs: *"Isolated failed authentication did not meet correlation thresholds (CBS-AUTH-SEQ-001/002/003)..."*. |
| 7. Persistence | `LogRepository.insert_events()` & `detection_findings` | Persists `detection_classification: "Normal"` on all 54 events and creates **0** rule findings (`rule_finding_count = 0`). |
| 8. API & Frontend | `classify_persisted_event()` → `logAnalysisService.js` → `AnalysedLogsTable.jsx` | Reads persisted `detection_classification` (`Normal`) and renders `STATUS: Normal`. |

---

## 4. Exact Threshold Evaluation for Logset 04 (36 Failed + 18 Successful)

| Rule Code | Pattern | Exact Active Threshold | Logset 04 Pattern (per group) | Fires? |
| --- | --- | --- | --- | --- |
| `CBS-AUTH-SEQ-001` | Repeated Failed Authentication | `>= 5` failures in `300s` per `(source_ip, username)` | `2` failures (`2 < 5`) | **NO** |
| `CBS-AUTH-SEQ-002` | Failed Auth Then Success | `>= 3` prior failures + success in `600s` per `(source_ip, username)` | `2` failures + `1` success (`2 < 3`) | **NO** |
| `CBS-AUTH-SEQ-003` | Multi-User Password Spray | `>= 3` failures across `>= 2` distinct users in `1800s` per `source_ip` | `2` failures on `1` user (`2 < 3`, `1 < 2`) | **NO** |

*(Also confirmed in `windows_auth_correlation_implementation.md`: the 72-record fixture `Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log` with 27 `4625` and 45 `4624` records produces `Suspicious: 0 | Normal: 72 | Unprocessed: 0` for the exact same reason.)*

---

## 5. What the `DETECTION` Column (`Low`) Represents

- File: `frontend/src/components/log-analysis/AnalysedLogsTable.jsx` → `deriveDetectionLevel(det)`.
- Meaning: **Final Detection Severity** (`Critical` / `High` / `Medium` / `Low`) derived from `det.severity` — **NOT** the Isolation Forest score, **NOT** the PU-RF supplementary tier, and **NOT** a confidence score.
- For `Normal` records with zero matched rules and zero anomaly flags, `severity` resolves to `informational` and renders the blue **`Low`** pill.
- Supplementary `PU-RF v1.0.0` outputs remain preserved separately inside the **Inspect** drawer (`EventDetailDrawer.jsx`).

---

## 6. Findings Count Verification

- `detection_findings` rows are created only for **ML anomalies** (`ml_is_anomalous`) or **matched deterministic/correlation rules** (`rule_matches`).
- Because Logset 04 produces `0` correlation rule matches and `0` Isolation Forest anomalies, **0** findings are persisted — consistent with `Suspicious: 0`.
- Under the current code, `4625` / `Fail` events are **not** marked `Suspicious` without a matched rule or anomaly.

---

## 7. Comparison with Logset 03 (36-Record Normal Baseline)

- In the pipeline, Logset 03 (`EventID 4624` / `Success`) and Logset 04 (`EventID 4625` / `Fail` + `4624` / `Success`) remain **distinguishable** at every layer:
  - `event_id` (`4624` vs `4625`) is preserved.
  - `raw_event.success_or_failure` (`Success` vs `Fail`) is preserved.
  - `detection_reason` explicitly differentiates `Normal` `4625` rows (*"Isolated failed authentication did not meet correlation thresholds..."*) from `Normal` `4624` rows (*"All required evaluation stages completed with no qualifying suspicious evidence..."*).
- Only their **final classification** (`Normal`) matches because Logset 04 stays below the active correlation thresholds.

---

## 8. Smallest Safe Next Option (Pending Approval)

No code change is needed if you want to **keep** the approved correlation policy (`CBS-AUTH-SEQ-001/002/003`). To test positive `Suspicious` detections under the active rules, upload a logset with:
- **`>= 5`** failed logons from the same `(source_ip, username)` within `300s` (`CBS-AUTH-SEQ-001`), **OR**
- **`>= 3`** failed logons followed by a successful logon for the same `(source_ip, username)` within `600s` (`CBS-AUTH-SEQ-002`), **OR**
- **`>= 3`** failed logons across **`>= 2`** distinct usernames from the same `source_ip` within `1800s` (`CBS-AUTH-SEQ-003`).

Conversely, if you **explicitly want** isolated single `4625` / `Fail` events to be flagged `Suspicious` again (reverting the policy review decision), the smallest safe change would be re-enabling a single rule/condition in `detection_service.py` (or `log_service.py`) **after approval**, keeping `PU-RF v1.0.0` strictly as supplementary evidence.

**STOP — Read-only diagnosis complete. Waiting for your approval before making any changes.**
