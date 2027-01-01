# Cyber Black Sentinel

**Centralized Security Operations and Threat Monitoring Platform**

Cyber Black Sentinel is a full-stack Security Operations Center (SOC) web platform that unifies security log analysis, deterministic authentication-correlation detection, supplementary machine-learning scoring, external threat intelligence enrichment, local cryptographic utilities, evidence-linked incident investigation, and centralized PDF security documentation.

---

## 1. Project Overview

Cyber Black Sentinel was developed to provide SOC analysts, security engineers, and cybersecurity students with a cohesive, transparent, and auditable investigation workflow built on real persisted telemetry rather than synthetic dashboard metrics.

Every module operates over a shared Supabase PostgreSQL schema protected by Row Level Security (RLS) and private Supabase Storage buckets, with strict separation between:

- **Final detection classification** (`Suspicious` / `Normal`),
- **Supplementary ML ranking scores** (`PU-Bagging Random Forest v1.0.0` and `Isolation Forest`), and
- **External Threat Intelligence reputation** (`VirusTotal v3` and `AbuseIPDB v2`).

---

## 2. Key Features

- **SOC Dashboard:** Real-time KPI summary cards (`Total Events`, `Security Alerts`, `Open Incidents`, `Active Investigations`, `Analysis Jobs`), 24-hour 4-severity `Threat Activity` donut chart (`Critical`, `High`, `Medium`, `Low`), interactive `Incident Status` chart, `2 × 2` icon `Quick Actions`, and matched 5-item `Recent Security Events` & `SOC Activity Feed`.
- **Log Analysis:** Upload and parse `.log` files (Windows Event JSONL, Zeek JSONL, and Linux `auditd`), inspect complete parsed & raw records, review deduplicated Security Findings, track Analysis History, and export PDFs.
- **Threat Detection:** Strict two-category final classification (`Suspicious` / `Normal`) driven by deterministic authentication-correlation rules (`CBS-AUTH-SEQ-001/002/003`), with `PU-Bagging Random Forest v1.0.0` preserved strictly as supplementary ML evidence.
- **Threat Intelligence:** Independent VirusTotal v3, AbuseIPDB v2, and WHOIS/RDAP indicator investigation with IPv4/IPv6 validation, private-IP exclusion, caching, deduplication, and provider rate-limit handling.
- **Decode Workspace:** 100% local browser-side tools — `Encode & Decode`, `Hash Analyzer`, `Encryption & Decryption` (AES-256-GCM with PBKDF2 passphrase or 256-bit raw key), `Watchlist`, and `Investigation History` (zero secret/key persistence).
- **Incident Management:** Create incidents linked directly to analysed logsets, investigate records with severity/status filters, maintain analyst notes and timelines, update statuses, export reports, and safely delete incidents without removing source logs.
- **Documentation:** Centralized reporting module with three sections — `Documents`, `Report Generator`, and `History` — generating ReportLab PDFs with structured tables, inline PDF preview, downloads, snapshot detail pages, and safe deletion.
- **Theming & UX:** Consistent responsive design across light and dark modes, with deep-blue module headers in light mode and crisp white headers in dark mode.

---

## 3. Application Modules

| Module | Description |
| --- | --- |
| **Dashboard** | Aggregated SOC KPIs, 4-severity 24h Threat Activity donut, Incident Status donut, `2 × 2` Quick Actions, 5 most recent Security Events, and 5 most recent SOC Activity items. |
| **Log Analysis** | 5-tab workspace (`Overview`, `Upload Logs`, `Analysed Logs`, `Security Findings`, `Analysis History`) supporting Windows Event JSONL, Zeek JSONL, and Linux `auditd`. |
| **Threat Intelligence** | Indicator investigation across VirusTotal v3, AbuseIPDB v2, and WHOIS/RDAP with independent `HIGH` / `MEDIUM` / `LOW` / `UNKNOWN` status scoring. |
| **Decode** | Local-only `Encode & Decode`, `Hash Analyzer`, `Encryption & Decryption` (AES-256-GCM), `Watchlist`, and `Investigation History`. *(Legacy JWT Inspector removed.)* |
| **Incident Management** | Dedicated logset-linked investigation workspace with overview metrics, complete log records table, notes, activity timeline, status/severity management, and PDF reports. |
| **Documentation** | Three-section reporting library: `Documents` (searchable table with `View`, `Preview`, `Download`, `Delete`), `Report Generator` (multi-source filtered PDF builder), and `History` (read-only audit trail). |
| **Profile & Settings** | Authenticated analyst profile management, password/security controls, and theme/workspace preferences. |

