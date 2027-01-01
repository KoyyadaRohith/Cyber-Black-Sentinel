# Threat Detection Model Integration Report

**Date:** 2027-01-01
**Registry:** `ml/artifacts/logx_threat_detection/registry.json` (`v1.0.0`)
**Production ML Artifacts:** Preserved **unmodified**.

---

## 1. Existing Production ML Artifacts

| Artifact | Size | Role |
| --- | ---: | --- |
| `pu_bagging_random_forest_v1.0.0.joblib` | `3,171.2 KB` | Primary model (`PU-Bagging Random Forest`) |
| `pu_bagging_decision_tree_v1.0.0.joblib` | `40.3 KB` | Secondary PU-Bagging model |
| `isolation_forest_v1.0.0.joblib` | `2,014.6 KB` | Unsupervised anomaly model |
| `frequency_baseline_v1.0.0.joblib` | `0.6 KB` | Statistical rarity baseline |
| `auth_preprocessor_v1.0.0.joblib` | `5.6 KB` | Fitted preprocessing pipeline (**40 transformed features**) |
| `feature_schema_v1.0.0.json` | `2.0 KB` | Exact feature & input schema contract |
| `registry.json` | `1.4 KB` | Registry version `1.0.0` |

## 2. Exact Model Contract (`pu_bagging_random_forest v1.0.0`)

- **Training Dataset:** `dataset/processed/LANL/auth/auth_ml_sample.jsonl.gz` (Windows AD / LANL authentication logs).
- **Mandatory Input Fields (5):**
  1. `event_time` — non-negative integer Unix epoch seconds.
  2. `auth_type` — non-empty string (`Kerberos`, `NTLM`, `Negotiate`, `MICROSOFT_AUTHENTICATION_PACKAGE_V1_0`, etc.).
  3. `logon_type` — non-empty string (`Network`, `Interactive`, `RemoteInteractive`, `Batch`, `Service`, `Unlock`, `NewCredentials`, `CachedInteractive`, etc.).
  4. `auth_orientation` — non-empty string (`LogOn`, `LogOff`, `TGS`, `TGT`, `AuthMap`, `ScreenLock`, `ScreenUnlock`).
  5. `success_or_failure` — `Success` or `Fail`.
- **Optional Context Fields:** `source_computer`, `dest_computer`, `source_user_domain`.
- **Raw Engineered Features (15):** `auth_type`, `logon_type`, `auth_orientation`, `success_or_failure`, `is_auth_failure`, `auth_type_is_unknown`, `logon_type_is_unknown`, `is_same_src_dst_computer`, `is_machine_account_src`, `is_anonymous_logon`, `src_auth_count_300s`, `src_failed_auth_count_300s`, `src_unique_dest_300s`, `src_unique_users_300s`, `time_since_last_src_auth`.
- **Transformed Vector:** **40** float32 one-hot + numeric features.
- **Thresholds:** `medium = 0.5`, `high = 0.9` (suspicion score, **not** calibrated probability).
- **Critical Limitation (from metadata):** 100% of known-positive training/evaluation records are **`NTLM`**.

## 3. Compatibility Verdict for Linux `auditd`

**INCOMPATIBLE with `pu_bagging_random_forest v1.0.0`.**

Linux `auditd` `USER_AUTH` records do **not** emit `auth_type` or `logon_type` (Windows/LANL Active Directory fields). Sentinel strictly enforces:
- `_map_sentinel_event_to_auth_record()` returns `None` when `auth_type` or `logon_type` is missing.
- **No** values are fabricated (never substitutes `"UNKNOWN"`).
- **No** Threat Intelligence scores are fed into the ML model.
- **No** `ML_ANOMALY` finding is generated when a compatible model did not execute.

## 4. Separation of Detection Result & Threat Intelligence Status

- **Detection Result** (`Suspicious` / `Normal` only; `None` when unsupported/failed): derived strictly from compatible ML inference (or completed deterministic rules where ML is unavailable for `linux_auditd`).
- **Threat Intelligence Status** (`HIGH` / `MEDIUM` / `LOW` / `UNKNOWN`): computed independently by `compute_threat_intel_status()` (`policy: sentinel_ti_status_v1`) and **never** overwrites the ML prediction.

## 5. Safeguards Preserved

- Zero modifications to model artifacts, preprocessing pipeline, `RiskAssessmentEngine v2.0.0`, DB schema, RLS policies, Windows/Zeek pipelines, or `Cyber Black LogX`.
