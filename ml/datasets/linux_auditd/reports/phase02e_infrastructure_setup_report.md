# PHASE 02E — Lab Infrastructure Setup Report

**Status:** Isolated VirtualBox VM infrastructure **provisioned & validated at hypervisor level**. Guest OS installation (`Ubuntu Server 22.04 LTS` ISO) and in-guest service verification (`chrony`, `openssh-server`, `auditd`, static IPs, ping/SSH isolation tests) are **pending** because no Ubuntu 22.04 ISO is currently present on the host.

**Date:** 2027-01-01
**Safeguards honored:** No production Sentinel code, DB schemas, RLS policies, ML artifacts, Windows/Zeek pipelines, `Cyber Black LogX`, existing VMs, or `russellmitchell.zip` were modified. No scenarios executed; no data collected.

---

## 1. Host System Inspection

| Metric | Observed Value | Assessment |
| --- | --- | --- |
| **OS** | Microsoft Windows 11 Home Single Language | Full Hyper-V Manager unavailable; **Oracle VirtualBox** is the active platform |
| **CPU** | `13th Gen Intel(R) Core(TM) i5-13450HX` (10 cores / 16 logical processors) | Sufficient for 3 × 2 vCPU VMs |
| **Virtualization** | `Hyper-V Requirements: A hypervisor has been detected`; `Virtualization-based security: Status: Running` | VT-x active under Windows Hypervisor Platform (`VirtualizationFirmwareEnabled` reports `False` due to active VBS/hypervisor) |
| **RAM** | **16,069 MB total** (`15.69 GB`); **`4,362–4,483 MB` (`~4.3 GB`) free at inspection** | **Resource caution:** Running all 3 × `2 GB` VMs simultaneously requires `~6 GB` RAM + host overhead; close heavy desktop apps before booting all 3 VMs concurrently |
| **Disk (`C:`)** | `452.81 GB` total; **`148.97 GB` free** | Sufficient for 3 dynamic VDI disks (`~25–40 GB` actual, `55 GB` max thin) |
| **Hypervisor** | **Oracle VirtualBox `7.2.6r172322`** (`C:\Program Files\Oracle\VirtualBox\VBoxManage.exe`) | Installed and operational (`wsl.exe` also present; not used) |
| **Existing VMs (untouched)** | `ubuntu-24.04-lts-amd64` (`{2f11accc-...}`), `kali-linux-2026.3-virtualbox-amd64` (`{2d792251-...}`) | Preserved untouched |
| **Local Ubuntu 22.04 ISO** | **None found** in `Downloads`, `VirtualBox VMs`, `Desktop`, or `Documents` | Manual download / user approval required before OS install |

---

## 2. Host-Only Network Configuration (`192.168.56.0/24`)

Inspected existing VirtualBox Host-Only adapter:

- **Adapter Name:** `VirtualBox Host-Only Ethernet Adapter`
- **Host IP / Mask:** `192.168.56.1` / `255.255.255.0` (`/24`)
- **Status:** `Up` (MediumType: `Ethernet`, Wireless: `No`)
- **DHCP Server:** Enabled for **`192.168.56.101` – `192.168.56.254`** (`Dhcpd IP: 192.168.56.100`)
- **Static IP Safety:** Lab static IPs **`.10`, `.11`, `.20` (and aliases `.21–.29`)** sit completely outside the DHCP pool — zero conflict.
- **Isolation:** **No NAT**, **no bridged adapter**, **no internet route** attached to any lab VM.

---

## 3. Provisioned Virtual Machines & Validation Results

