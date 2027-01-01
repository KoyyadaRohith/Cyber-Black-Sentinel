# PHASE 02D — Remaining AIT-LDS Dataset Suitability Investigation

**Official sources inspected (metadata only — no new archives downloaded):**
- **AIT-LDS V2.0:** <https://zenodo.org/records/5789064> (`DOI: 10.5281/zenodo.5789064`, License: `cc-by-nc-sa-4.0`)
- **AIT-LDS V1.1 / V1.0:** <https://zenodo.org/records/4264796> (`DOI: 10.5281/zenodo.4264796`, License: `cc-by-nc-sa-4.0`)
- **Twente 2014 (COMIDDS):** <https://wdahijs0usir8tka.github.io/COMIDDS/content/datasets/twente_2014/>

---

## 1. AIT-LDS V2.0 Official Archive Inventory (All 8 Scenarios)

Total V2.0 compressed size: **121.67 GiB** (**200 GB** unpacked). Remaining 7 un-downloaded archives: **115.03 GiB** (**186 GB** unpacked).

| Archive | Compressed Size | Unpacked Size | MD5 Checksum | Simulation Window (UTC) | Attack Window (UTC) | Scan Volume | Official Note |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| `fox.zip` | 14.75 GiB (`15,837,626,707` B) | 26 GB | `b6cd133398fbed6f3e7434dafbc45756` | `2022-01-15 00:00` – `2022-01-20 00:00` | `2022-01-18 11:59` – `13:15` | High | — |
| `harrison.zip` | 15.62 GiB (`16,773,705,987` B) | 27 GB | `4fbe3dd17a194776b2851116f8b51380` | `2022-02-04 00:00` – `2022-02-09 00:00` | `2022-02-08 07:07` – `08:38` | High | — |
| `russellmitchell.zip` *(downloaded)* | 6.64 GiB (`7,132,670,599` B) | 14 GB | `78e9b7d169b438f03816019b52ab3ff7` | `2022-01-21 00:00` – `2022-01-25 00:00` | `2022-01-24 03:01` – `04:39` | Low | Inspected in 02B/02C |
| `santos.zip` | 9.32 GiB (`10,004,843,924` B) | 17 GB | `fbd2663a41c83f345aa08a7fb11a6c6c` | `2022-01-14 00:00` – `2022-01-18 00:00` | `2022-01-17 11:15` – `11:59` | Low | — |
| `shaw.zip` | 16.39 GiB (`17,594,549,155` B) | 27 GB | `872bbec7ffe12f14e06364e328a96088` | `2022-01-25 00:00` – `2022-01-31 00:00` | `2022-01-29 14:37` – `15:21` | Low | Data exfiltration not visible in DNS logs |
| `wardbeck.zip` | 15.98 GiB (`17,163,231,368` B) | 26 GB | `ff524634e64c7779def2eb804e8c52ac` | `2022-01-19 00:00` – `2022-01-24 00:00` | `2022-01-23 12:10` – `12:56` | Low | — |
| `wheeler.zip` | 18.25 GiB (`19,593,129,576` B) | 30 GB | `e3f5605d867fcc644f93ae6c736cdb30` | `2022-01-26 00:00` – `2022-01-31 00:00` | `2022-01-30 07:35` – `17:53` | High | No password cracking in attack chain |
| `wilson.zip` | 24.72 GiB (`26,544,770,737` B) | 39 GB | `952dd37cb262ef0054ad6d5371bdbe70` | `2022-02-03 00:00` – `2022-02-09 00:00` | `2022-02-07 10:57` – `11:49` | High | — |

### Shared Attack Chain Across All 8 AIT-LDS V2.0 Scenarios

Per the official Zenodo description:
1. Scans (`nmap`, `WPScan`, `dirb`)
2. Webshell upload (`CVE-2020-24186`)
3. Password cracking (**John the Ripper** — offline cracking; omitted in `wheeler`)
4. Privilege escalation (`su` / `sudo`)
5. Remote command execution
6. Data exfiltration (`DNSteal`; absent from DNS logs in `shaw`)

> **Critical finding:** None of the 8 AIT-LDS V2.0 scenarios specifies **SSH brute-force** or **password-spraying** attacks. All 7 remaining archives execute the **same attack chain** (with different timing/scan volume) as `russellmitchell.zip`.

---

## 2. Dataset Suitability Comparison Table

