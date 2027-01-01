# PU-Bagging Random Forest (`v1.0.0`) Reliability & Bias Audit

**Date:** 2027-01-01
**Scope:** Strictly read-only audit. Zero model artifacts, thresholds, production code, DB schemas, RLS policies, or Threat Intelligence services modified. No synthetic evaluation data fabricated.

---

## 1. Original Training Distribution & Evidence

Source: `ml/artifacts/logx_threat_detection/pu_bagging_random_forest_v1.0.0_metadata.json` and `feature_schema_v1.0.0.json`.

- **Algorithm:** Mordelet & Vert (2014) PU-Bagging + `RandomForestClassifier` (`n_estimators=100`, `max_depth=8`, `min_samples_leaf=10`, `n_bags=20`, `unlabeled_bag_size=2000`, `random_seed=42`).
- **Training Dataset:** `dataset/processed/LANL/auth/auth_ml_sample.jsonl.gz` (chronological train split).
- **Critical Label Limitation (documented in metadata):**
  - **No confirmed benign ground truth exists** in LANL (`UNLABELED != CONFIRMED_BENIGN`).
  - **100% of known-positive training/evaluation records are `NTLM` (`auth_type_NTLM`).**
  - SCAR (Selected Completely At Random) assumption is violated in `redteam.txt.gz`.
- **Original Reported Evaluation Metrics (from metadata):**
  - `val_recall_5pct`: `1.0`
  - `test_recall_5pct`: `1.0`
  - `test_pu_ap_retrieval`: `0.739665`
  - *Note:* `reports/model_evaluation/phase_04_5_model_comparison.json` is **not present** in this repository. Standard supervised precision/F1/FPR/FNR/confusion-matrix/ROC-AUC/calibration curves **cannot** be computed honestly without confirmed negative ground-truth labels.

---

## 2. Real Feature Importance Analysis (20-Bag Mean)

Computed read-only directly from `model.estimators_` inside `pu_bagging_random_forest_v1.0.0.joblib` (`PUBaggingClassifier`, `20` bagged estimators, `40` transformed features):

| Rank | Feature Name | Mean Importance |
| ---: | --- | ---: |
| 1 | **`auth_type_NTLM`** | **`0.279193`** (`27.9%`) |
| 2 | `is_machine_account_src` | `0.114691` (`11.5%`) |
| 3 | `auth_type_is_unknown` | `0.074800` (`7.5%`) |
| 4 | `auth_orientation_LogOn` | `0.071207` (`7.1%`) |
| 5 | `auth_type_UNKNOWN` | `0.070977` (`7.1%`) |
| 6 | `src_unique_dest_300s` | `0.064859` (`6.5%`) |
| 7 | `auth_type_Kerberos` | `0.062690` (`6.3%`) |
| 8 | `src_unique_users_300s` | `0.057797` (`5.8%`) |
| 9 | `src_auth_count_300s` | `0.053376` (`5.3%`) |
| 10 | `is_same_src_dst_computer` | `0.052802` (`5.3%`) |
| 11 | `time_since_last_src_auth` | `0.039566` (`4.0%`) |
| 12 | `auth_orientation_LogOff` | `0.026914` (`2.7%`) |
| 13 | `is_anonymous_logon` | `0.012128` (`1.2%`) |
| 14 | `logon_type_Network` | `0.008022` (`0.8%`) |
| 15 | `logon_type_UNKNOWN` | `0.004286` (`0.4%`) |

`auth_type_NTLM` alone accounts for **27.9%** of total tree split importance — **2.4× higher** than the second feature (`is_machine_account_src`). By contrast, `logon_type_Network` contributes only **0.8%**.

---

## 3. Controlled Single-Event Counterfactual Probe (Empty 300s Window)

Executed read-only against `pu_bagging_random_forest_v1.0.0.joblib` with zero prior burst events:

| Controlled Input (1 event, no burst) | Actual Score | Tier | Final Class |
| --- | ---: | :---: | :---: |
| `Kerberos + Network + LogOn + Success + machine$` | **`0.126305`** | `LOW` | `Normal` |
| `Kerberos + Network + LogOn + Success + user` | **`0.126305`** | `LOW` | `Normal` |
| `Kerberos + Network + LogOn + Fail + user` | **`0.125590`** | `LOW` | `Normal` |
| **`NTLM + Network + LogOn + Success + machine$`** | **`0.741617`** | **`MEDIUM`** | **`Suspicious`** |
| **`NTLM + Network + LogOn + Success + user`** | **`0.741617`** | **`MEDIUM`** | **`Suspicious`** |
| **`NTLM + Network + LogOn + Fail + user`** | **`0.740021`** | **`MEDIUM`** | **`Suspicious`** |
| **`NTLM + Interactive + LogOn + Success + user`** | **`0.670319`** | **`MEDIUM`** | **`Suspicious`** |
| `Negotiate + Network + LogOn + Success + user` | **`0.277315`** | `LOW` | `Normal` |

### Proof of Protocol Shortcut Bias
Changing **only** `auth_type` from `Kerberos` to **`NTLM`** on a single isolated, successful, non-burst login jumps the score from **`0.1263` (`LOW` / `Normal`)** to **`0.7416` (`MEDIUM` / `Suspicious`)** — a **`+0.6153` (+487%) jump**! Flipping `Success` → `Fail` actually slightly *lowers* the score (`0.7416` → `0.7400`).

---

## 4. Why All 72 Records in the Test Fixture Scored `Suspicious`

1. **100% (`72 / 72`)** of the fixture records use `auth_type = NTLM`, `logon_type = Network`, `auth_orientation = LogOn`.
2. Even **zero-burst, successful NTLM logins** start at a baseline score of **`0.7416`** (`>= 0.50` `MEDIUM` threshold).
3. Rolling 300s behavioral counts (`src_auth_count_300s`, `src_unique_users_300s`, `time_since_last_src_auth`) then push scores upward from `0.7400` to `0.9621` (`54 MEDIUM`, `18 HIGH`).
4. **Conclusion:** The all-Suspicious result is **NOT** a parsing bug or threshold bug — it is a direct, mathematically proven consequence of **`NTLM` protocol bias** learned from LANL `redteam.txt.gz` (where 100% of known positives used `NTLM`).

---

## 5. Score Semantics & Calibration Review

- Outputs are **PU suspicion ranking scores**, **NOT calibrated attack probabilities**.
- `medium = 0.5` and `high = 0.9` are uncalibrated ranking cutoffs.
- In a **two-category (`Suspicious` / `Normal`)** UI, treating `score >= 0.5` as `Suspicious` causes **heavy false positives on benign NTLM traffic** and **blind spots on non-NTLM attacks** (e.g., `Kerberos` brute force scored `0.1256`!).
- Threat Intelligence (`VirusTotal` + `AbuseIPDB`, `sentinel_ti_status_v1`) remains completely independent and must **not** be used to compensate for ML bias.

---

## 6. Operational Readiness Verdict

**NOT ready as a standalone automated blocking/verdict classifier on general authentication traffic.**

It **IS** valid as a **PU suspicion ranking / triage signal specifically for LANL-format enterprise Windows AD logs** where analysts understand that `auth_type = NTLM` heavily elevates scores.

### Recommendations (Awaiting Approval Before Any Model Changes)
1. **Label scores honestly in UI:** Continue displaying *"PU suspicion ranking score (not a calibrated probability)"* alongside `auth_type` context.
2. **Do NOT use threshold hacking** to hide the `NTLM` shortcut bias.
3. **Train a protocol-balanced, calibrated model (separate approved phase):**
   - For **Windows AD:** include diverse attack protocols (Kerberos, NTLM, Negotiate) and confirmed benign NTLM baselines; consider ablating or regularizing `auth_type_NTLM` to force behavioral learning.
   - For **Linux `auditd`:** proceed with the approved Phase 02E controlled Ubuntu 22.04 lab dataset to train a dedicated Linux-native model rather than adapting this LANL model.
4. **Keep rule-based checks + independent live Threat Intelligence** as distinct evidence layers.

---

**STOP — Read-only reliability audit complete. Waiting for approval before any model or code changes.**