All three VMs were registered under `C:\Users\koyya\VirtualBox VMs\` with identical isolation flags (`nic1=hostonly`, `nic2-4=none`, `rtcuseutc=on`, `clipboard=disabled`, `draganddrop=disabled`, `audio=off`, `usb=off`).

| VM Name | UUID | Planned IP | OS Type | vCPU | RAM | Disk (Dynamic VDI) | NIC1 | NIC2–4 | RTC UTC | Snapshot |
| --- | --- | --- | --- | ---: | ---: | ---: | --- | --- | :---: | --- |
| `vm-target-01` | `7a6f1098-6c70-4520-ac70-30499ace8066` | `192.168.56.10` | `Ubuntu_64` | 2 | `2048 MB` | `20 GB` (`20480 MB`) | `hostonly` (`VirtualBox Host-Only Ethernet Adapter`) | `none` | `on` | `pre-os-baseline` |
| `vm-target-02` | `e1fcae0d-b5ca-4abb-8faa-7f33462e9d05` | `192.168.56.11` | `Ubuntu_64` | 2 | `2048 MB` | `20 GB` (`20480 MB`) | `hostonly` (`VirtualBox Host-Only Ethernet Adapter`) | `none` | `on` | `pre-os-baseline` |
| `vm-client-01` | `6bf68d25-a4c8-4d8b-a6d0-d88bef869362` | `192.168.56.20` *(aliases `.21–.29`)* | `Ubuntu_64` | 2 | `2048 MB` | `15 GB` (`15360 MB`) | `hostonly` (`VirtualBox Host-Only Ethernet Adapter`) | `none` | `on` | `pre-os-baseline` |

### Target VM Baseline Parity Check
`VBoxManage showvminfo --machinereadable` confirmed **`vm-target-01` and `vm-target-02` are identical** in:
- `ostype="Ubuntu (64-bit)"`, `memory=2048`, `cpus=2`, `rtcuseutc="on"`, `nic1="hostonly"`, `nic2-4="none"`, `clipboard="disabled"`, `draganddrop="disabled"`, `20 GB` SATA VDI, snapshot `pre-os-baseline`.

### Snapshots Created
- `vm-target-01`: `pre-os-baseline` (`5889efb9-6a7a-42d5-959c-4c7d1da3497e`)
- `vm-target-02`: `pre-os-baseline` (`6116fab9-b86f-46e4-876b-310ec54567cc`)
- `vm-client-01`: `pre-os-baseline` (`38dd97f9-9252-4b22-b6e4-5a6d097401dc`)

---

## 4. Validation Checklist Status

| Requirement | Status | Details |
| --- | :---: | --- |
| VM names, OS type, CPU, RAM, disk | **PASS** | Verified via `VBoxManage showvminfo` |
| Host-Only network (`192.168.56.0/24`) | **PASS** | Verified via `VBoxManage list hostonlyifs` |
| Absence of NAT & bridged adapters | **PASS** | `nic1=hostonly`, `nic2-4=none` on all 3 VMs |
| Lab ↔ host isolation hardening | **PASS** | Clipboard, drag-and-drop, USB, audio disabled |
| VM snapshots / recovery points | **PASS** | `pre-os-baseline` created on all 3 VMs |
| Guest OS installed (`Ubuntu Server 22.04 LTS`) | **PENDING** | No local ISO found; requires user-supplied/approved ISO |
| Static IP netplan & `192.168.56.10/.11/.20` | **PENDING** | Requires booted guest OS |
| Offline `chrony` UTC sync (`< 50 ms` offset) | **PENDING** | Requires booted guest OS (`rtcuseutc=on` already set) |
| Lab-only connectivity & internet-blocked test | **PENDING** | Requires booted guest OS |
| Optional Debian 12 VM | **DOC ONLY** | Not provisioned (see Section 6) |

---

## 5. Pending Manual Actions (After User Approval)

1. **Supply or approve downloading** `ubuntu-22.04.x-live-server-amd64.iso` (~2 GB, verify SHA-256 against Ubuntu official `SHA256SUMS`) and attach to each VM's SATA Port 1 DVD drive.
2. **Free host RAM** (`>= 7–8 GB` free) before booting all three `2 GB` VMs simultaneously.
3. **Install Ubuntu Server 22.04 LTS** identically on `vm-target-01`, `vm-target-02`, and `vm-client-01` (OpenSSH Server enabled, UTC timezone, no snaps/extras).
4. **Apply offline static Netplan config** (no `default` gateway / no DNS so zero internet egress):
   - `vm-target-01`: `192.168.56.10/24`
   - `vm-target-02`: `192.168.56.11/24`
   - `vm-client-01`: `192.168.56.20/24` (+ secondary addresses `.21–.29/24` for multi-source-IP waves — **not** treated as independent hosts)
5. **Configure offline `chrony` UTC master/client:**
   - On `vm-client-01`: `local stratum 10`, `allow 192.168.56.0/24`
   - On `vm-target-01` and `vm-target-02`: `server 192.168.56.20 iburst`
   - Verify `chronyc tracking` offset `< 50 ms` on both targets.
6. **Provision identical target accounts** (`alice`, `bob`, `charlie`, `devuser`, `analyst`, `svc_backup`, `svc_deploy`, `svc_monitor`, `opsadmin`, `root` lab policy) and confirm `auditd` + `rsyslog` active on both targets.
7. **Run connectivity & isolation verification:**
   - Confirm SSH/ping succeeds only between `.10`, `.11`, `.20`.
   - Confirm external ping (e.g., `8.8.8.8`) fails with *Network is unreachable*.
8. **Take post-install snapshot `os-clean-baseline`** on all 3 VMs before any scenario wave.

---

## 6. Optional Debian 12 VM Configuration (Documentation Only — Not Provisioned)

For optional separate cross-distribution evaluation **after** primary Ubuntu 22.04 evaluation:
- **VM Name:** `vm-target-03-debian`
- **OS:** Debian 12 (Bookworm) `amd64` netinst
- **Resources:** 2 vCPU, `2048 MB` RAM, `20 GB` dynamic VDI
- **Network:** `nic1=hostonly` (`VirtualBox Host-Only Ethernet Adapter`), static IP `192.168.56.12/24`, no gateway/DNS, `nic2-4=none`
- **Clock:** `chrony` client pointing to `192.168.56.20`, UTC
- **Isolation Rule:** Never mix into primary `train.jsonl`/`val.jsonl`/`test.jsonl`; store outputs separately under `raw/optional_debian/`.

---

## 7. Commands Executed Summary

- Host inspection: `Get-CimInstance Win32_Processor`, `Win32_OperatingSystem`, `Win32_LogicalDisk`, `systeminfo`, `Get-ChildItem` ISO check.
- VirtualBox inspection: `VBoxManage --version`, `list vms`, `list hostonlyifs`, `list dhcpservers`, `list systemproperties`.
- VM provisioning: `VBoxManage createvm`, `modifyvm`, `createmedium`, `storagectl`, `storageattach`, `snapshot take "pre-os-baseline"` for `vm-target-01`, `vm-target-02`, and `vm-client-01`.
- Validation: `VBoxManage showvminfo <vm> --machinereadable` across all three VMs.

---

**STOP — Infrastructure shells prepared and validated. Waiting for approval (and Ubuntu 22.04 ISO confirmation) before installing guest OSes or executing any scenarios.**
