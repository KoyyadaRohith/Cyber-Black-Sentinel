# Dataset Inventory  Cyber Black Sentinel (V1.0)

**DATASET STATUS: INSPECTED – LABEL LIMITATION IDENTIFIED (NO RECORD-LEVEL SUPERVISED LABELS)**  
**Inspection Date:** 2026-12-15  
**Dataset Location:** `ml/datasets/raw/Security-Datasets-master/`  
**Primary Source:** Open Threat Research Forge (OTRF) – Security-Datasets  
**License:** MIT License (`Copyright (c) 2021 Open Threat Research Forge`, verified in `ml/datasets/raw/Security-Datasets-master/LICENSE`)

---

## 1. Overall Inventory Summary

| Metric | Observed Value |
| :--- | :--- |
| **Total Files** | 733 files (excluding `.gitkeep`) |
| **Total Size** | 594.16 MB |
| **Available Disk Space** | 135.71 GB |
| **Primary Telemetry Formats** | JSONL / NDJSON (inside `.zip` and `.tar.gz` archives, plus standalone `.json` and Zeek `.log`), Linux `auditd` key-value `.log` |
| **Metadata & Docs** | 113 `.yaml` attack metadata files (`104` atomic + `9` compound), 141 `.ipynb` notebooks, 39 `.md` docs, 3 `.csv` reference files, 2 `.xlsx` emulation plans |

### File Extension Breakdown

| Extension | File Count | Total Size (MB) | Role in Dataset |
| :--- | :---: | :---: | :--- |
| `.zip` | 210 | 487.37 | Compressed atomic & compound telemetry captures (primarily JSONL) |
| `.gz` (`.tar.gz`) | 9 | 44.74 | Compressed telemetry archives (atomic Windows & compound APT3) |
| `.json` | 9 | 37.83 | Uncompressed JSON/JSONL telemetry captures |
| `.log` | 101 | 5.31 | Zeek JSONL logs (`compound/apt29`) and Linux `auditd` logs (inside Linux zips) |
| `.yaml` / `.yml` | 118 | 0.67 | Attack simulation metadata (`_metadata/*.yaml` with MITRE ATT&CK mappings) |
| `.ipynb` | 141 | 1.05 | Reference analysis notebooks (contextual only) |
| `.png`, `.md`, `.rc`, `.py`, `.ps1`, `.csv`, `.xlsx` | 145 | 11.79 | Documentation, scripts, diagrams, emulation plans (contextual only) |

---

## 2. Directory & Category Classification

| Dataset Path | Category | Format | Supervised ML Suitability | Assigned Role |
| :--- | :--- | :--- | :--- | :--- |
| `datasets/atomic/windows/` (`collection`, `credential_access`, `defense_evasion`, `discovery`, `execution`, `lateral_movement`, `other`, `persistence`, `privilege_escalation`) | Windows Security, Sysmon, PowerShell, System | JSONL inside `.zip` / `.tar.gz` | **Unlabeled at record level** (mixed background + attack telemetry) | Log parsing, feature engineering, **unsupervised anomaly detection** (pending owner approval) |
| `datasets/atomic/linux/` (`defense_evasion`, `discovery`) | Linux `auditd` (`type=SYSCALL`) | Plain-text key-value `.log` inside `.zip` (2 files: 680 B, 714 B) | **Too small & unlabeled** | Log parser validation only |
| `datasets/atomic/aws/` (`collection`, `discovery`) | AWS CloudTrail | JSONL inside `.zip` | Unlabeled at record level | Contextual / JSONL parser coverage |
| `datasets/compound/` (`apt29`, `apt3`, `GoldenSAMLADFSMailAccess`, `Log4Shell`, `LSASS_campaign_01..07`) | Multi-stage Windows, Zeek, M365/AAD, Linux syslog/auditd | JSONL, Zeek `.log`, `.tar.gz`, `.zip` | **Unlabeled at record level** | Log parsing, feature engineering, scenario evaluation |
| `datasets/*/_metadata/*.yaml` | MITRE ATT&CK metadata | YAML | Metadata only (file-level technique tags, not event labels) | Contextual reference |

---

## 3. Sample Record Structures & Fields Observed

### 3.1 Windows / Sysmon JSONL (`covenant_sharpsc_create_dcerpc_smb_svcctl_2020-08-06022635.json`)
- **Structure:** One JSON object per line (NDJSON).
- **Observed Keys:** `EventTime`, `EventID`, `Channel` (e.g., `Microsoft-Windows-Sysmon/Operational`, `Security`), `EventType`, `Task`, `ThreadID`, `TargetProcessGUID`, `SourceProcessGUID`, `CallTrace`, `tags` (`["mordorDataset"]`).
- **Labels:** None (`tags` is constant dataset provenance `["mordorDataset"]`, not benign/malicious).

### 3.2 Zeek JSONL (`compound/apt29/day1/zeek/combined_zeek.log`)
- **Structure:** One JSON object per line.
- **Observed Keys:** `@stream`, `@system`, `@proc`, `ts` (Unix epoch float), `uid`, `id_orig_h`, `id_orig_p`, `id_resp_h`, `id_resp_p`, `proto`, `service`, `duration`.
- **Labels:** None.

### 3.3 Linux `auditd` (`sh_arp_cache_2020-11-10074812.log`)
- **Structure:** Plain-text key-value `type=SYSCALL msg=audit(epoch:serial): arch=... syscall=... success=... exit=... ppid=... pid=... uid=...`.
- **Labels:** None.

---

## 4. Label Validation & Data-Quality Findings

1. **No Record-Level Labels:** None of the inspected telemetry captures contain per-event `label`, `malicious`, or `benign` ground-truth columns.
2. **Mixed Capture Nature:** Each OTRF capture records a full lab environment during an attack simulation, meaning normal OS/network background events and attack-generated events coexist in the same file. Labeling an entire file as `malicious` based on its folder or filename would introduce severe label noise and violate Phase 3 Section 9 rules.
3. **No Standalone Benign Baseline:** No dedicated benign-only baseline dataset is included in `Security-Datasets-master/`.
4. **Windows Path Length Note:** Several nested file paths inside `Security-Datasets-master/` exceed the legacy Windows 260-character `MAX_PATH` limit; Python scripts must use the `\\?\` extended-path prefix when walking `ml/datasets/raw/`.
5. **Format Gaps vs. Initial Expectations:** No `.evtx` binary files and no traditional Linux `/var/log/auth.log` SSH/PAM logs are present (only 2 small Linux `auditd` files).
