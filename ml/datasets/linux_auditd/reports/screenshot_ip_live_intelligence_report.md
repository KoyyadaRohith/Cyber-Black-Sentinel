# Live Threat Intelligence Verification Report — 18 IPv4 Addresses

**Policy:** `sentinel_ti_status_v1` (AbuseIPDB `maxAgeInDays=30`, VirusTotal Public API paced at `15.5s`/request <= 4 req/min).
**Scope:** Verification and reporting only. Zero application code or ML artifact modifications, zero synthetic logs, zero ML detection claims, zero automatic rescans or abuse reports. The two truncated IPv6 addresses from the original screenshot were intentionally excluded.

## 1. Execution Summary

- **Total Unique IPv4 Processed:** **18 / 18**
- **VirusTotal API v3 Availability:** **18 / 18 COMPLETED**
- **AbuseIPDB API v2 Availability:** **18 / 18 COMPLETED**
- **Failed / Rate-Limited Lookups:** None (0 failures, 0 HTTP 429)
- **Final Combined Status Counts:** **HIGH: 13** | **MEDIUM: 4** | **LOW: 0** | **UNKNOWN: 1**

## 2. Summary Results Table

| IP | VT Malicious | VT Suspicious | VT Harmless | AbuseIPDB Score | Reports | TI Status | Checked At |
| --- | ---: | ---: | ---: | ---: | ---: | :---: | --- |
| `181.121.169.11` | 0 | 0 | 0 | 31% | 3 | **MEDIUM** | `2027-01-01T05:56:22.517625+00:00` |
| `106.251.244.178` | 12 | 4 | 47 | 100% | 2820 | **HIGH** | `2027-01-01T05:56:36.619710+00:00` |
| `35.210.115.3` | 5 | 5 | 49 | 100% | 983 | **HIGH** | `2027-01-01T05:56:51.854697+00:00` |
| `200.153.86.250` | 13 | 5 | 44 | 100% | 1237 | **HIGH** | `2027-01-01T05:57:07.415980+00:00` |
| `162.243.220.83` | 3 | 2 | 52 | 100% | 355 | **HIGH** | `2027-01-01T05:57:22.964009+00:00` |
| `85.155.15.188` | 10 | 4 | 46 | 100% | 7589 | **HIGH** | `2027-01-01T05:57:38.540619+00:00` |
| `222.124.14.234` | 10 | 5 | 49 | 100% | 137 | **HIGH** | `2027-01-01T05:57:54.221846+00:00` |
| `20.40.233.165` | 6 | 2 | 52 | 100% | 684 | **HIGH** | `2027-01-01T05:58:09.579506+00:00` |
| `77.239.124.216` | 8 | 4 | 48 | 100% | 2863 | **HIGH** | `2027-01-01T05:58:24.862000+00:00` |
| `152.32.211.199` | 5 | 2 | 51 | 100% | 271 | **HIGH** | `2027-01-01T05:58:40.787058+00:00` |
| `85.154.4.134` | 0 | 0 | 0 | 16% | 2 | **UNKNOWN** | `2027-01-01T05:58:55.872290+00:00` |
| `205.210.31.59` | 10 | 2 | 48 | 0% | 1416 | **HIGH** | `2027-01-01T05:59:11.525609+00:00` |
| `65.108.79.10` | 2 | 1 | 53 | 100% | 62 | **HIGH** | `2027-01-01T05:59:27.466765+00:00` |
| `138.84.40.76` | 0 | 1 | 55 | 26% | 3 | **MEDIUM** | `2027-01-01T05:59:42.422809+00:00` |
| `34.34.182.62` | 0 | 0 | 53 | 37% | 5 | **MEDIUM** | `2027-01-01T05:59:58.074980+00:00` |
| `111.88.86.48` | 2 | 2 | 52 | 100% | 284 | **HIGH** | `2027-01-01T06:00:13.636964+00:00` |
| `205.210.31.98` | 12 | 3 | 48 | 0% | 1817 | **HIGH** | `2027-01-01T06:00:29.037733+00:00` |
| `45.88.186.109` | 4 | 2 | 52 | 49% | 83 | **MEDIUM** | `2027-01-01T06:00:44.642618+00:00` |

## 3. Detailed Provider Context, Timestamps & Status Explanations

