# Linux Auditd Dataset Inventory (Phase 02)

## 1. Local Workspace Audit

| Location | Contents | Contains Labeled Linux Auditd Auth? | Status |
|---|---|---|---|
| `ml/datasets/raw/Security-Datasets-master/` | 733 files (primarily Windows Event JSONL & Zeek JSONL) | **No** — only 1 auditd archive (`syslog_auoms_auditd_log4shell_cve2021_44228_jndi_reference.zip`, Log4Shell JNDI, not SSH authentication) and `linux.json` metadata | Unsuitable for SSH auth training |
| `ml/datasets/processed/` | `windows_event_jsonl_{train,holdout}_features.csv`, `zeek_jsonl_{train,holdout}_features.csv` | **No** (Windows & Zeek only) | Unsuitable (do not mix) |
| `Downloads/cyber_black_sentinel_20ip_authentication_logset_v2.log` | 57 synthetic `USER_AUTH` lines (20 IPs, 19 users) | **Synthetic regression fixture only** | **Excluded** from ML train/val/test |

## 2. Verified Public External Candidate Datasets

| Dataset | Official Source | License | Linux `auditd` | SSH / Auth Attacks | Labels | Notes |
|---|---|---|---|---|---|---|
| **AIT-LDS v2 / CAM-LDS** | Zenodo (Austrian Institute of Technology) | Open research (verify exact Zenodo record license on download) | Yes — full `auditd` syscall logs + `auth.log` | Yes — Hydra brute-force, enumeration, multi-stage kill chains | Line-by-line ground-truth files | **Recommended primary source** |
| **BETH Dataset** | Kaggle / Hugging Face (`peytonjoyce/beth-dataset`) | Verify host CC license on download | Yes — kernel-level `auditd` syscalls | Post-compromise / credential & SSH access alteration | Binary (`benign` vs `evil`) | Good supplemental host-anomaly source |
| **SOCBED** | GitHub (`fkie-cad/socbed`) | Open-source testbed (verify repo license) | Yes (configurable per VM) | Yes — scripted brute-force & lateral movement | Ground-truth run logs | Requires running VirtualBox/Packer testbed |

## 3. Directory Structure Prepared

`ml/datasets/linux_auditd/` created with:
- `raw/`
- `processed/`
- `features/`
- `labels/`
- `reports/`
- `metadata/`
