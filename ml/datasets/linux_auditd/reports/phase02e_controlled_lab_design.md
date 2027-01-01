# PHASE 02E — Controlled Linux Authentication Dataset Preparation (Lab Design v2)

**Status:** Design only — **NO** VMs created, **NO** software installed, **NO** scenarios executed, **NO** models trained.
**Alignment:** Built directly for Sentinel's Phase 01 parser (`ml/preprocessing/parsers/linux_auditd_parser.py`) and strictly causal feature extractor (`ml/feature_engineering/linux_auditd_features.py`).

---

## 1. Final VM Configuration & Lab Architecture

All VMs sit on an **isolated Host-Only / Internal virtual network** (`192.168.56.0/24`) with **no NAT, no bridged adapter, no internet access, and no connection to production systems**. Clean baseline snapshots are taken before scenario execution.

| VM | Role | OS (Primary Match) | vCPU / RAM / Disk | Static IP (Host-Only) | Key Services |
| --- | --- | --- | --- | --- | --- |
| `vm-target-01` | Primary Target (`train` / `val`) | **Ubuntu Server 22.04 LTS** | 2 vCPU / 2 GB RAM / 20 GB | `192.168.56.10` | `openssh-server`, `auditd`, `rsyslog`, `sudo`, `chrony` (client) |
| `vm-target-02` | Secondary Target (**primary unseen-host `test` split**) | **Ubuntu Server 22.04 LTS** *(identical config to `vm-target-01`)* | 2 vCPU / 2 GB RAM / 20 GB | `192.168.56.11` | `openssh-server`, `auditd`, `rsyslog`, `sudo`, `chrony` (client) |
| `vm-client-01` | Benign Users, Local NTP & Authorized Runner | **Ubuntu Server 22.04 LTS** | 2 vCPU / 2 GB RAM / 15 GB | `192.168.56.20` (+ aliases `.21–.29`) | `openssh-client`, `chrony` (local clock server), Python 3 (`paramiko`) |
| `vm-target-03-debian` *(optional)* | **Separate cross-distribution evaluation** (not part of primary `train`/`val`/`test`) | Debian 12 (Bookworm) | 2 vCPU / 2 GB RAM / 20 GB | `192.168.56.12` | `openssh-server`, `auditd`, `rsyslog`, `sudo`, `chrony` (client) |

### Network Topology

```text
[ Isolated Host-Only Network: 192.168.56.0/24 — NO Internet / NO Production Connections ]
   ├── vm-client-01 (192.168.56.20, aliases .21-.29)  [Local chrony NTP server: stratum 10, UTC]
   │      ├── Multi-wave benign SSH/PAM/sudo user sessions
   │      └── Scheduled, manifest-logged suspicious auth test waves
   ├── vm-target-01 (192.168.56.10)  ── Ubuntu 22.04 LTS (identical baseline) ── train / val
   ├── vm-target-02 (192.168.56.11)  ── Ubuntu 22.04 LTS (identical baseline) ── primary unseen-host test
   └── vm-target-03-debian (192.168.56.12, OPTIONAL) ── Debian 12 ── cross-distro evaluation only
```

### Time Synchronization (Offline UTC Local Clock Source)

Because the Host-Only network has **no internet access**:
1. Sync host machine clock to accurate UTC before starting the lab.
2. Configure `chrony` on `vm-client-01` as an offline local NTP master (`local stratum 10`, `allow 192.168.56.0/24`).
3. Configure `chrony` on `vm-target-01`, `vm-target-02` (and optional `vm-target-03-debian`) to sync solely from `192.168.56.20` (`server 192.168.56.20 iburst`) in **UTC** (`timedatectl set-timezone UTC`).
4. Verify clock offset `< 50 ms` across all VMs via `chronyc tracking` before **each** collection wave and record the offset in `metadata/lab_environment.json`.

### Accounts Provisioned (Identical Across Primary Targets)

- **Standard users (non-privileged):** `alice`, `bob`, `charlie`, `devuser`, `analyst`
- **Service accounts (key/local automation):** `svc_backup`, `svc_deploy`, `svc_monitor`
- **Privileged / admin accounts:** `root` (lab-only policy), `opsadmin` (member of `sudo`)

