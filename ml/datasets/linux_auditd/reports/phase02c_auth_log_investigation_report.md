# PHASE 02C — AIT-LDS Authentication Log and Ground-Truth Investigation

**Archive inspected:** `C:\Users\koyya\Downloads\russellmitchell.zip` (7,132,670,599 bytes; MD5 `78e9b7d169b438f03816019b52ab3ff7`; SHA-256 `2da85d89764afa4ea3aa2b7565d246ccba25681866a516ddd151834089b5ab4c`)
**Method:** Read-only ZIP entry inspection (no full extraction, archive unmodified, zero files copied into OneDrive).

---

## 1. Authentication Log Paths Discovered

- **`gather/` files:** **32** authentication log files (20 host `auth.log` / `auth.log.1` files + 12 Logstash daily `system.auth.log` files).
- **`labels/` files:** **1** ground-truth label file: `labels/intranet_server/logs/auth.log` (`2,536` bytes).

## 2. Per-File & Per-Host Metrics

| Path | Total Lines | SSH Accepted | SSH Failed | Invalid User | PAM Auth Fail | Sudo Lines | Unique IPs | Label File | Labeled Lines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| `gather/cloud_share/logs/auth.log` | 592 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/cloud_share/logs/auth.log.1` | 784 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/davey_mail/logs/auth.log` | 321 | 2 | 0 | 0 | 2 | 2 | 2 | No | 0 |
| `gather/davey_mail/logs/auth.log.1` | 1,027 | 7 | 0 | 0 | 10 | 486 | 1 | No | 0 |
| `gather/inet-dns/logs/auth.log` | 129 | 3 | 0 | 0 | 0 | 5 | 2 | No | 0 |
| `gather/inet-dns/logs/auth.log.1` | 355 | 4 | 0 | 0 | 0 | 145 | 1 | No | 0 |
| `gather/inet-firewall/logs/auth.log` | 92 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/inet-firewall/logs/auth.log.1` | 124 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/internal_share/logs/auth.log` | 92 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/internal_share/logs/auth.log.1` | 124 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/intranet_server/logs/auth.log` | 272 | 1 | 0 | 0 | 0 | 4 | 1 | **Yes** | **8** |
| `gather/intranet_server/logs/auth.log.1` | 356 | 2 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/mail/logs/auth.log` | 275 | 1 | 0 | 0 | 4 | 0 | 1 | No | 0 |
| `gather/mail/logs/auth.log.1` | 360 | 2 | 0 | 0 | 1 | 0 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-20-system.auth.log` | 1,164 | 11 | **1** | 0 | 0 | 928 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-21-system.auth.log` | 55 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-22-system.auth.log` | 52 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-23-system.auth.log` | 56 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-24-system.auth.log` | 53 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/internal-share/2022-01-25-system.auth.log` | 53 | 4 | 0 | 0 | 0 | 12 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-20-system.auth.log` | 895 | 14 | 0 | 0 | 0 | 690 | 3 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-21-system.auth.log` | 165 | 2 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-22-system.auth.log` | 148 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-23-system.auth.log` | 158 | 1 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-24-system.auth.log` | 157 | 0 | 0 | 0 | 0 | 4 | 1 | No | 0 |
| `gather/monitoring/logs/logstash/intranet-server/2022-01-25-system.auth.log` | 115 | 8 | 0 | 0 | 0 | 21 | 1 | No | 0 |
| `gather/morris_mail/logs/auth.log` | 320 | 2 | 0 | 0 | 1 | 2 | 2 | No | 0 |
| `gather/morris_mail/logs/auth.log.1` | 779 | 5 | 0 | 0 | 3 | 264 | 1 | No | 0 |
| `gather/vpn/logs/auth.log` | 92 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/vpn/logs/auth.log.1` | 124 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `gather/webserver/logs/auth.log` | 258 | 0 | 0 | 0 | 0 | 0 | 1 | No | 0 |
| `gather/webserver/logs/auth.log.1` | 342 | 0 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| **TOTAL (32 files)** | **9,889** | **69** | **1** | **0** | **21** | **2,563** | — | **1 / 32** | **8** |

## 3. Label Coverage & Attack Categories

Only **`labels/intranet_server/logs/auth.log`** exists (**8 labeled lines** out of 9,889 total auth lines = **0.08%**):

- `escalate`: 8
- `escalated_command`: 5
- `escalated_sudo_command`: 5
- `attacker_change_user`: 4
- `escalated_sudo_session`: 3

All other **31** `auth.log*` files have **no** label file under `labels/`. Note that the single `ssh_failed` event (`2022-01-20-system.auth.log` on `internal-share`) and all **21** `pam_auth_failure` events (`davey_mail`: 12, `mail`: 5, `morris_mail`: 4) have **no ground-truth labels**.

- **SSH brute-force attacks:** 0 observed.
- **Password spraying attacks:** 0 observed.
- **Invalid-user attempts:** 0 observed.
- **Confirmed labeled attack category:** Post-compromise privilege escalation via `sudo` / `su` on `intranet_server` (8 lines).

## 4. Missing Fields & Format Differences

- `auth.log` is syslog/rsyslog format (not Linux `auditd` `type=USER_AUTH` key-value format), so it lacks native auditd fields (`audit_event_id`, `auid`, `euid`, `syscall`, `exe`, `serial`).
- Most files contain only `0–2` unique IP addresses (max `3` in `intranet-server/2022-01-20-system.auth.log`), which is far too sparse for source-IP behavioral modeling.
- `auth.log.1` files reflect rotated logs with sparse or zero IP addresses on 7 hosts.

## 5. AIT-LDS Russell Mitchell Training Suitability

**Verdict: NOT SUFFICIENT for Phase 03 ML training.**

Combining Phase 02B (`audit.log`) and Phase 02C (`auth.log`):
- Total labeled authentication/privilege-escalation events across both sources: **6** (`audit.log`) + **8** (`auth.log`) = **14 events** (single attack scenario: `sudo`/`su` privilege escalation on `intranet_server`).
- Failed SSH logins: **0** in `audit.log`, **1** unlabeled in `auth.log`.
- SSH brute-force / password spraying / invalid-user attempts: **0**.
- Normal vs. suspicious class balance and IP diversity are completely insufficient to train or validate a generalizable Linux authentication anomaly detector.

## 6. Twente 2014 Dataset Comparison (COMIDDS)

Official reference: <https://wdahijs0usir8tka.github.io/COMIDDS/content/datasets/twente_2014/>

| Criterion | AIT-LDS v2.0 (Russell Mitchell) | Twente 2014 (University of Twente / SSHCure) |
| --- | --- | --- |
| Primary log format | Linux `audit.log` + syslog `auth.log` | Flow-based (`NetFlow` / `IPFIX`) + honeypot-correlated SSH traces |
| SSH brute-force coverage | None (0 brute-force, 1 unlabeled fail) | Strong (real-world SSH brute-force & scan activity) |
| Ground-truth labels | Line-level JSON (`escalate` only, 8 lines) | Flow/alert-level SSH attack correlation |
| Linux `auditd` compatibility | High (native `audit.log`, but sparse auth) | **Low** — lacks `auditd` `USER_AUTH`, `uid`/`auid`, `pam`, `sudo`, `tty`, `exe` |
| License / Access | Public Zenodo (CC BY 4.0) | Academic/research access (typically 4TU / CC BY-NC or upon request) |
| Suitability as primary `auditd` model source | Insufficient attack diversity | Unsuitable for host-level `auditd` (better for **network flow** SSH detection only) |

## 7. Dataset Architecture Separation

Keep all three sources strictly separated:
1. **Linux `auditd` events** (`audit.log`) — Phase 01 `linux_auditd_parser.py` + `linux_auditd_features.py`.
2. **Linux `auth.log` / syslog events** — requires a separate syslog parser; do not mix with `auditd` or fabricate `auid`/`euid`/`syscall`.
3. **SSH network flow events** (e.g., Twente 2014 NetFlow/IPFIX) — incompatible with host-level authentication schemas; do not feed into `auditd` training sets.

## 8. Final Recommendation for Phase 03 Readiness

**STOP — Do NOT start Phase 03 ML training yet.**

Recommended next steps (awaiting approval before any download):
1. Acquire a labeled **host-level** Linux authentication dataset containing real SSH brute-force, password spraying, failed-then-success logins, and normal logins (e.g., remaining AIT-LDS v2.0 scenarios with SSH/auth attacks such as `fox`, `harrison`, `santos`, `shaw`, `wardbeck`, `wheeler`, `wilson` — inspect metadata before downloading — or dedicated OpenSSH/auditd benchmark logs like **Loghub Linux** + controlled lab attack captures).
2. Keep `russellmitchell.zip` untouched outside OneDrive as a supplementary privilege-escalation/baseline reference.
3. Keep `cyber_black_sentinel_20ip_authentication_logset_v2.log` strictly as a parser/deterministic regression fixture (excluded from ML train/val/test splits).
4. Keep Sentinel's current two-category **Rule-Based** Linux `auditd` pipeline active until a properly labeled host-level training corpus is approved and verified.
