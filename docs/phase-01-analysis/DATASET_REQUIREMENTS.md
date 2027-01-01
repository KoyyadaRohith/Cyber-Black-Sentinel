# Dataset Requirements & ML Preparation Plan  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 3 Updated  Reflects Actual Inspected Dataset (`Security-Datasets-master`)  
**Owner Policy:** The project owner placed `Security-Datasets-master/` into `ml/datasets/raw/` in Phase 3.

---

## 1. Confirmed Dataset Source

- **Inspected Collection:** Open Threat Research Forge (**OTRF Security-Datasets**) (`ml/datasets/raw/Security-Datasets-master/`, MIT License).
- **Important Label Finding:** Inspection in Phase 3 confirmed that OTRF telemetry captures are **unlabeled at the record level** (normal background telemetry and simulated attack events are mixed within each capture, with MITRE ATT&CK tags only at the file metadata level). Therefore, supervised classification cannot be trained on OTRF alone without fabricating labels; owner approval is required to either adopt **unsupervised anomaly detection** (e.g., `IsolationForest`) or supply a record-level labeled dataset.

---

## 2. Planned Log Categories (To Be Validated in Phase 3)

1. **Windows Security Events** (e.g., logon/logoff, account management, privilege use, process creation).
2. **Windows Sysmon Events** (e.g., process creation, network connections, file creation, registry events, DNS queries).
3. **Linux Authentication Logs** (e.g., SSH/PAM/sudo authentication successes, failures, and session events).

---

## 3. Data Formats & Required Fields to Validate

| Aspect | Planned Validation Targets (Phase 3) |
| :--- | :--- |
| **Candidate Formats** | JSON / JSONL (NDJSON), CSV, EVTX (if exported/converted), or structured syslog/text |
| **Core Fields** | Timestamp, Event ID / Event Type, Source Host/Channel, Process/Command/User/IP fields, Raw message |
| **Label Requirements** | Clear benign (`Normal`) vs. attack/technique (`Suspicious` / `Potentially Malicious`) labels or ground-truth attack tags |

---

## 4. Training, Testing & Data-Quality Requirements

- **Train / Validation / Test Split:** Stratified or scenario/time-aware split so attack sessions do not leak between training and test sets.
- **Data-Quality Checks (Phase 3):**
  - Check for missing timestamps, malformed JSON/records, duplicate events, and extreme class imbalance.
  - Verify label consistency and document any noisy or ambiguous records.
- **Preprocessing Requirements:**
  - Deterministic field normalization matching runtime parser output.
  - Missing-value imputation, categorical encoding, and text/token feature extraction fitted **only** on the training split to prevent data leakage.
  - Serialize preprocessor + trained model together (e.g., `Joblib`) for inference-only runtime use.

---

## 5. Security & Licensing Considerations

- Treat all raw dataset files as read-only inputs; never execute embedded scripts or payloads found in log fields.
- Verify the open-source license (e.g., OTRF Security-Datasets license) in Phase 3 before committing any derived artifacts or documentation.
- Do not commit large raw dataset files to Git; track dataset paths and hashes in `DATASET_INVENTORY.md` during Phase 3.

---

## 6. Phase 3 Dataset Inspection Plan

1. Confirm owner-provided dataset directory path.
2. Populate `DATASET_INVENTORY.md` with actual file names, sizes, formats, record counts, and label distributions.
3. Validate format auto-detection rules and parsers against real samples.
4. Run exploratory data analysis (EDA) and finalize feature schema + ML model selection.