---

## 4. Threat Detection Architecture

### A. Final Detection Classification (Two-Category Policy)
All user-facing views, filters, summaries, and reports enforce **exactly two** final classifications:
- **`Suspicious`** — Matched a verified deterministic/correlation rule or compatible anomaly criterion.
- **`Normal`** — Required evaluation stages completed with zero qualifying suspicious evidence *(explicitly noted as not proof that an event is completely safe)*.
- Unsupported formats or processing failures stay outside both categories (`classification = None`, counted separately as `unprocessed`).

### B. Deterministic Correlation Rules (`CBS-AUTH-SEQ-001` – `003`)
Evaluated per event family (Windows `4624`/`4625` and Linux `auditd` `USER_AUTH` kept strictly separate):
- **`CBS-AUTH-SEQ-001` (Repeated Failures):** `>= 5` failures within `300s`, grouped by `(family, source_ip, username)`. Severity: `High` (privileged users) / `Medium`.
- **`CBS-AUTH-SEQ-002` (Failed Then Success):** `>= 3` prior failures followed by success within `600s`, grouped by `(family, source_ip, username)`. Severity: `High`.
- **`CBS-AUTH-SEQ-003` (Password Spraying):** `>= 3` failures across `>= 2` distinct usernames within `1800s`, grouped by `(family, source_ip)`. Severity: `High`.

### C. Supplementary ML Evidence
- **`PU-Bagging Random Forest v1.0.0`** (`ml/artifacts/logx_threat_detection/pu_bagging_random_forest_v1.0.0.joblib`, `3.10 MB`) is preserved with its original thresholds (`0.5` / `0.9`) and metadata as **`supplementary_evidence`**.
- Due to documented **NTLM protocol shortcut bias** in its training distribution, PU-RF ranking scores are **not** calibrated attack probabilities and do **not** solely determine `Suspicious` vs `Normal`.
- `Normal` events never inherit supplementary PU-RF risk tiers (`High`/`Critical`/`Medium`) as final detection severity.
- Single source of truth: `classify_persisted_event()` in `backend/app/services/log_service.py` drives **Analysed Logs**, **Security Findings**, and **Incident Management** identically.

---

## 5. Threat Intelligence Architecture

- **Providers:** VirusTotal API v3, AbuseIPDB API v2, and WHOIS/RDAP.
- **Safety:** API keys remain strictly backend-only; private/reserved IPs are excluded before external queries; provider outages never block log analysis.
- **Caching & Limits:** TTL caching, single-flight deduplication, timeouts, and rate-limit respect (VirusTotal public API: 4 req/min).
- **Statuses (`sentinel_ti_status_v1`):** `HIGH`, `MEDIUM`, `LOW`, `UNKNOWN` (missing provider data never becomes a false `LOW`).
- **Independence:** External IP reputation is never mixed into the ML classification or used to overwrite `Suspicious` / `Normal`.

---

## 6. System Architecture

```mermaid
flowchart LR
    U[Analyst Browser] --> FE[React 18 + Vite Frontend]
    FE -->|JWT + REST| API[Flask REST API]
    API --> AUTH[Supabase Auth / JWT Middleware]
    API --> SVC[Service Layer: Logs, Detection, Incidents, Reports, Dashboard]
    SVC --> DB[(Supabase PostgreSQL + RLS)]
    SVC --> ST[(Supabase Private Storage)]
    SVC --> ML[ML Inference: PU-RF v1.0.0 & Isolation Forest]
    SVC --> TI[Threat Intel: VirusTotal v3, AbuseIPDB v2, WHOIS/RDAP]
    SVC --> PDF[ReportLab PDF Service]
```

### Application Workflow

## 7. Core Application Workflows

1. **Authenticate:** Sign in via Supabase Auth (email/password or Google OAuth) to establish a JWT-protected workspace session.
2. **Upload & Parse Logs:** Upload a `.log` file (`<= 25 MB` app policy) in **Log Analysis** → format auto-detection → parsing, normalization, and safe enrichment.
3. **Evaluate & Persist:** Run correlation rules + supplementary ML scoring → persist `log_events`, `detection_findings`, and `analysis_jobs` summary metrics.
4. **Enrich Indicators:** Manually trigger **Threat Intelligence** lookups for public IPs/domains/URLs/hashes on demand.
5. **Investigate & Correlate:** Open **Analysed Logs**, **Security Findings**, or link a logset inside **Incident Management** to inspect raw/normalized events and record analyst notes.
6. **Document & Export:** Use **Documentation → Report Generator** to compile filtered multi-source PDFs with structured 8-column log record tables, preview inline, download, or review **History**.