| IP | Country | ASN / AS Owner (VT) | ISP (AbuseIPDB) | VT Last Analysis (UTC) | AbuseIPDB Last Reported (UTC) | VT Ratio (Excl. Timeouts) | Combined Reason |
| --- | :---: | --- | --- | --- | --- | ---: | --- |
| `181.121.169.11` | PY | AS23201 Telecel S.A. | Telecel S.A. | `2026-11-18T05:13:41+00:00` | `2027-01-01T05:23:32+00:00` | 0/92 (0.0%) | AbuseIPDB confidence score 31% is in MEDIUM range (25-74%). |
| `106.251.244.178` | KR | AS3786 LG DACOM Corporation | LG DACOM Corporation | `2026-12-27T11:05:58+00:00` | `2027-01-01T05:45:33+00:00` | 12/92 (13.0%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `35.210.115.3` | BE | AS15169 Google LLC | Google LLC | `2026-12-30T23:11:41+00:00` | `2027-01-01T05:32:47+00:00` | 5/92 (5.4%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `200.153.86.250` | BR | AS10429 TELEFONICA BRASIL S.A | TELEFÔNICA BRASIL S.A | `2026-12-30T08:19:06+00:00` | `2027-01-01T05:54:20+00:00` | 13/92 (14.1%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `162.243.220.83` | US | AS14061 DigitalOcean, LLC | DigitalOcean, LLC | `2026-12-29T01:09:01+00:00` | `2027-01-01T05:23:32+00:00` | 3/92 (3.3%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `85.155.15.188` | DE | AS199457 SolidCore Hosting LTD | Solid Core Hosting LTD | `2026-12-31T06:35:01+00:00` | `2027-01-01T05:56:37+00:00` | 10/92 (10.9%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `222.124.14.234` | ID | AS7713 PT Telekomunikasi Indonesia | PT. TELEKOMUNIKASI INDONESIA | `2026-12-17T18:08:52+00:00` | `2027-01-01T05:23:31+00:00` | 10/92 (10.9%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `20.40.233.165` | US | AS8075 Microsoft Corporation | Microsoft Corporation | `2026-12-31T23:04:05+00:00` | `2027-01-01T05:46:26+00:00` | 6/92 (6.5%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `77.239.124.216` | US | AS198364 Banatsync Srl | ROCKET & MARINICA LTD | `2026-12-26T22:02:14+00:00` | `2027-01-01T05:48:03+00:00` | 8/92 (8.7%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `152.32.211.199` | HK | AS135377 UCLOUD INFORMATION TECHNOLOGY (HK) LIMITED | UCLOUD INFORMATION TECHNOLOGY (HK) LIMITED | `2026-12-30T22:21:16+00:00` | `2027-01-01T05:47:45+00:00` | 5/92 (5.4%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `85.154.4.134` | OM | AS28885 Oman Telecommunications Company (S.A.O.G) | Oman Telecommunications Company (S.A.O.G) | `2024-11-07T23:02:45+00:00` | `2027-01-01T05:23:32+00:00` | 0/92 (0.0%) | VirusTotal last analysis is stale (> 90 days old). |
| `205.210.31.59` | US | AS396982 Google LLC | Palo Alto Networks, Inc | `2026-12-29T14:48:16+00:00` | `2027-01-01T05:49:55+00:00` | 10/92 (10.9%) | VirusTotal malicious ratio 10/92 (10.9%) meets HIGH threshold (>=10%). |
| `65.108.79.10` | FI | AS24940 Hetzner Online GmbH | Hetzner Online GmbH | `2026-12-31T22:20:03+00:00` | `2027-01-01T05:40:44+00:00` | 2/92 (2.2%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `138.84.40.76` | CO | AS14593 Space Exploration Technologies Corporation | Starlink Colombia S.A.S. | `2026-11-10T06:27:24+00:00` | `2027-01-01T05:23:32+00:00` | 0/92 (0.0%) | AbuseIPDB confidence score 26% is in MEDIUM range (25-74%). |
| `34.34.182.62` | BE | AS396982 Google LLC | Google LLC | `2027-01-01T05:30:32+00:00` | `2027-01-01T05:23:32+00:00` | 0/92 (0.0%) | AbuseIPDB confidence score 37% is in MEDIUM range (25-74%). |
| `111.88.86.48` | RU | N/A | OOO MIR | `2026-12-30T22:04:12+00:00` | `2027-01-01T05:50:19+00:00` | 2/92 (2.2%) | AbuseIPDB confidence score 100% meets HIGH threshold (>=75%). |
| `205.210.31.98` | US | AS396982 Google LLC | Palo Alto Networks, Inc | `2026-12-28T22:49:06+00:00` | `2027-01-01T05:58:08+00:00` | 12/92 (13.0%) | VirusTotal malicious ratio 12/92 (13.0%) meets HIGH threshold (>=10%). |
| `45.88.186.109` | US | AS210558 1337 Services GmbH | 1337 Services GmbH | `2026-12-31T18:38:37+00:00` | `2027-01-01T05:23:30+00:00` | 4/92 (4.3%) | AbuseIPDB confidence score 49% is in MEDIUM range (25-74%). |

## 4. Key Analytical Observations

- **Strong-signal conflict preservation:** `205.210.31.59` and `205.210.31.98` returned `0%` on AbuseIPDB, yet both were correctly classified **`HIGH`** because VirusTotal malicious engine ratios exceeded `10%`.
- **Stale-analysis safeguard:** `85.154.4.134` was classified **`UNKNOWN`** (not `LOW`) because its VirusTotal `last_analysis_date` exceeded the `90`-day staleness threshold.
- **No ML claims:** These are external Threat Intelligence reputation lookups only — not ML detections and not proof of attack activity against any Sentinel logset.
