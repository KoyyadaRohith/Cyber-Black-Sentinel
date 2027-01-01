# Threat Intelligence Live Verification Report

**Date:** 2027-01-01
**Test Indicator:** `8.8.8.8` (Google Public DNS — single benign public IPv4; zero confidential/sensitive IoCs submitted).
**API Key Exposure:** Verified presence only (`VIRUSTOTAL_API_KEY`: `SET`, `ABUSEIPDB_API_KEY`: `SET`). No keys logged or printed.

---

## 1. Live VirusTotal API v3 Verification

- **Endpoint:** `GET https://www.virustotal.com/api/v3/ip_addresses/8.8.8.8`
- **Auth Header:** `x-apikey` (server-side only)
- **Status:** **`COMPLETED`** (`error: null`)
- **Returned Fields:**
  - `malicious`: `0`
  - `suspicious`: `0`
  - `harmless`: `58`
  - `undetected`: `34`
  - `timeout`: `0` *(excluded from denominator)*
  - `total_engines` (excl. timeouts): `92`
  - `reputation`: `568`
  - `country`: `US`
  - `asn`: `15169`
  - `as_owner`: `Google LLC`
  - `network`: `8.8.8.0/24`
  - `last_analysis_date`: `2026-12-31T21:52:40+00:00` *(actual provider scan date — distinct from lookup time)*
  - `last_modification_date`: `2027-01-01T05:46:24+00:00`
  - `checked_at`: `2027-01-01T05:46:27.094546+00:00`

## 2. Live AbuseIPDB API v2 Verification

- **Endpoint:** `GET https://api.abuseipdb.com/api/v2/check?ipAddress=8.8.8.8&maxAgeInDays=30`
- **Auth Header:** `Key` (server-side only)
- **Status:** **`COMPLETED`** (`error: null`)
- **Returned Fields:**
  - `is_public`: `true`
  - `is_whitelisted`: `true`
  - `abuse_confidence_score`: `0`
  - `total_reports`: `113`
  - `distinct_users`: `26`
  - `last_reported_at`: `2027-01-01T05:02:06+00:00`
  - `country_code`: `US`
  - `isp`: `Google LLC`
  - `usage_type`: `Content Delivery Network`
  - `domain`: `google.com`
  - `checked_at`: `2027-01-01T05:46:27.986501+00:00`

## 3. Combined Threat Intelligence Status (`sentinel_ti_status_v1`)

- **Computed Status:** **`LOW`**
- **VT Malicious Ratio:** `0 / 92` (`0.0%`)
- **VT Stale Check (`> 90 days`):** `false`
- **Both Providers Available:** `true`
- **Reason:** *"Both providers returned recent valid results with no high/medium malicious indicators (not proof that the IP is safe)."*

## 4. Provider Policy & Rate-Limit Safeguards

- `virustotal_service.py` updated to preserve `timeout`, `last_modification_date`, and `checked_at`.
- `abuseipdb_service.py` updated to default `maxAgeInDays` to `30` (configurable via `ABUSEIPDB_MAX_AGE_DAYS`) and preserve `is_public`, `is_whitelisted`, and `checked_at`.
- `intelligence_normalizer.py` adds `compute_threat_intel_status()` with configurable thresholds (`abuse_high_threshold=75`, `abuse_medium_threshold=25`, `vt_high_ratio=0.10`, `vt_max_stale_days=90`).
- No automatic VirusTotal rescans and no automatic AbuseIPDB abuse submissions.
- Existing `BaseThreatIntelProvider` caching, retries, and HTTP 429 handling preserved.
- Public IP validation enforced; private/loopback/reserved IPs are never queried externally.
- Note: VirusTotal Public API limit is 4 req/min and 500 req/day; AbuseIPDB plan limits are respected via headers/429 handling.