---

## 8. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18.3, Vite 6.0, Tailwind CSS 4.0, React Router 7.1, Axios, Lucide React, Framer Motion |
| **Backend** | Python 3.11+, Flask 3.1, Flask-Cors 5.0, PyJWT, httpx, PyYAML |
| **Database / Auth / Storage** | Supabase PostgreSQL (RLS), Supabase Auth, Supabase Private Storage |
| **Machine Learning** | scikit-learn, pandas, numpy, joblib (`ml/artifacts/`) |
| **Threat Intelligence** | VirusTotal API v3, AbuseIPDB API v2, WHOIS / RDAP |
| **PDF Generation** | ReportLab, pypdf |
| **Testing** | pytest (backend), Vitest (frontend) |
| **Deployment** | Vercel (frontend) + Persistent Python container host (backend) |

---

## 9. Repository Structure

```text
Cyber-Black-Sentinel/
├── README.md                  # Authoritative project documentation
├── LICENSE                    # MIT License
├── .gitignore                 # Excludes .env, caches, node_modules, raw datasets
├── .editorconfig / .gitattributes
├── .env.example
├── frontend/                  # React + Vite SOC web application
│   ├── src/
│   │   ├── components/        # Dashboard, log-analysis, decode, incidents, reports UI
│   │   ├── pages/             # Route-level workspace pages
│   │   ├── services/          # API clients & local Decode storage services
│   │   └── styles/index.css   # Tailwind CSS & light/dark theme tokens
│   ├── package.json / package-lock.json
│   ├── vite.config.js
│   ├── vercel.json            # SPA routing rewrites & security headers
│   └── .env.example
├── backend/                   # Flask REST API
│   ├── app/
│   │   ├── integrations/      # Supabase, VirusTotal, AbuseIPDB, WHOIS/RDAP
│   │   ├── middleware/        # Auth & error handling
│   │   ├── repositories/      # Data access layer
│   │   ├── routes/            # REST endpoints (/api/v1/*, /health*)
│   │   ├── services/          # Business logic, detection, ML, PDF reporting
│   │   └── utils/             # Pagination & response helpers
│   ├── migrations/            # Reviewed SQL schema, indexes, RLS & storage policies
│   ├── tests/                 # pytest suite
│   ├── requirements.txt / requirements-dev.txt
│   ├── run.py
│   └── .env.example
├── ml/                        # ML preprocessing, feature engineering & artifacts
│   ├── artifacts/             # Production joblib models, schemas & metadata (8.22 MB)
│   ├── preprocessing/         # Parsers (Windows, Zeek, Linux auditd) & cleaners
│   ├── feature_engineering/
│   ├── training/
│   ├── evaluation/
│   └── README.md
├── deployment/                # Environment manifest & operations guide
│   ├── production_environment_variables.md
│   └── PRODUCTION_OPERATIONS_GUIDE.md
└── cleanup/
    └── REPOSITORY_CLEANUP_SUMMARY.md
```

The structure above is a high-level overview. Refer to the repository for the complete current file tree.

---

## 10. Prerequisites

- **Node.js** 18+ and **npm**
- **Python** 3.11+
- **Git**
- A **Supabase** project (PostgreSQL, Auth, Storage)

| Requirement | Purpose |
|---|---|
| Git | Repository management. |
| Node.js | Frontend development. |
| npm | Frontend dependencies. |
| Python 3.11 | Backend environment. |
| Supabase Project | Database, authentication and storage. |
| VirusTotal API Key | Threat intelligence integration. |
| AbuseIPDB API Key | Threat intelligence integration. |

## 11. Local Setup (Windows PowerShell)

```powershell
# 1. Clone repository
git clone https://github.com/KoyyadaRohith/Cyber-Black-Sentinel.git
cd Cyber-Black-Sentinel

# 2. Backend setup
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
Copy-Item .env.example .env
# Edit backend/.env with your Supabase URL/keys and optional TI keys

# 3. Start Flask backend (http://127.0.0.1:5000)
.\.venv\Scripts\python.exe run.py
```

In a second terminal:

```powershell
# 4. Frontend setup
cd frontend

npm install
Copy-Item .env.example .env.local
# Edit frontend/.env.local with VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_API_BASE_URL

# 5. Start Vite frontend (http://127.0.0.1:5173)
npm run dev
```

Verify backend health:

```powershell
curl http://127.0.0.1:5000/health
curl http://127.0.0.1:5000/health/supabase
```

---

## 12. Environment Variables

