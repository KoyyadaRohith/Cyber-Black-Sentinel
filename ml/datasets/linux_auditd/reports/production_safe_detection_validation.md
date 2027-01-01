# Production-Safe Threat Detection Validation Report

**Date:** 2027-01-01
**Safeguards preserved:** Zero ML retraining, zero threshold manipulation (`0.5` / `0.9` untouched), zero DB schema migrations, zero RLS changes, zero modifications to `Cyber Black LogX`, zero historical data deletions.

---

## 1. Role Change Implemented

Because `pu_bagging_random_forest v1.0.0` exhibits documented **`NTLM` protocol shortcut bias** (`auth_type_NTLM` = `27.9%` of mean importance; single isolated successful `NTLM` login scores `0.7416` vs `0.1263` for `Kerberos`), the pipeline now enforces:

- **PU-Bagging Random Forest `v1.0.0` = Supplementary ML Evidence** (`rf_role: "supplementary_evidence"`).
  - Full model outputs preserved on every compatible event: `primary_model_name`, `primary_model_version`, `rf_score`, `rf_tier`, `rf_prediction`, `applied_threshold` (`0.5`), `inference_timestamp`, and `model_limitation`.
  - Does **not** solely decide `Suspicious` vs `Normal` on general authentication traffic.
- **Two Final User-Facing Classifications (`Suspicious` / `Normal`):**
  - **`Suspicious`:** Only when independently qualifying evidence exists (verified deterministic rule match, failed authentication `EventID 4625` / outcome `Fail`, or Isolation Forest anomaly).
  - **`Normal`:** All required evaluation stages completed with zero qualifying suspicious evidence (explicitly states it is *not proof that the event is completely safe*).
  - **Unprocessed / Invalid / Inference Failures:** `classification = None`, counted separately in `unprocessed` — never converted to `Normal` or `Suspicious`.
- **Threat Intelligence Separation:** VirusTotal v3 and AbuseIPDB v2 (`sentinel_ti_status_v1`: `HIGH` / `MEDIUM` / `LOW` / `UNKNOWN`) remain completely independent and never alter the detection classification.

---

## 2. Code Changes

1. **`backend/app/services/log_service.py`:** Updated `LogService.process_upload()` to retain full PU-RF `v1.0.0` evidence as `supplementary_evidence` while deciding final `Suspicious` / `Normal` strictly from qualifying evidence.
2. **`frontend/src/components/log-analysis/EventDetailDrawer.jsx`:** Added a dedicated **Supplementary ML Evidence** box inside **Detection Results** clearly separating `PU-Bagging Random Forest v1.0.0` ranking output, tier, threshold, timestamp, and limitation note from the final `Suspicious` / `Normal` classification.

---

## 3. 72-Record Fixture Regression (`Cyber_Black_Sentinel_Model_TI_Test_Logset_v2.log`)

*Pipeline regression test only — not a claim of ML model accuracy.*

| Metric | Result |
| --- | --- |
| Total parsed / persisted | **`72` / `72`** |
| Final `classification_counts` | **`Suspicious: 27`** | **`Normal: 45`** | **`Unprocessed: 0`** |
| Reconciled (`Suspicious + Normal`) | **`72 == 72`** |
| Preserved `rf_tier` values | `MEDIUM: 54`, `HIGH: 18` |
| Preserved `rf_role` | `supplementary_evidence: 72` |
| Sample successful `NTLM` (`EventID 4624`) | Final: **`Normal`**, Supplementary PU-RF: `0.855109` (`MEDIUM`, `Suspicious (Ranking)`, threshold `0.5`) |
| Sample failed `NTLM` (`EventID 4625`) | Final: **`Suspicious`** (`rule_based`), Supplementary PU-RF: `0.740021` (`MEDIUM`, `Suspicious (Ranking)`) |

---

## 4. Automated Test & Build Results (vs. Live App)

- **Backend pytest:** **`71 passed in 24.51s`**
- **Frontend Vitest:** **`12 / 12` test files (`34 / 34` tests passed in `1.21s`)**
- **Frontend Vite production build:** **`dist/` built cleanly in `5.73s`** (`index-DB0oG9I2.js` `194.85 kB`).
- **Live browser verification:** Not executed in this turn (automated tests only). Refresh Analysed Logs in your authenticated browser session to confirm the updated Inspect drawer and `27 / 45` counts on newly uploaded jobs.

---

## 5. Remaining Limitations

- `pu_bagging_random_forest v1.0.0` remains biased toward `NTLM` until a protocol-balanced, calibrated model is trained in a separately approved phase.
- Existing historical jobs stored in Supabase before this change retain their persisted `normalised_event` payloads.
- Linux `auditd` remains deterministic rule-based until the Phase 02E controlled lab dataset is collected and a dedicated Linux-native model is trained.

**STOP — Production-safe detection finalization and validation complete.**
