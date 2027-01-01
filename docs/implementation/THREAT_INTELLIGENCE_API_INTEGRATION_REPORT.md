# Cyber Black Sentinel – Threat Intelligence External API Integration Report

**Date:** 2026-12-26  
**Scope:** Integration of **VirusTotal API v3**, **AbuseIPDB API v2**, and **WHOIS / RDAP** into the existing Threat Detection module without modifying database schemas, migrations, or RLS policies.

---

## 1. Pre-Implementation Audit Findings

- **Existing Frontend:** `frontend/src/pages/ThreatDetectionPage.jsx`, `frontend/src/services/threatDetectionService.js`, and `frontend/src/components/threat-detection/ProviderResultCard.jsx` already provided three separate provider cards (`whois`, `virustotal`, `abuseipdb`), individual Run buttons, PDF export, and investigation history.
- **Existing Backend:** `backend/app/routes/threat_detection.py` and `backend/app/services/threat_investigation_service.py` already implemented investigation CRUD, `run_tool`, `run_overall`, `get_separate_results`, `get_consolidated_summary`, and PDF generation, with placeholder notes deferring live provider calls.
- **Existing Storage Package:** `backend/app/integrations/` existed and was empty (`__init__.py` only).
- **Existing Database Schema:** `threat_investigations`, `threat_indicators`, and `threat_intel_lookups` already supported the `whois`, `virustotal`, and `abuseipdb` identifiers.

---

## 2. Providers Integrated

| Provider | Identifier | Auth Mechanism | Supported Indicators |
|---|---|---|---|
| **VirusTotal API v3** | `virustotal` | `x-apikey` header from `VIRUSTOTAL_API_KEY` | IPv4, IPv6, Domain, URL, File Hash (MD5/SHA-1/SHA-256) |
| **AbuseIPDB API v2** | `abuseipdb` | `Key` header from `ABUSEIPDB_API_KEY` | IPv4 and IPv6 only (domains/URLs/hashes return `not_queried`) |
| **WHOIS / RDAP** | `whois` | None (free; no API key required) | Domain, URL (hostname), IPv4, IPv6 (hashes return `not_queried`) |

---

## 3. API Endpoints Used

- **VirusTotal API v3** (`https://www.virustotal.com/api/v3`):
  - `GET /ip_addresses/{ip}`
  - `GET /domains/{domain}`
  - `GET /urls/{base64url_nopad(url)}`
  - `GET /files/{hash}`
- **AbuseIPDB API v2** (`https://api.abuseipdb.com/api/v2/check`):
  - `GET ?ipAddress={ip}&maxAgeInDays=90`
- **WHOIS / RDAP**:
  - Primary Domain Discovery: `GET https://data.iana.org/rdap/dns.json` (24h cached bootstrap) -> authoritative `GET {rdap_base}domain/{ascii_domain}`
  - IP RDAP: `GET https://rdap.org/ip/{ip}`
  - Fallback (Domain): Traditional port-43 WHOIS via `whois.iana.org` referral discovery

---

## 4. Files Created / Modified

### Created
- `backend/app/integrations/threat_cache.py` — Thread-safe 5-minute TTL cache (max 500 entries, successful lookups only)
- `backend/app/integrations/virustotal_client.py` — VirusTotal API v3 connector
- `backend/app/integrations/abuseipdb_client.py` — AbuseIPDB API v2 connector
- `backend/app/integrations/whois_rdap_client.py` — Free RDAP (IANA bootstrap) + port-43 WHOIS fallback connector
- `backend/tests/test_threat_intel_integrations.py` — Offline mocked unit & integration tests
- `docs/implementation/THREAT_INTELLIGENCE_API_INTEGRATION_REPORT.md` — This report

### Modified
- `backend/app/services/threat_investigation_service.py` — Replaced placeholder execution in `_execute_tool_on_lookups` with real connector calls and independent per-provider exception isolation
- `backend/.env.example` — Updated to empty placeholders `VIRUSTOTAL_API_KEY=` and `ABUSEIPDB_API_KEY=` (no `WHOIS_API_KEY`)
- `frontend/src/components/threat-detection/ProviderResultCard.jsx` — Updated title to **WHOIS / RDAP**, added normalized fields (`flagged_engines`, `engine_count`, `last_updated`, `status`, `numDistinctUsers`, `countryName`, `source`), and disabled Run button when all rows are `not_queried`
- `frontend/src/pages/ThreatDetectionPage.jsx` — Updated provider status badge text