See [`deployment/production_environment_variables.md`](deployment/production_environment_variables.md) for the complete manifest.

- **Frontend (`frontend/.env.local` — Public `VITE_*` only):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`.
- **Backend (`backend/.env` — Private):** `FLASK_ENV`, `FLASK_HOST`, `FLASK_PORT`, `FLASK_SECRET_KEY`, `CORS_ORIGINS`, `MAX_UPLOAD_MB`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` *(optional, backend-only)*, `SUPABASE_JWT_SECRET` / `SUPABASE_JWKS_URL`, `SUPABASE_STORAGE_LOGS_BUCKET`, `SUPABASE_STORAGE_REPORTS_BUCKET`, `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`.

**Never commit `.env`, `.env.local`, or secret keys.**

---

## 13. Database Setup

SQL definitions, relationships, indexes, RLS policies, and private storage policies live in [`backend/migrations/`](backend/migrations/). Review each script carefully before applying against your Supabase project in order (`00_DATABASE_PREFLIGHT.sql` → `09_LOG_DELETE_RLS_ADDITIVE.sql`). Never disable RLS or run destructive resets on existing production data.

---

## 14. Running Tests & Build

```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Frontend tests
cd frontend
npx vitest run

# Frontend production build
npm run build
```

*Note:* `backend/tests/test_two_category_classification.py::test_9_auditd_57_record_fixture_regression` references an optional external local file (`C:\Users\koyya\Downloads\cyber_black_sentinel_20ip_authentication_logset_v2.log`) outside the repository and may be skipped or fail with `PermissionError` in sandboxed environments.

---

## 15. Deployment Architecture

- **Frontend (`frontend/`):** Deploy to **Vercel** using the included [`frontend/vercel.json`](frontend/vercel.json) (`npm run build`, output `dist`, SPA rewrites, security headers).
- **Backend (`backend/`):** Deploy to a **persistent Python container host** (e.g., Render, Railway, Fly.io, or Google Cloud Run) serving `run:app` via Gunicorn. *(Measured Python runtime dependencies total ~276.9 MB for selected packages / ~401.4 MB total `site-packages`, exceeding Vercel's 250 MB uncompressed serverless Python limit.)*
- **Database / Auth / Storage:** Hosted on **Supabase**.
- See [`deployment/PRODUCTION_OPERATIONS_GUIDE.md`](deployment/PRODUCTION_OPERATIONS_GUIDE.md) for deployment, rollback, and troubleshooting steps.

---

## 16. Security Practices

- Supabase JWT authentication & strict per-user RLS ownership checks.
- Private Supabase Storage buckets for uploaded logs and generated PDFs.
- Backend-only Threat Intelligence API keys and service credentials.
- Non-destructive incident and report deletion (source logs and findings are always preserved).
- Decode Workspace AES-256-GCM keys, passphrases, and decrypted secrets are never stored in browser storage.
- Strict CORS allowlist and security headers in `frontend/vercel.json`.

---

## 17. Known Limitations

- `PU-Bagging Random Forest v1.0.0` exhibits documented `NTLM` protocol bias and is used solely as supplementary evidence.
- Linux `auditd` currently relies on deterministic rules (`CBS-AUDITD-001/002/003` & correlation rules) because no compatible Linux-native ML model has been trained yet.
- External Threat Intelligence lookups depend on valid API keys and respect provider rate limits.
- Live cloud deployment (Vercel + backend container host) is documented and configured for frontend (`frontend/vercel.json`), pending hosting credentials.

---

## 18. Future Enhancements

- Train a dedicated, balanced Linux `auditd` authentication ML model once curated lab datasets are validated.
- Add calibrated probability scoring and multi-protocol evaluation for Windows authentication models.
- Move 25 MB log uploads to direct signed uploads into private Supabase Storage.
- Add automated CI workflows for `pytest`, `vitest`, and `vite build`.

---

## 19. Project Status

- **Repository:** `https://github.com/KoyyadaRohith/Cyber-Black-Sentinel.git`
- **Release Tag:** `v1.0.0-freeze`
- **Status:** Application complete, verified by automated backend & frontend tests and clean Vite production build; ready for cloud hosting configuration.

---

## 20. License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

## 21. Acknowledgements & References

- [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/)
- [Flask](https://flask.palletsprojects.com/) · [ReportLab](https://www.reportlab.com/)
- [Supabase](https://supabase.com/docs)
- [scikit-learn](https://scikit-learn.org/)
- [VirusTotal API v3](https://docs.virustotal.com/) · [AbuseIPDB API v2](https://docs.abuseipdb.com/)
