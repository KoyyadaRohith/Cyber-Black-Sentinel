# Non-Functional Requirements  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Approved Baseline  
**Requirement Naming Convention:** `NFR-<CATEGORY>-<NNN>`

---

## 1. Security (`NFR-SEC`)

| ID | Requirement | Rationale / Verification Approach |
| :--- | :--- | :--- |
| **NFR-SEC-001** | All application modules and backend API endpoints (except health/auth routes) shall require valid Supabase Auth authentication. | Enforce JWT verification on Flask backend middleware. |
| **NFR-SEC-002** | Authorization and data isolation shall be enforced via Supabase Row Level Security (RLS) policies on all user-owned tables and storage buckets. | Verify RLS policies in Supabase PostgreSQL before Phase 2 rollout. |
| **NFR-SEC-003** | External API keys (VirusTotal, AbuseIPDB) and Supabase service keys shall be stored only in server-side environment variables and never exposed to the frontend bundle or committed to version control. | Use `.env.example` placeholders; audit client bundle. |
| **NFR-SEC-004** | File uploads (logs and PDFs) shall validate file extensions, MIME types, and size limits, and sanitize filenames before storage or parsing. | Reject unsupported/oversized files with HTTP 400/413. |
| **NFR-SEC-005** | Decoded content in the Decode module and parsed log text in Log Analysis shall be rendered strictly as escaped plain text and never executed as HTML or script. | React default escaping; no `dangerouslySetInnerHTML`. |
| **NFR-SEC-006** | Encryption keys, passphrases, and plaintext secrets used in AES-256-GCM operations shall never be persisted to the database, localStorage, or server logs. | Keep all Decode crypto operations ephemeral in browser memory. |
| **NFR-SEC-007** | Imported PDF content in Threat Detection and Automation & Reports shall be treated as untrusted input; extracted IOCs must be strictly regex-validated and analyst-reviewed prior to submission. | Strict IOC parser + mandatory confirmation step. |

---

## 2. Performance (`NFR-PERF`)

| ID | Requirement | Rationale / Verification Approach |
| :--- | :--- | :--- |
| **NFR-PERF-001** | Log parsing, normalization, and ML inference shall process records in vectorized or batched operations (using Pandas/Scikit-learn) to minimize per-event overhead. | Benchmark against sample logs in Phase 3. |
| **NFR-PERF-002** | Large log tables and report libraries shall use server-side or indexed pagination and filtering rather than loading unbounded record sets into the browser. | Paginate `log_events`, `incidents`, and `security_reports` queries. |
| **NFR-PERF-003** | External threat-intelligence API calls (WHOIS, VirusTotal, AbuseIPDB) shall enforce explicit request timeouts and respect provider rate limits. | Configure HTTP client timeouts and graceful timeout handling. |
| **NFR-PERF-004** | Uploaded log and PDF files shall enforce configurable maximum file size limits to protect backend memory and storage quotas. | Configurable `MAX_CONTENT_LENGTH` in Flask. |
| **NFR-PERF-005** | `Get Overall Results` in Threat Detection shall reuse persisted lookup records in PostgreSQL rather than re-querying external APIs unnecessarily. | Query `threat_intel_lookups` before any API call. |

*Note: Specific numerical latency or throughput SLAs are intentionally omitted until Phase 3 dataset benchmarking is completed.*

---

## 3. Reliability (`NFR-REL`)

| ID | Requirement | Rationale / Verification Approach |
| :--- | :--- | :--- |
| **NFR-REL-001** | Log analysis jobs shall track explicit lifecycle states (`pending`, `processing`, `completed`, `failed`) with clear user-facing error messages on failure. | Persist job state in `analysis_jobs`. |
| **NFR-REL-002** | Threat Detection shall isolate failures per tool so an error or rate-limit in WHOIS, VirusTotal, or AbuseIPDB does not prevent the other two tools from completing. | Independent try/except and status tracking per tool card. |
| **NFR-REL-003** | Unavailable or partial data (e.g., private WHOIS fields, scanned/image-only PDFs) shall be explicitly labeled as unavailable rather than fabricated or silently dropped. | Explicit status flags and warning banners. |
| **NFR-REL-004** | PDF generation (ReportLab) and Report Library registration shall be atomic from the user's perspective: a report is only listed in the library after storage upload succeeds. | Upload to Supabase Storage before inserting `security_reports` row. |
| **NFR-REL-005** | Deleting an incident shall not cascade-delete original log files, analysis jobs, threat lookups, or source reports. | Use non-destructive foreign key / reference design. |

---

## 4. Usability (`NFR-USA`)

| ID | Requirement | Rationale / Verification Approach |
| :--- | :--- | :--- |
| **NFR-USA-001** | The UI shall follow a light enterprise design system (white and light-blue surfaces, dark navy text, blue primary accents, subtle borders, soft shadows). | Tailwind CSS design tokens shared across all 6 modules. |
| **NFR-USA-002** | Navigation across the six top-level modules shall remain consistent, persistent, and responsive across desktop and tablet/mobile viewports. | Shared layout shell with React Router. |
| **NFR-USA-003** | Error messages, validation feedback, and ML/rule classifications shall use clear, beginner-friendly language suitable for students and junior SOC analysts. | Avoid cryptic stack traces or raw status codes in UI. |
| **NFR-USA-004** | Cross-module workflows (e.g., Log Analysis → Threat Detection, Decode → Threat Detection, Findings → Incident Management) shall require minimal clicks and preserve context. | Pre-populated navigation state / query parameters. |

---

## 5. Maintainability (`NFR-MNT`)

| ID | Requirement | Rationale / Verification Approach |
| :--- | :--- | :--- |
| **NFR-MNT-001** | The codebase shall follow a modular architecture separating React UI components/pages, API client services, Flask route blueprints, domain services, ML inference, and PDF utilities. | Clear directory separation planned in Phase 2. |
| **NFR-MNT-002** | Log parsers and Sigma rule evaluators shall be extensible so new log formats or rules can be added without rewriting core analysis orchestration. | Format-detector + parser registry pattern. |
| **NFR-MNT-003** | Backend services and frontend components shall be covered by automated unit and integration tests using Pytest and appropriate JS testing tools. | Test suites required before V1.0 sign-off. |
| **NFR-MNT-004** | All Phase 1–4 architectural decisions, API contracts, and dataset/model metadata shall be version-controlled and documented in Markdown. | `docs/` directory maintained alongside code. |
