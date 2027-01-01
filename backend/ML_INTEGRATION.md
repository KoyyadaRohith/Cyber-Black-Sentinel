# Backend ML & Sigma Integration  Cyber Black Sentinel (V1.0)

- **ML Integration (`backend/app/services/ml_service.py`):** Wraps Phase 3 `SentinelAnomalyPredictor` (`ml/inference.py`) and loads `ml/artifacts/model_metadata.json` + `.joblib` pipelines once per app.
- **Family Isolation:**
  - `windows_event_jsonl` → Windows Isolation Forest model
  - `zeek_jsonl` → Zeek Isolation Forest model
  - `linux_auditd` → Parsed & rule-checked, ML status returned as `Model Unavailable` (never cross-applied to Windows/Zeek models).
- **Rule Separation (`backend/app/services/detection_service.py`):** Evaluates 4 built-in Sigma-subset YAML rules (`PyYAML`) supporting `equals`, `contains`, `endswith`, `startswith` on normalized fields. Unsupported Sigma features (`1 of selection*`, aggregations, regex/base64offset) are explicitly documented.
