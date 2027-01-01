# Model Development Report  Cyber Black Sentinel (V1.0)

**Learning Paradigm:** Unsupervised Anomaly Detection (Owner-Approved Option A)  
**Model Family:** Scikit-learn `IsolationForest` (`n_estimators=200`, `contamination=0.05`, `random_state=42`)  
**Generated:** `2026-12-15T10:55:56Z`

---

## 1. Rationale for Unsupervised Modeling
Inspection of `ml/datasets/raw/Security-Datasets-master/` confirmed that OTRF captures lack record-level benign/malicious labels and contain mixed background + attack telemetry. Per Phase 3 governance, no labels were fabricated; instead, separate **Isolation Forest** pipelines were trained per log family to provide **anomaly prioritization scores** for analyst review.

## 2. Dataset Cleaning & Group-Aware Splitting

| Log Family | Source Archives | Input Records | Duplicates Removed | Invalid IPs / Ports Cleared | Final Records | Train Split | Holdout Split |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`windows_event_jsonl`** | 39 | 26,580 | 8,654 | 32 / 32 | 17,926 | 14,675 (31 archives) | 3,251 (8 archives) |
| **`zeek_jsonl`** | 103 (10 grouped) | 13,349 | 9,092 | 0 / 0 | 4,257 | 1,728 (8 archives) | 2,529 (2 archives) |

*Note:* `linux_auditd` had only 2 small files (680 B, 714 B) in OTRF; its parser is implemented and tested, while ML training is deferred until a larger Linux dataset is available.

## 3. Preprocessing & Inference Architecture
- `ColumnTransformer` (`StandardScaler` for numeric + `OneHotEncoder(handle_unknown="ignore")` for categorical) is fitted **only on the training split** and serialized with `IsolationForest` via `Joblib` into `ml/artifacts/`.
- `ml/inference.py` (`SentinelAnomalyPredictor`) maps `decision_function` scores against training percentiles (`p05` = Medium Review, `p01` = High Priority Review) and attaches an explicit disclaimer that scores are **unsupervised anomaly indicators, not confirmed threats or Sigma rule matches**.
- Future supervised upgrade path: if a record-level labeled dataset is supplied in a later version, `make_base_record(..., label=...)` and `cleaner.py` already preserve the `label` column for supervised training.