| Dataset Name | Archive Size | Auth Record Count (Known) | Normal-Labeled | Suspicious-Labeled | SSH Coverage | Auditd Coverage | Available Attack Categories | Label Reliability | Training Suitability |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **AIT-LDS V2.0 — `russellmitchell`** *(verified 02B/02C)* | 6.64 GiB (14 GB unpacked) | `audit.log`: 3,048 lines (2 labeled hosts); `auth.log`: 9,889 lines (32 files) | Unlabeled lines within sim window | `audit.log`: 6 auth/priv-esc; `auth.log`: 8 priv-esc lines | 69 accepted, 1 unlabeled failed, 0 invalid user | Yes (native `audit.log`, sparse IP) | Scans, webshell, John the Ripper, `su`/`sudo` priv-esc, RCE, DNSteal | **High** (rule-based JSON line-number labels, sim-trimmed) | **Insufficient** alone for auth/SSH ML |
| **AIT-LDS V2.0 — `fox`, `harrison`, `santos`, `shaw`, `wardbeck`, `wheeler`, `wilson`** | 9.32–24.72 GiB each (115.03 GiB total; 186 GB unpacked) | Unknown until downloaded (same Kyoushi testbed structure) | Same rule (unlabeled in sim window) | Unknown (expected single-host `su`/`sudo` priv-esc per scenario) | Expected sparse background SSH only (no SSH attack in spec) | Yes (native `audit.log` on all hosts) | Same chain: scans, webshell, John the Ripper (not `wheeler`), priv-esc, RCE, DNSteal | **High** (line-number JSON + labeling rules) | **Marginal** — adds `su`/`sudo` priv-esc hosts, **NOT** SSH brute-force / spraying |
| **AIT-LDS V1.1 (`AIT-LDS-v1_1.zip`)** | 3.17 GiB (`3,404,722,917` B) | Unknown until downloaded (4 web/mail servers) | Unlabeled lines | Unknown | Unconfirmed (Hydra targets Horde/SMTP; SSH not specified) | Yes (zipped `audit.log`, CR fixed in V1.1) | `nmap`, `nikto`, `smtp-user-enum`, **Hydra brute-force**, Horde webshell (`CVE-2019-9858`), Exim priv-esc (`CVE-2019-10149`), cookie webshell (`CVE-2019-16885`) | **Medium–Low** (two automated labels/line; explicitly *no manual corrections*) | **Low–Medium** — smaller download, but weak label precision & web/mail focus |
| **Twente 2014 (COMIDDS)** | N/A (external academic request) | Flow-level (not host auth records) | Flow-level benign | Flow-level SSH attacks | **High** (real-world SSH brute-force & scans) | **None** (`NetFlow`/`IPFIX`, no `USER_AUTH`/`auid`/`euid`/`sudo`/`tty`) | SSH brute-force & scanning | Medium (honeypot-correlated flow alerts) | **Incompatible** with host-level `auditd` schema (network-flow only) |

---

## 3. Architecture Separation

Keep schemas strictly separated — never combine incompatible fields or fabricate missing attributes:
- **Host-level Linux `auditd` (`audit.log`):** `type=USER_AUTH`, `uid`, `auid`, `euid`, `ses`, `exe`, `terminal`, `res` → AIT-LDS V2.0/V1.1.
- **Host-level Linux syslog (`auth.log`):** `sshd`/`pam`/`sudo` text lines → lacks native `auditd` serials, `auid`, `euid`, `exe`.
- **Network-flow SSH (`NetFlow`/`IPFIX`):** Twente 2014 → lacks usernames, PAM outcomes, UIDs, terminals, and local privilege escalation.

---

## 4. Final Decision & Capability Matrix

**Recommendation:** **Do NOT download the remaining 115.03 GiB of AIT-LDS V2.0** (they repeat the exact same non-SSH attack chain). Do **NOT** mix Twente 2014 NetFlow records into Linux `auditd` models.

| Detection Objective | AIT-LDS V2.0 (All 8) | AIT-LDS V1.1 | Twente 2014 | Current Readiness |
| --- | :---: | :---: | :---: | --- |
| 1. SSH brute-force detection | **No** (offline John the Ripper only) | **No / Unverified** (Hydra targets webmail/SMTP) | Flow-only (not host logs) | **Blocked** — need host-level SSH attack corpus |
| 2. Password-spraying detection | **No** | **No** | Flow-only | **Blocked** — need host-level spraying corpus |
| 3. Linux `auditd` authentication detection | **Partial** (mostly normal + `su`/`sudo`, very sparse `source_ip`) | **Partial** (noisier automated labels) | **No** | **Partial** — insufficient failed-auth diversity |
| 4. Privilege-escalation detection (`su`/`sudo`) | **Yes** (multi-host, exact JSON labels) | **Yes** (Exim `CVE-2019-10149`) | **No** | **Supported** (if scoped narrowly to priv-esc) |
| 5. Normal vs. suspicious classification | **Narrow** (single attack pattern per host) | **Noisy** (uncorrected auto-labels) | Flow-only | **Not ready** for general auth ML |

### Recommended Next Step (Awaiting Approval)
1. **Option A (Recommended for SSH/Auth ML):** Acquire a compact, properly labeled **host-level** Linux authentication / OpenSSH dataset with real SSH brute-force, password spraying, and failed-then-success events (or generate a documented, controlled lab capture using real `auditd` + OpenSSH against an isolated VM).
2. **Option B (Narrow Scope Only):** If the team wants to train a **privilege-escalation-only** `auditd` model (not SSH brute-force), selectively download **1** additional small AIT-LDS V2.0 archive (`santos.zip`, `9.32 GiB`) to combine with `russellmitchell.zip` for cross-scenario validation.
3. **In the meantime:** Keep Sentinel's verified two-category **Rule-Based** Linux `auditd` pipeline active, and keep `cyber_black_sentinel_20ip_authentication_logset_v2.log` strictly as a parser/regression fixture.

No models were trained, no new archives were downloaded, no raw files were extracted/modified, and no production code or `Cyber Black LogX` files were touched.