---

## 2. Required Linux Software

| Software | Purpose |
| --- | --- |
| `openssh-server` / `openssh-client` | Genuine SSH auth (`USER_AUTH`, `USER_LOGIN`, `USER_START`, `USER_END`) |
| `auditd` + `audispd-plugins` | Kernel & userspace authentication/privilege logs (`/var/log/audit/audit.log`) |
| `rsyslog` | Syslog authentication records (`/var/log/auth.log`) |
| `chrony` | Consistent offline UTC time synchronization across all VMs |
| `python3` + `paramiko` (`vm-client-01` only) | Reproducible, rate-controlled, manifest-emitting multi-wave scenario runner |
| Hypervisor | VirtualBox / VMware Workstation / Hyper-V (Host-Only switch + clean snapshots) |

---

## 3. Expanded Multi-Wave Scenario Plan

To avoid overfitting to a single user, IP, or time burst, run every scenario across **3–4 independent waves** spanning different time periods, rotating:
- Target **users** (`alice`, `bob`, `charlie`, `devuser`, `analyst`, `svc_*`, `opsadmin`, `root`)
- **Authentication sessions** (separate SSH connections, PIDs, terminals, auth methods: key vs. password)
- **Source IP aliases** (`192.168.56.21–.29`)
- **Time periods** (distinct collection windows separated by **>= 10-minute cooldown gaps**, exceeding Phase 01's `300s` rolling and `600s` fail-then-success windows)

### A. Normal Activity Scenarios (`NORMAL`)

| Scenario ID | Category | Waves | Rotating Users / Source IPs | Description | Target Volume |
| --- | --- | :---: | --- | --- | ---: |
| `N-01` | Successful SSH login (key & password) | 4 | All 5 standard users across `.21–.25` | Regular logins across varied intervals (morning/afternoon simulated pacing) | 600–900 events |
| `N-02` | Normal logout (`USER_END` / `CRED_DISP`) | 4 | Paired with `N-01` sessions | Clean disconnects after benign commands (`ls`, `uptime`, `df -h`, `whoami`) | Paired with `N-01` |
| `N-03` | Regular user local/PAM auth | 3 | Standard users + local TTY/cron | Routine PAM auth, session open/close, screen/cron authentication cycles | 250–350 events |
| `N-04` | Legitimate `sudo` activity | 3 | `opsadmin` across `.22`, `.24` | Approved administrative commands (`systemctl status`, `journalctl`, `apt update`) | 200–300 events |
| `N-05` | Service account activity | 4 | `svc_backup`, `svc_deploy`, `svc_monitor` (`.26–.28`) | Automated key-based SSH logins, short task execution, clean exit | 250–350 events |
| `N-06` | Isolated typo failure (hard negative) | 3 | Rotating standard users (`.21–.25`) | Single accidental wrong password followed by immediate valid login (`> 10 min` from bursts) | 60–100 events |

### B. Suspicious Activity Scenarios (`SUSPICIOUS` — Authorized Lab Only)

| Scenario ID | Category | Waves | Rotating Users / Source IPs | Description | Target Volume |
| --- | --- | :---: | --- | --- | ---: |
| `S-01` | Repeated failed auth (brute force) | 4 | 1 IP per wave (`.21`, `.23`, `.27`, `.29`); rotate target user | 10–30 consecutive failed SSH passwords inside `< 120s` (distinct sessions) | 300–450 events |
| `S-02` | Invalid-user attempts | 3 | Rotating `.24`, `.28`, `.29` | SSH attempts against non-existent accounts (`guest`, `test123`, `oracle`, `postgres`, `hadoop`) | 200–320 events |
| `S-03` | Password spraying | 3 | Rotating `.22`, `.25`, `.29` | 1–2 common wrong passwords across 5–8 valid accounts inside `< 300s` | 200–320 events |
| `S-04` | Failed auth followed by success | 3 | Rotating `(ip, user)` pairs | 5–12 failed SSH attempts followed by successful login on same `(source_ip, username)` within `< 600s` | 120–180 events |
| `S-05` | Privileged account misuse | 3 | Unexpected client IPs (`.27–.29`) | Repeated failed SSH logins targeting `root` and `opsadmin` | 180–280 events |
| `S-06` | Suspicious `sudo` / `su` activity | 3 | Rotating non-admin users (`alice`, `bob`, `devuser`) | Repeated failed `sudo`/`su` attempts toward `root` and unauthorized privilege switches | 150–240 events |

---

## 4. Collection Procedure

1. **Snapshot & time check:** Confirm Host-Only networking is enabled (no NAT/bridge), revert targets to clean snapshots if re-running, verify `chronyc tracking` offset `< 50 ms` on all VMs in UTC.
2. **Freeze log rotation:** Disable `logrotate` during active collection waves so line numbers remain stable.
3. **Execute waves sequentially:** Run each normal and suspicious wave from `vm-client-01` with `>= 10-minute` cooldown gaps. The runner script appends every wave's exact metadata to `metadata/scenario_manifest.jsonl`.
4. **Collect raw logs untouched:** Copy intact `/var/log/audit/audit.log` and `/var/log/auth.log` from each target via `scp` into read-only `raw/<host_id>/` directories (keep `vm-target-03-debian` under a separate `raw/optional_debian/` folder if run).
5. **Freeze SHA-256 checksums:** Generate `metadata/checksums.sha256` immediately after collection; never modify original raw files.
6. **Keep formats separate:** Parse `audit.log` with Phase 01 `linux_auditd_parser.py` and keep `auth.log` separate (do not merge incompatible syslog fields or fabricate `auid`/`euid`/`exe`).
7. **Group with full provenance:** When calling `group_auditd_records()`, preserve:
   - `audit_event_id` (timestamp + serial number)
   - `source_file` (exact raw file path)
   - `source_line_numbers` (array of **all** 1-based original line numbers belonging to the grouped event)
   - `raw_records` (original unmodified audit lines)
8. **Align independent ground-truth labels:** Match labels strictly from `scenario_manifest.jsonl` (never from Sentinel's rules or ML predictions). If a grouped event spans multiple lines with conflicting or unattributed timestamps/scenarios, quarantine it into `labels/uncertain_records.jsonl`.

---

## 5. Ground-Truth Labelling & Provenance

Each entry in `metadata/scenario_manifest.jsonl` records:
- `scenario_id` (`N-01`–`N-06`, `S-01`–`S-06`) and `wave_id` (`W1`–`W4`)
- `host_id` (`vm-target-01`, `vm-target-02`, or optional `vm-target-03-debian`)
- `session_id` (runner-assigned unique authentication session identifier)
- `activity_category`
- `start_timestamp_utc` / `end_timestamp_utc` (ISO-8601 UTC, ms precision)
- `source_ip` and `target_username`
- `raw_log_file`
- `original_event_id` (audit serial reference once matched) and `line_references` (1-based line numbers)
- `expected_label`: strictly `NORMAL` or `SUSPICIOUS` (independent of Sentinel's rules/ML)
- `scenario_description`

Uncertain, setup, boot, or unattributed lines are labeled `UNCERTAIN` and stored separately in `labels/uncertain_records.jsonl`.

---

## 6. Dataset Storage Structure & Leakage-Safe Splits

```text
ml/datasets/linux_auditd/lab_v1/
├── raw/
│   ├── vm-target-01/            # Read-only Ubuntu 22.04 audit.log & auth.log
│   ├── vm-target-02/            # Read-only Ubuntu 22.04 audit.log & auth.log
│   └── optional_debian/         # Optional separate cross-distro test (not mixed into primary splits)
├── processed/
│   ├── auditd_normalized.jsonl  # Includes audit_event_id + source_line_numbers[]
│   └── auth_syslog_normalized.jsonl
├── features/
│   └── linux_auditd_causal_features.jsonl
├── labels/
│   ├── ground_truth_labels.jsonl
│   └── uncertain_records.jsonl
├── splits/
│   ├── train.jsonl              # vm-target-01 earlier waves (~75%, chronological)
│   ├── val.jsonl                # vm-target-01 later waves (~25%, chronological + cooldown gap)
│   └── test.jsonl               # vm-target-02 (primary unseen-host Ubuntu 22.04 test)
├── metadata/
│   ├── scenario_manifest.jsonl
│   ├── checksums.sha256
│   └── lab_environment.json     # Includes VM config, chrony offsets & OS versions
└── reports/
    ├── missing_fields_report.md
    ├── duplicate_and_leakage_audit.md
    └── dataset_coverage_summary.md  # Sessions, classes, hosts, scenarios
```

- Deduplicate exact `(host_id, event_timestamp, audit_event_id, event_type)` tuples before splitting.
- Keep `cyber_black_sentinel_20ip_authentication_logset_v2.log` strictly **outside** all ML splits (parser/regression fixture only).

---

## 7. Security Precautions & Strict Boundaries

- **Strict network isolation:** Host-Only switch (`192.168.56.0/24`) only; no NAT, no bridged adapter, no internet.
- **Hardcoded target allowlist:** Runner scripts permit only `192.168.56.10`, `192.168.56.11` (and optional `.12`).
- **Disposable credentials:** Lab-only generated passwords/SSH keys; never commit secrets.
- **Untouched production environment:** Existing Sentinel production models, database schemas, RLS policies, Windows/Zeek pipelines, and `Cyber Black LogX` remain completely untouched.

---

## 8. Estimated Storage Requirements

| Component | Estimated Size |
| --- | ---: |
| 3 primary VM disks (thin-provisioned; +1 optional Debian) | ~25–40 GB (+10–15 GB if optional Debian added) |
| Raw `audit.log` + `auth.log` (primary targets) | **5–30 MB** |
| Normalized JSONL + features + labels + splits | **15–50 MB** |
| **Total dataset footprint** | **< 100 MB** |

---

## 9. Dataset Readiness Criteria & Required Reporting

> **Important:** **`2,000` grouped `auditd` events is an *initial experimental minimum*** to start baseline Phase 03 prototyping — it is **NOT** a guarantee of production readiness.

### Readiness Gate (Experimental Phase 03 Start)
- [ ] All 6 normal (`N-01`–`N-06`) and 6 suspicious (`S-01`–`S-06`) scenarios executed across **multiple waves** with rotated users, sessions, source IPs, and time windows.
- [ ] Both primary targets (`vm-target-01`, `vm-target-02`) confirmed on identical **Ubuntu 22.04 LTS** baseline and UTC clock offset `< 50 ms`.
- [ ] Original `audit.log` and `auth.log` preserved read-only with verified SHA-256 checksums.
- [ ] `>= 2,000` grouped `auditd` events (**experimental minimum only**), each class `>= 25%`.
- [ ] Original `audit_event_id` and `source_line_numbers[]` preserved on all grouped events.
- [ ] Ground-truth labels sourced exclusively from `scenario_manifest.jsonl` (zero dependency on Sentinel rules or ML).
- [ ] `< 5%` malformed/unparsed records in Phase 01 parser validation; `UNCERTAIN` records quarantined separately.
- [ ] Zero duplicate records across `train`/`val`/`test`, zero future-event leakage (`prev_ts < curr_ts`), and `vm-target-02` held completely untouched for unseen-host testing.

### Mandatory Coverage Report (`dataset_coverage_summary.md`)
Before starting Phase 03 training, generate and review:
1. **Independent session counts** (distinct SSH/PAM/sudo sessions per scenario & wave).
2. **Class distribution** (`NORMAL` vs. `SUSPICIOUS` vs. quarantined `UNCERTAIN`, by host and split).
3. **Host diversity** (primary Ubuntu 22.04 unseen-host breakdown; separate optional Debian 12 cross-distro breakdown if collected).
4. **Scenario coverage** (event count, unique users, unique source IPs, wave count, and missing-field rates for every `N-01`–`N-06` and `S-01`–`S-06`).

---

**STOP — Design updated. No VMs created, no software installed, and no scenarios executed. Waiting for approval before implementation.**