---

## 5. Environment Variables Required

In `backend/.env` (never committed, never exposed to frontend):

```env
VIRUSTOTAL_API_KEY=<your key>
ABUSEIPDB_API_KEY=<your key>
```

**No `WHOIS_API_KEY` is required or defined.**

---

## 6. RDAP Server Discovery & Fallback Implementation

1. Domains are normalized and converted to ASCII/punycode via `idna` encoding (supporting IDNs).
2. `WhoisRdapClient` loads and caches the IANA RDAP DNS bootstrap registry (`https://data.iana.org/rdap/dns.json`) for 24 hours.
3. Selects the HTTPS RDAP base URL matching the domain's TLD and performs `GET {base_url}domain/{domain}` with redirects and a 12-second timeout.
4. Parses registrar & registrant vCards, registration/expiration/last-changed events, nameservers, and domain statuses.
5. If no RDAP bootstrap server exists or the RDAP request fails/returns non-200, automatically falls back to traditional port-43 WHOIS (`whois.iana.org` referral -> authoritative WHOIS server, 8-second timeout).
6. Missing or redacted data is explicitly labeled `"Unavailable / Redacted"` and never treated as a clean domain.

---

## 7. Database Integration

- Reuses `threat_investigations`, `threat_indicators`, and `threat_intel_lookups` unchanged.
- Stores RDAP and WHOIS fallback results under the existing `whois` identifier.
- Preserves JWT authentication (`@require_auth`) and user-scoped RLS ownership checks.
- No schema migrations, new tables, new columns, or RLS modifications were made.

---

## 8. Test Results (Mocked Offline Suite)

- **Backend `pytest`:**
  - `tests/test_threat_and_incidents_api.py` (4 tests) — **PASSED**
  - `tests/test_threat_intel_integrations.py` (4 tests) — **PASSED**
  - Total: **8 passed in 1.18s**
  - Verified: VT IPv4/IPv6/domain/URL/hash/404/401/429/missing-key; AbuseIPDB IPv4/IPv6/invalid-IP/unsupported-types/429; RDAP bootstrap + WHOIS port-43 fallback + hash/invalid-domain; combined partial-failure investigation + `401` auth + cross-user `404` isolation.
- **Frontend `vitest`:**
  - `src/services/__tests__/threatDetectionService.test.js` — **3 passed**
- **Frontend Build (`vite build`):**
  - Succeeded cleanly (`exit code 0`, built in 13.35s).

---

## 9. Live API Verification Evidence

Running the connector smoke check inside the sandboxed environment reported:
- `VT_CONFIGURED: False` (key not yet placed into `backend/.env` — existing `.env` was NOT overwritten)
- `ABUSE_CONFIGURED: False` (key not yet placed into `backend/.env`)
- `RDAP: failed` (graceful failure because outbound network access is disabled inside the sandbox)

**Action required to run live checks locally:** Add `VIRUSTOTAL_API_KEY` and `ABUSEIPDB_API_KEY` to `backend/.env`, then restart the Flask server and run an investigation from the Threat Detection page or execute the smoke check from an environment with outbound internet access.

---

## 10. Known Limitations

- In-memory TTL cache is per Flask process (cleared on restart; consider Redis only if scaling multi-worker in production).
- Live API verification against VirusTotal, AbuseIPDB, and public RDAP servers could not complete inside the offline sandbox / without keys present in `backend/.env`.
- Browser screenshots could not be captured inside the headless sandbox without an active dev server and browser session.

---

## 11. Security Compliance Checklist

- No API keys hardcoded in code, tests, frontend, or reports.
- `backend/.env` was not overwritten or printed.
- No `WHOIS_API_KEY` added to any config or example file.
- AbuseIPDB strictly validates IPv4/IPv6 and skips domains, URLs, and hashes.
- VirusTotal `404` (not found) is never treated as malicious.
- Provider errors do not crash or block other providers.
- No URLhaus, AlienVault OTX, or GreyNoise providers added.
