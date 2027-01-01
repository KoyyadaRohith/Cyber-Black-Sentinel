# Cyber Black Sentinel – Machine Learning Workspace

**Current Status:** Phase 3 Completed  Unsupervised Isolation Forest Anomaly Detection Baseline Ready.

## Implemented Pipeline
1. **Parsers (`ml/preprocessing/parsers/`):** Auto-detects `windows_event_jsonl`, `zeek_jsonl`, and `linux_auditd` without manual source selection.
2. **Cleaning (`ml/preprocessing/cleaning/cleaner.py`):** Reproducible UTC timestamp parsing, IP/port validation, and explicit deduplication reporting.
3. **Feature Engineering (`ml/feature_engineering/`):** Separate pipelines for `windows_event_jsonl` (17 features) and `zeek_jsonl` (19 features).
4. **Training & Evaluation (`ml/training/`, `ml/evaluation/`):** Separate `IsolationForest` pipelines per log family with group-aware scenario splits, seed stability, and score distribution plots.
5. **Inference Interface (`ml/inference.py`):** `SentinelAnomalyPredictor` loads `ml/artifacts/` for Phase 4 Flask backend integration.

## Reproducible Commands
```powershell
$env:PYTHONPATH="."
.\ml\.venv\Scripts\python.exe -m pytest ml\tests -v
.\ml\.venv\Scripts\python.exe -m ml.run_pipeline
```

## Documentation
- [PARSER_DOCUMENTATION.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/ml/PARSER_DOCUMENTATION.md)
- [FEATURE_SPECIFICATION.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/ml/FEATURE_SPECIFICATION.md)
- [MODEL_DEVELOPMENT_REPORT.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/ml/MODEL_DEVELOPMENT_REPORT.md)
- [MODEL_EVALUATION_REPORT.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/ml/MODEL_EVALUATION_REPORT.md)
