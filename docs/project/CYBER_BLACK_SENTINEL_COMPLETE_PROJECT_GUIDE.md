# Cyber Black Sentinel
## Complete Project Learning, Architecture & Workflow Guide

**Audience:** Project Owner (Beginner → Practical Advanced)  
**Purpose:** Understand every part of **Cyber Black Sentinel** — why it exists, how it works internally, how all modules connect, and what is really implemented vs. still pending.  
**Scope:** Educational guide based strictly on verified repository files. No code or database files were modified.

---

## PART 1 – Project Fundamentals (In Simple English)

### 1. What is Cyber Black Sentinel?
**Cyber Black Sentinel** is a single, centralized **Security Operations Centre (SOC)** web application where a security analyst can:
1. Upload security log files and spot suspicious activity.
2. Decode, hash, inspect tokens, and encrypt/decrypt investigation data.
3. Check suspicious IPs, domains, URLs, and file hashes against real threat-intelligence services.
4. Create and track security incidents with attached evidence.
5. Generate, store, preview, download, and consolidate PDF investigation reports.
6. Monitor overall workspace activity from one Dashboard.

### 2. Why was it built & what problem does it solve?
In real security work, beginners and small teams often juggle 6–8 disconnected tools (a text editor for logs, a browser tab for VirusTotal, another for AbuseIPDB, another for WHOIS, a spreadsheet for incidents, a word processor for reports). Cyber Black Sentinel puts **all six core workflows into one connected workspace** with shared authentication and a single Supabase database.

