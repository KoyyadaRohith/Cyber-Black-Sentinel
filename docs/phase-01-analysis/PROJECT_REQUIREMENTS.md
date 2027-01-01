# Project Requirements  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Requirements Baseline  
**Purpose:** Consolidated summary of confirmed project requirements, design constraints, assumptions, and unresolved decisions for Cyber Black Sentinel V1.0.

---

## 1. Confirmed Project Constraints

| Constraint Area | Confirmed Decision |
| :--- | :--- |
| **Module Count** | Exactly six top-level modules: Dashboard, Log Analysis, Threat Detection, Decode, Incident Management, Automation & Reports. |
| **Log Upload Behavior** | Direct file upload with automatic format identification; no manual log-source selection. |
| **ML Lifecycle** | Offline training during development (Phase 3); inference-only during runtime log analysis. |
| **Threat Intel Tools** | Strictly WHOIS, VirusTotal, and AbuseIPDB. No Defang, separate RDAP, Sandbox, or other feeds. |
| **Decode Execution** | Local browser-side processing preferred; no external decoding APIs; never execute decoded content; never store plaintext keys/credentials. |
| **Incident Lifecycle** | CRUD operations with statuses `Open`, `Investigating`, `Resolved`; deleting an incident must not delete original logs, analysis records, or reports. |
| **Central Reporting** | All PDFs generated in any module are automatically registered in the central Report Library. |
| **Frontend Stack** | React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React. |
| **Backend Stack** | Python, Flask REST API. |
| **Database & Auth** | Existing Supabase project (PostgreSQL, Auth, Storage, Row Level Security). |
| **ML & Rules Stack** | Python, Pandas, Scikit-learn, Joblib (or equivalent artifact persistence), PyYAML (for Sigma rules). |
| **PDF Stack** | ReportLab (generation), PyMuPDF or `pypdf` (extraction). |
| **UI Aesthetic** | Light enterprise theme: white/light-blue backgrounds, dark navy typography, blue primary accents, subtle borders, soft shadows. |

---

## 2. Stakeholder & User Requirements

1. **Beginner-Friendly SOC Clarity:** Workflows must guide students and junior analysts without overwhelming them with dense SIEM configuration screens.
2. **Evidence Integrity:** Original uploaded log files and parsed event references must remain intact and traceable from findings, threat lookups, incidents, and PDFs.
3. **Graceful Degradation:** Failure of one external threat-intelligence API (e.g., VirusTotal rate limit or WHOIS timeout) must not block other tools from returning results.
4. **No Fabricated Results:** Missing, unavailable, or unreadable data (such as scanned PDFs or failed WHOIS lookups) must be explicitly reported as unavailable rather than inferred or fabricated.

---

## 3. Confirmed vs. Proposed vs. Unresolved Decisions

### 3.1 Confirmed Requirements
- Six-module application structure and exact toolsets per module.
- Approved technology stack across frontend, backend, database, ML, and PDF layers.
- Use of the existing Supabase project without creating a new project.
- Planned primary dataset source: OTRF Security-Datasets collection (to be provided manually by the owner in Phase 3).

### 3.2 Technical Recommendations (Proposed for Owner Confirmation)
- **Asynchronous / Background Job Pattern for Large Logs:** Use an `analysis_jobs` status tracking pattern so large log uploads do not time out synchronous HTTP requests.
- **PDF Extraction Library Selection:** Prefer `PyMuPDF` (`fitz`) for speed and layout/text extraction reliability, with `pypdf` as a lightweight fallback if licensing/packaging constraints arise.
- **IOC Deduplication & Caching:** Cache recent Threat Detection lookups in `threat_intel_lookups` so `Get Overall Results` reuses saved lookup records without redundant external API calls.
- **Frontend State & Testing:** Use Vitest + React Testing Library for frontend unit/integration tests alongside Pytest for backend tests.

### 3.3 Assumptions
- Analysts will authenticate via Supabase Auth before accessing any module or API endpoint.
- External API keys (VirusTotal, AbuseIPDB) will be stored securely in backend environment variables, never exposed to the React client.
- Datasets provided in Phase 3 will include sufficient labeled or attack-tagged records (e.g., Windows Security, Sysmon, Linux Auth) to train and validate the V1.0 classifier.

### 3.4 Unresolved Decisions (To Be Finalized Before/During Phase 2–3)

| ID | Unresolved Item | Impacted Area | Target Resolution Phase |
| :--- | :--- | :--- | :--- |
| **UD-001** | Exact supported log file formats (e.g., `.json`, `.jsonl`, `.evtx`, `.csv`, `.log`/syslog) | Log Analysis parser & validation | Phase 3 (upon dataset inspection) |
| **UD-002** | Exact maximum upload file size and record limits per log/PDF upload | Backend API & performance | Phase 2 |
| **UD-003** | Exact Supabase existing schema, RLS policies, and bucket names | Database integration | Before Phase 2 DB work (pending audit) |
| **UD-004** | Exact WHOIS Python library choice (e.g., `python-whois` vs. `whois` CLI/socket) | Threat Detection backend | Phase 2 |
| **UD-005** | Rate-limit handling policy for VirusTotal free-tier (e.g., 4 req/min) & AbuseIPDB | Threat Detection UX & queueing | Phase 2 |
| **UD-006** | Exact ML model family (e.g., Random Forest, XGBoost, Logistic Regression) | ML pipeline | Phase 3 (after dataset EDA) |
| **UD-007** | Official open-source or academic license for root `README.md` | Repository governance | Owner decision |

---

## 4. Cross-Reference to Detailed Specifications

- Detailed Functional Requirements: [FUNCTIONAL_REQUIREMENTS.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/docs/phase-01-analysis/FUNCTIONAL_REQUIREMENTS.md)
- Detailed Non-Functional Requirements: [NON_FUNCTIONAL_REQUIREMENTS.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/docs/phase-01-analysis/NON_FUNCTIONAL_REQUIREMENTS.md)
- Module-by-Module Specifications: [MODULE_SPECIFICATIONS.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/docs/phase-01-analysis/MODULE_SPECIFICATIONS.md)
