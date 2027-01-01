# Linux Auditd ML Training Readiness Report (Phase 02)

## Readiness Decision: **BLOCKED — NOT READY FOR PHASE 03 MODEL TRAINING**

### Reason
No real, independently labeled Linux `auditd` authentication dataset is currently present in the local workspace (`ml/datasets/linux_auditd/raw/` is empty).

Per strict scientific and project requirements:
- Synthetic data (`cyber_black_sentinel_20ip_authentication_logset_v2.log`, 57 records) is **excluded** from training/validation/test splits.
- Existing Sentinel deterministic rule outputs are **not** used as circular ground-truth labels.
- Existing LogX Windows/LANL production models are **not** compatible with native Linux `auditd` fields (`auth_type`, `logon_type` absent).
- No records have been duplicated or fabricated to inflate counts.

### What Is Ready (PASS)
- Phase 01 Linux `auditd` parser supporting 11 event types, IPv4/IPv6, escaped quotes, and `(event_timestamp, event_id)` grouping.
- Strictly causal Linux-native feature extractor (`extract_linux_auditd_features()`) with zero future-event leakage and zero Windows AD field fabrication.
- Complete directory structure at `ml/datasets/linux_auditd/` (`raw/`, `processed/`, `features/`, `labels/`, `reports/`, `metadata/`).
- Feature schema (`linux_auditd_feature_schema.json`) and split manifest template (`linux_auditd_train_validation_test_manifest.json`).

### Recommended Next Steps to Unblock Phase 03
1. Download **AIT-LDS v2 / CAM-LDS** (Zenodo) — recommended primary source containing real Linux `auditd` logs, SSH brute-force/enumeration attacks, and line-by-line ground-truth labels.
2. Optionally supplement with **BETH** (Kaggle / Hugging Face) for kernel-level `auditd` benign/malicious diversity.
3. Place immutable raw archives inside `ml/datasets/linux_auditd/raw/`, verify SHA-256 checksums, and re-run the Phase 02 pipeline to populate chronological, host-aware `train`/`validation`/`test` splits.
4. Only after verified splits and label audit pass, request owner approval to start **Phase 03** model training.