### 3. Key Concepts Explained Simply
| Concept | Simple Meaning | Real Example in Cyber Black Sentinel |
|---|---|---|
| **SOC (Security Operations Centre)** | The team/command center that watches computers and networks for attacks. | Your authenticated workspace (`/dashboard` + 6 modules). |
| **SOC Analyst** | The person who checks alerts, investigates suspicious clues, and documents incidents. | A signed-in user of this app. |
| **Frontend** | Everything you see and click in the browser. | React 18 pages (`frontend/src/pages/*.jsx`). |
| **Backend** | The behind-the-scenes server that validates requests, runs ML, calls external APIs, and builds PDFs. | Python Flask 3.1 API (`backend/app/`). |
| **REST API** | Standard web URLs (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`) the frontend uses to talk to the backend. | `/api/v1/log-analysis/jobs`, `/api/v1/incidents`. |
| **Database** | Organized tables that permanently store your records. | Supabase PostgreSQL (13 core tables + `user_preferences`). |
| **Authentication** | Proving who you are (login) and carrying a signed token (JWT) on every request. | Supabase Auth (Email/Password + Google OAuth). |
| **Machine Learning (ML)** | A trained program that learns what "normal" looks like and flags unusual events. | Scikit-learn `IsolationForest` pipelines in `ml/artifacts/`. |
| **Threat Intelligence** | Asking trusted external security services what they already know about an IP/domain/URL/hash. | VirusTotal v3, AbuseIPDB v2, WHOIS/RDAP. |
| **Log Processing** | Reading raw text/JSON/CSV files and turning them into clean, searchable rows. | Parsers in `ml/preprocessing/parsers/`. |
| **Incident Management** | Recording an investigation from start (`open`) to finish (`resolved`) with evidence links. | `/incidents` backed by `incidents` & `incident_evidence`. |

### 4. Technologies Used & Why
- **Frontend:** React `18.3.1`, Vite `6.0.7` (fast dev/build), Tailwind CSS `4.0.0` (styling & dark mode), React Router `7.1.1` (page navigation), Axios `1.7.9` (HTTP client), Framer Motion (landing animations), Lucide React (icons).
- **Backend:** Python `3.11`, Flask `3.1.0`, Flask-CORS, `httpx` (calling Supabase & external APIs), PyJWT (verifying tokens).
- **Database, Auth & Storage:** Supabase PostgreSQL (with Row Level Security), Supabase Auth, private Supabase Storage buckets (`security-logs`, `security-reports`, `avatars`).
- **Machine Learning:** `pandas`, `numpy`, `scikit-learn`, `joblib`.
- **PDF Reporting:** `reportlab` (creating PDFs), `pypdf` (reading/extracting text from PDFs).

---

## PART 2 – Complete System Architecture

```mermaid
flowchart LR
    U["SOC Analyst (Browser)"] --> FE["React 18 + Vite Frontend\n(frontend/src/)"]
    FE -->|"Supabase Auth (Login/JWT)"| SA["Supabase Auth"]
    FE -->|"HTTPS + Bearer JWT\n(apiClient.js)"| BE["Flask 3.1 REST API\n(backend/app/)"]
    BE -->|"Verify JWT / JWKS"| SA
    BE -->|"User-scoped JWT\n(RLS enforced)"| DB["Supabase PostgreSQL\n(13 Core + user_preferences)"]
    BE -->|"Private buckets"| ST["Supabase Storage\n(security-logs, security-reports, avatars)"]
    BE -->|"Joblib load"| ML["ML Pipelines\n(windows_event_jsonl, zeek_jsonl)"]
    BE -->|"Backend-only API keys"| VT["VirusTotal v3"]
    BE -->|"Backend-only API key"| AB["AbuseIPDB v2"]
    BE -->|"Free HTTPS / Port 43"| RD["WHOIS / RDAP"]
```

### Frontend (`frontend/src/`)
- **Routing:** `App.jsx` wraps all workspace routes (`/dashboard`, `/log-analysis`, `/threat-detection`, `/decode`, `/incidents`, `/reports`, `/profile`, `/settings`) inside `<ProtectedRoute>`. Unauthenticated visitors are redirected to `/login`.
- **Contexts:**
  - `context/AuthContext.jsx` — Holds `session`, `user`, `loading`, and `signOut()`.
  - `context/ThemeContext.jsx` — Toggles `.dark` on `<html>` and saves `cbs_theme` in `localStorage`.
- **Shared Layout:** `components/dashboard/DashboardLayout.jsx`, `Sidebar.jsx`, `SidebarNavigation.jsx`, `TopBar.jsx`, `UserProfileMenu.jsx`.
- **API Client:** `services/apiClient.js` — Attaches `Authorization: Bearer <access_token>` to every Flask API call.
- **State Management:** React hooks (`useState`, `useEffect`, `useCallback`) per page — no heavy Redux store needed.

### Backend (`backend/app/`)
The backend follows a clean **3-layer pattern**:
1. **Routes** (`routes/*.py`) — Receive HTTP requests, enforce `@require_auth`, parse inputs, return standardized JSON (`utils/responses.py`).
2. **Services** (`services/*.py`) — Business logic (ML scoring, threat API orchestration, PDF building, profile/settings validation).
3. **Repositories** (`repositories/*.py`) — Database & Storage access using `repositories/base.py` (`SupabaseRestClient` in production, `InMemoryStore` during offline `pytest`).
- **Middleware:** `middleware/authentication.py` verifies every Bearer JWT; `middleware/error_handlers.py` returns safe JSON errors without leaking stack traces.
- **External Connectors:** `integrations/virustotal_client.py`, `integrations/abuseipdb_client.py`, `integrations/whois_rdap_client.py`, `integrations/threat_cache.py`.

---

## PART 3 – All Six Core SOC Modules

### MODULE 01 – Dashboard (`/dashboard`)
- **What it does:** Gives a real-time summary of the analyst's own workspace.
- **Frontend:** `frontend/src/pages/DashboardPage.jsx`
- **Backend Endpoint:** `GET /api/v1/dashboard/summary` (`routes/dashboard.py` → `services/dashboard_service.py`)
- **Database Tables Used:** `analysis_jobs`, `log_events`, `detection_findings`, `threat_investigations`, `incidents`, `security_reports`.
- **KPIs Calculated:** Total/completed log jobs, total events, total anomalies, rule-based finding count, total investigations, open/investigating/resolved incidents, generated/uploaded report counts, 24-hour threat activity by severity, top alert categories (keyword-mapped from findings), recent security events, and chronological `recent_activities` (also feeds the `TopBar` bell icon).
- **Practical Example:** Upload a Windows JSONL log with 1 suspicious encoded PowerShell line → `total_analysis_jobs`, `total_events`, `rule_based_findings`, and `recent_activities` all update automatically on `/dashboard`.

---

### MODULE 02 – Log Analysis (`/log-analysis`)
- **What it does:** Turns raw security logs into searchable events, ML anomaly scores, rule-based findings, extracted IOCs, and PDF reports.
- **Frontend:** `LogAnalysisPage.jsx` + `components/log-analysis/*` (`LogUploadPanel`, `AnalysisOverviewPanel`, `AnalysedLogsTable`, `AnalysisHistoryTable`, `SecurityFindingsPanel`, `EventDetailDrawer`).
- **Backend Endpoints:** `POST/GET /api/v1/log-analysis/jobs`, `GET/DELETE /jobs/<id>`, `/summary`, `/events`, `/findings`, `/iocs`, `POST /jobs/<id>/pdf`.
- **Complete Step-by-Step Pipeline:**
  1. Upload validated client-side (`.json`, `.jsonl`, `.log`, `.txt`, `.csv`, max `25 MB`).
  2. Flask reads bytes using `utf-8-sig` (strips Excel UTF-8 BOM `\ufeff`).
  3. **In-memory parse & score FIRST** (`MLService.parse_and_score`): if unsupported or 0 parsed records, Flask returns HTTP `400` and **nothing is saved** to DB or Storage.
  4. Format auto-detection (`ml/preprocessing/parsers/detector.py`) identifies `windows_event_jsonl`, `zeek_jsonl`, `linux_auditd`, or `csv_log`.
  5. Normalization maps fields into a common schema (`event_timestamp` converted to ISO-8601 UTC for PostgreSQL `TIMESTAMPTZ`).
  6. ML model runs **only** if a trained pipeline exists for that format (`windows_event_jsonl`, `zeek_jsonl`).
  7. Deterministic rules (`services/detection_service.py`) run independently of ML.
  8. Raw file saved to private `security-logs` bucket; rows inserted into `analysis_jobs`, `log_events`, `detection_findings`, `rule_matches`.
  9. IOCs (IPs, domains, URLs, hashes) extracted into `job.summary.extracted_iocs`.
  10. Analyst can filter, search, inspect `raw_event` / `normalised_event` in the drawer, stage IOCs to Threat Detection, export 3 PDF types, or delete a log set (owner-scoped via `09_LOG_DELETE_RLS_ADDITIVE.sql`).

- **Important Labels Explained:**
  - **`Normal Baseline`:** Event fell above the Isolation Forest anomaly threshold (`p05`).
  - **`Anomalous – Review Recommended`:** Event scored below the threshold — worth reviewing, **not** proven malicious.
  - **`Model Unavailable`:** No trained ML model exists for that format (`linux_auditd` or `csv_log` in V1.0). **Never means "safe" or "normal".**
  - **Anomaly Score:** Raw Isolation Forest decision score (lower/more negative = more unusual). **Not** a percentage or probability.
  - **ML vs. Rule-Based:** ML finds *unusual patterns*; rules match *known suspicious signatures*. Both are stored separately using `finding_source` (`ml_anomaly` vs `rule_based`).

---

### MODULE 03 – Threat Detection (`/threat-detection`)
- **What it does:** Checks Indicators of Compromise (IOCs) — **IPv4/IPv6, Domain, URL, File Hash (MD5/SHA-1/SHA-256)** — across three independent providers.
- **Provider Compatibility Matrix:**

| Provider (`tool_name`) | Auth | IPv4 / IPv6 | Domain | URL | File Hash |
|---|---|---|---|---|---|
| **VirusTotal API v3** (`virustotal`) | `VIRUSTOTAL_API_KEY` (backend `.env`) | Yes | Yes | Yes (base64url ID) | Yes |
| **AbuseIPDB API v2** (`abuseipdb`) | `ABUSEIPDB_API_KEY` (backend `.env`) | Yes | No (`not_queried`) | No (`not_queried`) | No (`not_queried`) |
| **WHOIS / RDAP** (`whois`) | None (free) | Yes (`rdap.org/ip/`) | Yes (IANA bootstrap + port-43 fallback) | Hostname only | No (`not_queried`) |

- **How It Works Internally:**
  - Backend endpoints: `POST/GET /api/v1/threat-investigations`, `/results`, `/summary`, `POST /tools/<tool>`, `POST /run-overall`, `POST /import-pdf`, `POST /pdf`.
  - Each connector caches successful responses for 5 minutes (`threat_cache.py`) to save API quota.
  - Each provider runs independently — if one fails (e.g. `429` rate limit or timeout), the others still return real results.
  - VirusTotal `404` means *"no record found"*, **never** *"malicious"*.
  - Results are stored in `threat_investigations`, `threat_indicators`, and `threat_intel_lookups` (using `whois` for RDAP/WHOIS).
- **Practical Examples:**
  - **IP Investigation (`20.118.235.123`):** All 3 run → RDAP returns owner `MSFT` / network handle; VirusTotal returns engine detections (e.g., `2 malicious / 2 suspicious / 92 engines`); AbuseIPDB returns confidence score (`100%`) and report count (`1657`).
  - **Domain Investigation (`google.com`):** WHOIS/RDAP returns registrar/dates/nameservers; VirusTotal returns domain reputation/stats; AbuseIPDB is marked `not_queried` (`Not Applicable`).

---

### MODULE 04 – Decode (`/decode`)
100% **browser-local** toolkit (`frontend/src/services/decode/*`) — sensitive test inputs are **never uploaded or saved** to the backend!
1. **Encode / Decode** (`encodeDecodeService.js`): `Base64`, `URL`, `Hexadecimal`, `HTML Entities`, `Unicode`. Used to reveal obfuscated commands/URLs found in logs.
2. **Hash Analyzer** (`hashAnalyzerService.js`): `SHA-256` (recommended), `SHA-1` (legacy), `MD5` (legacy) for text and files (up to `50 MB` in browser). Hashing is **one-way** (cannot reverse back to the original file).
3. **JWT Inspector** (`jwtInspectorService.js`): Decodes Base64URL header & payload and prints `iss`, `sub`, `aud`, `iat`, `exp`, `nbf`, `jti`. **Limitation:** Decode-only — **does NOT verify cryptographic signatures**.
4. **Encryption / Decryption** (`aesGcmService.js`): Uses Web Crypto **AES-256-GCM** with **PBKDF2-SHA256 (`600,000` iterations)**, random 16-byte salt, and random 12-byte IV (format `cbs-aes-gcm-v1`), or a raw 256-bit key.

---

### MODULE 05 – Incident Management (`/incidents`)
- **What it does:** Tracks confirmed security investigations from discovery to resolution.
- **Enums Enforced by DB & Backend (`validators.py`):**
  - Status: `open`, `investigating`, `resolved`
  - Severity: `critical`, `high`, `medium`, `low`
  - Source Module: `log_analysis`, `threat_detection`, `decode`, `manual`
- **Auto-Numbering:** Every incident gets a unique number (`CBS-000001`, `CBS-000002`, ...).
- **Non-Destructive Evidence:** Attaching or removing an item in `incident_evidence` links/unlinks a reference — it **never deletes** the original log job, threat investigation, or report file.
- **PDF Export:** `POST /api/v1/incidents/<id>/pdf` registers an Incident Summary PDF in Automation & Reports.

---

### MODULE 06 – Automation & Reports (`/reports`)
- **What it does:** Central PDF report library across all modules.
- **Capabilities:** Generate PDFs (ReportLab), upload existing PDFs (`%PDF-` signature check + SHA-256 deduplication), inline preview (`?inline=1`), download as attachment, consolidate multiple PDFs/records with lineage tracked in `security_report_sources`, and reference-protected deletion (`409` if referenced by a consolidated report).
- **Storage:** Private Supabase Storage bucket `security-reports` (25 MB limit, `application/pdf` only).
- **Limitation:** Supports **PDF only** — no CSV/DOCX export and no scheduled email delivery.

---

## PART 4 – Supporting SYSTEM Pages

### Profile (`/profile`)
- **Hero Card (`ProfileOverviewCard.jsx`):** Avatar with **Upload/Update** and **Remove** menu (private `avatars` bucket, PNG/JPEG/WebP, max 2 MB, magic-bytes checked), live completion bar, `Active` & `Verified`/`Pending` badges.
- **4 Tabs (`ProfilePage.jsx`):**
  1. **Personal Information** — `Full Name` saved to `public.profiles.display_name`; extended fields (`username`, `phone`, `title`, `organization`, `location`, `bio`) stored via Supabase `user_metadata` + `localStorage` fallback.
  2. **Account Information** — Read-only UUID (copyable), email, provider, created/sign-in timestamps.
  3. **Account Security** — Change password (re-verifies current password first), update login email (verification link), active session expiry, **Sign Out of Other Sessions**, **Sign Out**.
  4. **Activity** — Real aggregated records from `GET /api/v1/profile/activity`.
- Top-right `UserProfileMenu` displays the user's real avatar photo across all pages.

### Settings (`/settings`)
- Backed by `public.user_preferences` (`08_PROFILE_SETTINGS_ADDITIVE.sql`), kept **strictly separate** from `public.profiles`.
- **6 Categories:**
  - **General** (`default_landing_page`, `items_per_page`, `auto_refresh_enabled`) — persisted in DB; hydrating into every module page is partially wired.
  - **Appearance** (`theme`, `sidebar_collapsed`) — theme switches live and persists in `localStorage` + DB; sidebar collapse hydration is partial.
  - **Security** (embedded `SecurityInformationCard`, `session_timeout_minutes`, `require_confirm_on_delete`).
  - **Notifications** (4 preference booleans — **no email/push/webhook delivery service exists**).
  - **Language** (`app_language` and `report_language` saved **independently**; full UI i18n translation catalogs are not yet installed).
  - **Account** (registered email summary + explicit `DELETE` confirmation for profile removal; requires `DELETE` RLS policy on `public.profiles` to run live).

---

## PART 5 – Complete End-to-End Workflows

```mermaid
sequenceDiagram
    actor Analyst
    participant FE as React Frontend
    participant BE as Flask API
    participant DB as Supabase DB & Storage
    participant EXT as External Intel (VT/AbuseIPDB/RDAP)

    Analyst->>FE: Upload security log file
    FE->>BE: POST /api/v1/log-analysis/jobs (JWT)
    BE->>BE: Parse + ML Score + Rules (in memory)
    BE->>DB: Store raw file + job + events + findings
    BE-->>FE: Job summary + extracted IOCs
    Analyst->>FE: Investigate suspicious IP/domain
    FE->>BE: POST /api/v1/threat-investigations + /run-overall
    BE->>EXT: Query VT v3, AbuseIPDB v2, WHOIS/RDAP
    EXT-->>BE: Real provider responses
    BE->>DB: Save threat_intel_lookups
    Analyst->>FE: Create incident & attach evidence
    FE->>BE: POST /api/v1/incidents
    BE->>DB: Save incident + incident_evidence
    Analyst->>FE: Generate PDF report
    FE->>BE: POST /api/v1/reports
    BE->>DB: Upload PDF to security-reports + metadata
    BE-->>FE: Preview / Download PDF
```

1. **Suspicious Login Investigation:** Upload Windows JSONL → Log Analysis flags rule match (`4625`/`4688`) + ML anomaly → Stage source IP to Threat Detection → VT/AbuseIPDB/RDAP check → Create Incident (`open`) → Export PDF Report.
2. **Suspicious File Investigation:** Drop file in Decode **Hash Analyzer** → Compute SHA-256 locally in browser → Submit hash to Threat Detection → VirusTotal file lookup → Create Incident if flagged.
3. **Suspicious Domain Investigation:** Submit domain → Validate → WHOIS/RDAP (IANA bootstrap / port-43 fallback) + VirusTotal (AbuseIPDB skipped as `not_queried`) → Review & log Incident.
4. **Network Activity Investigation:** Upload Zeek JSONL → Auto-detect `zeek_jsonl` → Extract 19 network features → Score with `zeek_jsonl_pipeline.joblib` → Investigate external IPs → Link to Incident.
5. **Report Management:** Generate/Upload PDF → SHA-256 dedupe → Store in private `security-reports` → Register in `security_reports` + `security_report_sources` → Preview inline (`?inline=1`) or Download.

---

## PART 6 – Database Schema & Relationships

```mermaid
erDiagram
    profiles ||--o| user_preferences : "1:1 per user_id"
    analysis_jobs ||--o{ log_events : "has"
    analysis_jobs ||--o{ detection_findings : "produces"
    analysis_jobs ||--o{ rule_matches : "records"
    sigma_rules ||--o{ rule_matches : "matches"
    threat_investigations ||--o{ threat_indicators : "contains"
    threat_investigations ||--o{ threat_intel_lookups : "executes"
    threat_indicators ||--o{ threat_intel_lookups : "queried by"
    incidents ||--o{ incident_evidence : "links"
    security_reports ||--o{ security_report_sources : "tracks"
```

| Table | Purpose | Owner Column / RLS | Delete Policy |
|---|---|---|---|
| `profiles` | Display name, avatar path (`user_id` PK) | `user_id = auth.uid()` | Not in `04_RLS_POLICIES.sql` |
| `user_preferences` | Settings JSONB + independent languages (`08_PROFILE_SETTINGS_ADDITIVE.sql`) | `user_id = auth.uid()` | Yes (`08`) |
| `analysis_jobs` | Uploaded log job metadata & counts | `user_id = auth.uid()` | Yes via `09_LOG_DELETE_RLS_ADDITIVE.sql` |
| `log_events` | Normalized parsed log rows + ML scores | `user_id = auth.uid()` | Yes via `09` |
| `detection_findings` | `ml_anomaly` vs `rule_based` findings | `user_id = auth.uid()` | Yes via `09` |
| `sigma_rules` | System-managed detection rules | Read-only (`is_enabled = TRUE`) | No (System) |
| `rule_matches` | Rule-to-event evidence mapping | `user_id = auth.uid()` | Yes via `09` |
| `threat_investigations` | Investigation header & status | `user_id = auth.uid()` | Yes (`04`) |
| `threat_indicators` | Validated IOCs per investigation | `user_id = auth.uid()` | Yes (`04`) |
| `threat_intel_lookups` | Provider responses (`whois`, `virustotal`, `abuseipdb`) | `user_id = auth.uid()` | Yes (`04`) |
| `incidents` | Incident CRUD (`CBS-000001`+) | `user_id = auth.uid()` | Yes (`04`) |
| `incident_evidence` | Non-destructive evidence links | `user_id = auth.uid()` | Yes (`04`) |
| `security_reports` | PDF metadata & storage path | `user_id = auth.uid()` | Yes (`04`, `409` if referenced) |
| `security_report_sources` | Consolidated report lineage | `user_id = auth.uid()` | Yes (`04`) |

---

## PART 7 – Machine Learning Pipeline (Verified from `ml/artifacts/model_metadata.json`)

- **Learning Paradigm:** **Unsupervised Anomaly Detection** using Scikit-learn **`IsolationForest`** (does not require labeled attack/benign training labels).
- **Splitting Method:** Group-aware by source archive (prevents data leakage across files).
- **Trained Model Artifacts:**
  1. **`ml/artifacts/windows_event_jsonl_pipeline.joblib`** (`v1.0.0`)
     - Source: 39 files (`26,580` raw → `17,926` cleaned after removing `8,654` duplicates; `14,675` train / `3,251` holdout).
     - **17 Features** (14 numeric + 3 categorical): `hour_of_day`, `day_of_week`, `has_command_line`, `cmd_length`, `cmd_arg_count`, `cmd_entropy`, `cmd_special_char_ratio`, `has_process`, `has_parent_process`, `has_network_fields`, `is_system_user`, `has_granted_access`, `message_length`, `inter_event_seconds`, `event_id_cat`, `channel_cat`, `event_type_cat`.
     - Thresholds: `p05_medium_anomaly = 0.0`, `p01_high_anomaly = -0.0833`.
     - Holdout flagged rate at train `p05`: `2.95%`.
  2. **`ml/artifacts/zeek_jsonl_pipeline.joblib`** (`v1.0.0`)
     - Source: 103 files (`13,349` raw → `4,257` cleaned after removing `9,092` duplicates; `1,728` train / `2,529` holdout).
     - **19 Features** (15 numeric + 4 categorical): `hour_of_day`, `day_of_week`, `inter_event_seconds`, `source_port`, `destination_port`, `is_well_known_dst_port`, `is_internal_orig`, `is_internal_resp`, `duration`, `orig_bytes`, `resp_bytes`, `orig_pkts`, `resp_pkts`, `bytes_ratio`, `history_len`, `stream_cat`, `protocol_cat`, `service_cat`, `conn_state_cat`.
     - Thresholds: `p05_medium_anomaly = 5.88e-18`, `p01_high_anomaly = -0.0648`.
     - Holdout flagged rate at train `p05`: `21.67%` (reflects domain shift between training & holdout archives).
- **Why `Model Unavailable` Happens:**
  - `linux_auditd`: Only 2 tiny files (680 B & 714 B) existed in the OTRF dataset — too small to train a reliable model.
  - `csv_log`: Generic CSV format has no trained model in V1.0.

---

## PART 8 – Complete API & Technology Map

| API / Component | Used For | Connected Module | Implementation Status |
|---|---|---|---|
| `/api/health` | Backend liveness check | Dashboard / System | Implemented and verified |
| `/api/v1/dashboard/summary` | KPIs, activity, alert categories | Dashboard | Implemented and verified |
| `/api/v1/log-analysis/*` | Log upload, parse, ML, rules, delete, PDF | Log Analysis | Implemented and verified |
| `/api/v1/threat-investigations/*` | IOC CRUD, VT/AbuseIPDB/RDAP, PDF import/export | Threat Detection | Implemented and verified (live tested) |
| `/api/v1/incidents/*` | Incident CRUD, evidence, PDF | Incident Management | Implemented and verified |
| `/api/v1/reports/*` | PDF generate, upload, preview, download, consolidate | Automation & Reports | Implemented and verified |
| `/api/v1/profile/*` | Profile, avatar, activity, account, preferences | Profile & Settings | Implemented and verified |
| Supabase Auth + Google OAuth | Login, signup, reset, email verify, JWT | Authentication | Implemented and verified |
| VirusTotal API v3 | IP, domain, URL, hash lookup | Threat Detection | Implemented and live-verified |
| AbuseIPDB API v2 | IPv4/IPv6 reputation lookup | Threat Detection | Implemented and live-verified |
| WHOIS / RDAP | Free domain/IP registration lookup | Threat Detection | Implemented and live-verified |
| ReportLab / pypdf | PDF generation & text extraction | Reports / Threat Import | Implemented and verified |
| Email / Push / Webhook Alerts | External notification delivery | Notifications | **Not implemented** |
| UI i18n Translation Catalogs | Translating UI strings from `app_language` | Settings | **Not implemented** |

---

## PART 9 – Current Limitations & Future Opportunities

### Real Limitations (Verified Today)
1. **Minor Bug Noted in `backend/app/services/dashboard_service.py` (line 61):** `active_investigations` checks `inv.get("status") == "pending"`, but the DB column is `investigation_status` — so `active_investigations` currently counts `0` on live Supabase.
2. **No ML models for `linux_auditd` or `csv_log`** (requires larger real labeled/unlabeled datasets).
3. **No `DELETE` RLS policy on `public.profiles`** in `04_RLS_POLICIES.sql` (needed only if profile self-deletion should work on live Supabase).
4. **Settings hydration:** `items_per_page`, `default_landing_page`, and `sidebar_collapsed` are saved in `user_preferences`, but not yet wired into every module page on login.
5. **No email/push notification delivery service** and **no CSV/DOCX report export**.
6. **JWT Inspector** is decode-only (no cryptographic signature verification).
7. **In-memory Threat Intel cache** resets whenever Flask restarts.

### Valuable Future Enhancements (Not Yet Implemented)
- Fix `investigation_status` key in `dashboard_service.py`.
- Wire saved `Settings` (`items_per_page`, `default_landing_page`, `sidebar_collapsed`, timezone) across all 6 module pages.
- Train a Linux `auditd` Isolation Forest model once a larger dataset is added.
- Add `i18next` translation catalogs for `app_language` / `report_language`.
- Add automated Chrome E2E verification once remote debugging is enabled.

---

## PART 10 – Glossary of Key Terms

- **IOC (Indicator of Compromise):** A clue like an IP address, domain, URL, or file hash that may indicate an attack.
- **JWT (JSON Web Token):** A signed digital pass sent in `Authorization: Bearer <token>` to prove a user is logged in.
- **RLS (Row Level Security):** PostgreSQL database rules ensuring User A can **never** see or edit User B's rows.
- **RDAP:** The modern, free, structured JSON replacement for legacy port-43 WHOIS lookups.
- **Isolation Forest:** An unsupervised ML algorithm that isolates unusual data points in fewer random splits than normal ones.
- **PBKDF2:** A slow password-stretching function (`600,000` rounds here) that protects encryption keys against brute-force guessing.
- **AES-256-GCM:** Strong authenticated encryption that protects both secrecy and tamper detection.
- **UTF-8 BOM (`\ufeff`):** An invisible character Excel adds to the start of CSV files.

---

## My Complete Project Understanding Checklist

- [ ] I can explain what a SOC analyst does and how Cyber Black Sentinel brings 6 modules into one workspace.
- [ ] I understand the flow: **React Frontend → Flask REST API → Services → Repositories → Supabase (RLS)**.
- [ ] I know why `Model Unavailable` is **not** `NORMAL`, and why ML findings and rule-based findings are kept separate.
- [ ] I know which 2 formats have trained Isolation Forest models (`windows_event_jsonl`, `zeek_jsonl`) and why `linux_auditd` / `csv_log` do not.
- [ ] I know which indicators each Threat Detection provider supports (and why AbuseIPDB is IP-only).
- [ ] I understand why **Decode** runs 100% locally in the browser and that **JWT Inspector** does not verify signatures.
- [ ] I know that removing incident evidence or deleting a report reference protects original source evidence.
- [ ] I understand how Supabase **RLS** (`user_id = auth.uid()`) protects every user's records and private storage files.
- [ ] I can identify which features are **live today** vs. **partially wired** vs. **not implemented**.
