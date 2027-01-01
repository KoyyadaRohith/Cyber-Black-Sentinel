# Technical Specification  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Technical Specification Baseline  
**Purpose:** Define the approved technology stack, proposed API surface, ML/Sigma runtime integration, PDF architecture, and environment configuration contract.

---

## 1. Approved Technology Stack

| Layer | Technology | Role in V1.0 |
| :--- | :--- | :--- |
| **Frontend Framework** | React + Vite (JavaScript) | Single-page application and build tooling |
| **Styling & Icons** | Tailwind CSS + Lucide React | Light enterprise UI components and iconography |
| **Routing & HTTP** | React Router + Axios | Client-side navigation and authenticated REST calls |
| **Backend API** | Python 3.11 + Flask | REST API, orchestration, ML inference, PDF processing |
| **Database & Auth** | Existing Supabase (PostgreSQL, Auth, Storage, RLS) | Persistence, user auth, JWT validation, file/PDF storage |
| **ML & Data Processing** | Pandas, Scikit-learn, Joblib | Feature processing, offline training (Phase 3), runtime inference |
| **Rule Detection** | PyYAML | Parsing and evaluating supported Sigma YAML rules |
| **Threat Intelligence** | WHOIS, VirusTotal API v3, AbuseIPDB API v2 | IOC enrichment (strictly these three tools) |
| **PDF Generation** | ReportLab | Structured PDF report generation |
| **PDF Extraction** | PyMuPDF (`fitz`) or `pypdf` | Text extraction from uploaded PDFs |
| **Testing** | Pytest (backend) + Vitest/RTL (frontend, proposed) | Automated unit and integration testing |

---

## 2. Proposed REST API Surface (Flask Backend)

*Note: Exact endpoint paths are proposed for Phase 2 implementation and will be finalized in the Phase 2 API contract.*

| Module | Proposed Endpoint Group | Key Operations |
| :--- | :--- | :--- |
| **Health / Auth** | `GET /api/v1/health` | Service health check (no secrets exposed) |
| **Dashboard** | `GET /api/v1/dashboard/summary` | Aggregated counts across logs, threat intel, incidents, reports |
| **Log Analysis** | `POST /api/v1/logs/upload`<br>`GET /api/v1/logs/jobs/:id`<br>`GET /api/v1/logs/jobs/:id/events`<br>`POST /api/v1/logs/jobs/:id/pdf` | Upload & auto-detect log format; fetch summary & paginated events; generate Summary / Complete / Filtered PDFs |
| **Threat Detection** | `POST /api/v1/threat/investigate`<br>`POST /api/v1/threat/extract-pdf`<br>`POST /api/v1/threat/overall`<br>`POST /api/v1/threat/pdf` | Run WHOIS/VirusTotal/AbuseIPDB lookups; extract & validate IOCs from Findings PDF; build Overall Results from saved lookups; export PDFs |
| **Incident Mgmt** | `GET/POST /api/v1/incidents`<br>`GET/PATCH/DELETE /api/v1/incidents/:id`<br>`POST /api/v1/incidents/:id/pdf` | CRUD operations on incidents; non-destructive delete; export Incident PDF |
| **Reports** | `GET /api/v1/reports`<br>`POST /api/v1/reports/generate`<br>`POST /api/v1/reports/consolidate`<br>`GET/DELETE /api/v1/reports/:id` | List/filter Report Library; generate filtered reports; consolidate uploaded PDFs or DB records; download/delete |

*Note: Module 4 (Decode) runs locally in the browser and does not require backend decoding endpoints.*

---

## 3. ML Inference & Sigma Integration Design

### 3.1 Separation of Training and Inference
- **Phase 3 (Offline):** Dataset inspection, cleaning, feature engineering, model selection, cross-validation, and serialization (`model.joblib`, `preprocessor.joblib`, `feature_schema.json`).
- **Runtime (Phase 2/4):** Flask loads the serialized artifacts once on startup (or lazy-loaded singleton) and executes `.predict()` / `.predict_proba()` on extracted feature DataFrames.

### 3.2 Rule-Based & Sigma Evaluation
- Sigma rules are stored as `.yml` files (parsed via `PyYAML`) and/or tracked in `sigma_rules`.
- Supported Sigma fields are mapped to the normalized log schema. Unsupported Sigma modifiers or log sources are documented transparently rather than silently ignored.
- Each event records both `ml_prediction` (with optional confidence) and `rule_matches` independently so analysts can distinguish statistical ML flags from deterministic rule hits.

---

## 4. Threat Intelligence Integration Contract

| Tool | Supported IOCs | Key Output Fields | Failure Isolation |
| :--- | :--- | :--- | :--- |
| **WHOIS** | Domain, IP (where available) | Registrar, created/updated/expiry dates, name servers, org | Timeout / private WHOIS handled gracefully |
| **VirusTotal** | IP, Domain, URL, File Hash | Malicious, suspicious, harmless, undetected counts, vendor stats | Rate-limit (HTTP 429) or timeout isolated to VT card |
| **AbuseIPDB** | IP only | Abuse confidence score, total reports, last reported, country/ISP, categories | Non-IPs marked N/A; API errors isolated to AbuseIPDB card |

---

## 5. PDF Generation & Extraction Design

- **ReportLab:** Uses a shared corporate template (navy headers, blue accent bars, structured tables, page numbers, timestamps, and explicit disclaimers/limitations).
- **PyMuPDF / `pypdf`:**
  - Checks extracted text length per page. If a page yields zero or near-zero text, it is flagged as **unreadable / scanned (OCR not included in V1.0)** so the analyst is notified rather than given empty/fabricated summaries.
  - All extracted IOCs pass strict regex + syntax validation (`ipaddress`, domain/URL validators, hex hash length checks) before being presented to the analyst.

---

## 6. Environment Configuration Placeholders

Backend `.env.example` (no real secrets):
```ini
FLASK_ENV=development
FLASK_SECRET_KEY=<your-flask-secret-key>
SUPABASE_URL=<your-supabase-project-url>
SUPABASE_ANON_KEY=<your-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
VIRUSTOTAL_API_KEY=<your-virustotal-api-key>
ABUSEIPDB_API_KEY=<your-abuseipdb-api-key>
MAX_UPLOAD_MB=25
```

Frontend `.env.example`:
```ini
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```
