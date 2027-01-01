# Cyber Black Sentinel – Central Management System in Security Operations

> **Project Status:** Under Active Development  **Phase 1 (Analysis & Documentation)** and **Phase 2 (Project Initialization & Environment Setup)** completed; Phase 3 (Dataset Integration & ML Pipeline) pending approval. Module features are not yet implemented.

---

## 1. Project Introduction

**Cyber Black Sentinel** is a web-based Security Operations Centre (SOC) management application designed for cybersecurity students, trainees, and junior SOC analysts. It unifies routine security log analysis, machine-learning-assisted threat identification, threat-intelligence enrichment, local decoding and cryptographic utilities, incident management, and centralized PDF reporting inside one clean, light-enterprise web workspace.

---

## 2. Abstract

Entry-level SOC analysts and cybersecurity learners often rely on fragmented utilitiescommand-line scripts, standalone web decoders, spreadsheets, and multiple threat-intelligence portalsto triage security logs and document incidents. Cyber Black Sentinel consolidates these essential workflows into **six structured, interconnected modules** powered by a React + Vite + Tailwind CSS frontend, a Python + Flask REST API backend, a Scikit-learn machine learning and Sigma/rule-based detection pipeline, and Supabase (PostgreSQL, Auth, Storage, Row Level Security). By preserving raw log evidence, separating automated ML predictions from deterministic rules and external intelligence, and registering all exported PDFs in a central library, the platform provides a realistic, auditable, and beginner-friendly SOC workspace.

---

## 3. Problem Statement

Security threats and incident volumes continue to grow, yet junior analysts and students face two competing challenges:
1. **Tool Fragmentation:** Switching between disconnected log viewers, online decoders, threat-intel portals, and manual document editors breaks evidence traceability and slows triage.
2. **Enterprise SIEM Complexity:** Full-scale enterprise SIEM/SOAR platforms require heavy infrastructure and complex administration that obscure core analytical workflows for learners.

---

## 4. Proposed System

Cyber Black Sentinel provides a centralized, web-based SOC analyst workspace built around **exactly six top-level modules**:
1. **Dashboard**
2. **Log Analysis**
3. **Threat Detection**
4. **Decode**
5. **Incident Management**
6. **Automation & Reports**

The system automates log format detection upon upload, combines pre-trained ML classification with Sigma/rule matching, isolates external threat-intelligence lookups to three vetted providers (WHOIS, VirusTotal, AbuseIPDB), performs all decoding and AES-256-GCM cryptography locally in the browser, maintains non-destructive incident evidence links, and centralizes all PDF reporting.

---

## 5. Project Objectives

- Centralize core Tier-1 SOC triage, investigation, incident tracking, and reporting workflows.
- Automatically identify supported security log formats without manual source-type selection.
- Combine offline-trained ML classification with deterministic rule/Sigma detections while clearly distinguishing both from external threat intelligence.
- Provide safe, local browser-side encoding/decoding, hashing, JWT inspection, and AES-256-GCM encryption/decryption.
- Preserve original log files and evidence links across modules without destructive cascading deletes.
- Standardize PDF reporting with automatic registration in a central Report Library and consolidated summary generation.

---

## 6. Key Features

- **Zero-Configuration Log Upload:** Direct log upload with automatic format detection, normalization, ML classification, Sigma rule matching (`PyYAML`), and IOC extraction.
- **Dual-Section Log Results:** Separate **Analysis Summary** and **Analysed Logs** views with dedicated Summary, Complete Logs, and Filtered Findings PDFs.
- **Three-Tool Threat Intelligence:** Independent **WHOIS**, **VirusTotal**, and **AbuseIPDB** cards with partial-failure isolation, findings-PDF IOC import (with analyst review), and consolidated **Get Overall Results** reusing saved lookups.
- **Local Security Utilities:** Browser-side Decode & Encode (Base64, URL, Hex, HTML, Unicode), Hash Analyzer (MD5, SHA-1, SHA-256), JWT Inspector (with explicit non-verification warning), and AES-256-GCM Encryption/Decryption.
- **Evidence-Linked Incident CRUD:** Create, view, update, search, filter, and non-destructively delete incidents (`Open`, `Investigating`, `Resolved`).
- **Centralized Automation & Reports:** Auto-registered Report Library, filtered report generation, multi-PDF upload consolidation, and database-backed 10-section security summaries.

---

## 7. Six Application Modules

| # | Module | Core Purpose |
| :--- | :--- | :--- |
| **1** | **Dashboard** | Clean overview of security activity, log/threat/incident statistics, recent actions, and quick links. |
| **2** | **Log Analysis** | Direct log upload, auto-format detection, ML + Sigma/rule analysis, IOC extraction, and 3 PDF exports. |
| **3** | **Threat Detection** | IOC investigation via **WHOIS**, **VirusTotal**, and **AbuseIPDB** only; separate cards & consolidated results. |
| **4** | **Decode** | Local **Decode & Encode**, **Hash Analyzer**, **JWT Inspector**, and **AES-256-GCM Encryption & Decryption**. |
| **5** | **Incident Management** | Simple CRUD incident tracking (`Open`, `Investigating`, `Resolved`) with preserved evidence links. |
| **6** | **Automation & Reports** | Reports Dashboard, filtered generation, central Report Library, and multi-PDF/DB summary consolidation. |

---

## 8. System Architecture Overview

```mermaid
flowchart LR
    Client["React + Vite + Tailwind CSS\n(6 Modules + Local Decode/Crypto)"] -->|Bearer JWT / Axios| API["Python + Flask REST API\n(Auth, Parsers, ML Inference,\nSigma, Threat Intel, PDF)"]
    Client <-->|Auth| SupaAuth["Supabase Auth"]
    API <-->|SQL + RLS| SupaDB["Supabase PostgreSQL"]
    API <-->|Logs & PDFs| SupaStore["Supabase Storage"]
    API --> External["WHOIS | VirusTotal | AbuseIPDB"]
```

---

## 9. Complete Application Workflow

1. **Upload & Analyse Logs:** Analyst uploads a security log in **Log Analysis** → format is auto-detected → records are parsed, normalized, and evaluated by the pre-trained ML model and Sigma rules → IOCs are extracted.
2. **Investigate IOCs:** Selected IOCs (or an exported Findings PDF) are sent from **Log Analysis** or **Decode** to **Threat Detection** → independent **WHOIS**, **VirusTotal**, and **AbuseIPDB** cards display results → **Get Overall Results** synthesizes saved lookups.
3. **Track Incidents:** Analysts create incidents in **Incident Management** from Log Analysis, Threat Detection, Decode, or manually, preserving references to original evidence.
4. **Consolidate & Report:** Every generated PDF is auto-registered in **Automation & Reports**, where analysts can filter, preview, download, or generate 10-section consolidated summaries from uploaded PDFs or stored records.

---

## 10. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React |
| **Backend** | Python, Flask REST API |
| **Database, Auth & Storage** | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| **ML & Rules** | Python, Pandas, Scikit-learn, Joblib, PyYAML (Sigma rules) |
| **Threat Intelligence** | WHOIS, VirusTotal API, AbuseIPDB API |
| **PDF Processing** | ReportLab (generation), PyMuPDF / `pypdf` (extraction) |
| **Testing** | Pytest (backend), Frontend unit/integration testing (planned in Phase 2) |

---

## 11. Planned Dataset Information

- **Dataset Status:** **Pending Owner-Provided Dataset** (to be manually placed into the workspace during **Phase 3**).
- **Planned Source:** Open Threat Research Forge (**OTRF Security-Datasets**) collection.
- **Planned Categories (to be validated in Phase 3):** Windows Security Events, Windows Sysmon Events, and Linux Authentication Logs.

---

## 12. Machine Learning Approach

- **Offline Training (Phase 3):** Exploratory data analysis, deterministic preprocessing, feature engineering, stratified/scenario-aware splitting, and model training/evaluation occur strictly offline during Phase 3.
- **Runtime Inference (Phase 2/4):** The Flask backend loads serialized model/preprocessor artifacts (`Joblib`) at runtime to classify uploaded logs (`Normal`, `Suspicious`, `Potentially Malicious`) without retraining on analyst uploads.
- **Transparency:** ML predictions are always displayed separately from deterministic Sigma/rule matches and external threat intelligence.

---

## 13. Threat Intelligence Integrations

Threat Detection integrates **exclusively** three services:
1. **WHOIS:** Domain and IP registration metadata (registrar, dates, name servers, organization where available).
2. **VirusTotal:** Reputation and vendor detection counts for IPs, domains, URLs, and file hashes.
3. **AbuseIPDB:** IP abuse confidence score, report count, last reported timestamp, country/ISP, and abuse categories.

---

## 14. Database and Storage

The application uses an **existing Supabase project** (PostgreSQL + Auth + Storage + RLS). Proposed V1.0 tables include `profiles`, `analysis_jobs`, `log_events`, `detection_findings`, `sigma_rules`, `rule_matches`, `threat_intel_lookups`, `incidents`, `incident_evidence`, and `security_reports`, paired with private `raw-logs` and `security-reports` storage buckets. Live schema audit is pending access prior to Phase 2 migrations.

---

## 15. Security Considerations

- Mandatory Supabase Auth JWT verification on protected Flask API routes.
- PostgreSQL Row Level Security (`auth.uid() = user_id`) on all user-owned tables.
- Server-side-only storage for VirusTotal, AbuseIPDB, and Supabase service-role keys.
- Local-only browser execution for Decode utilities with strict plain-text rendering (no payload execution) and zero persistence of encryption keys or passphrases.
- Strict validation and analyst review of IOCs extracted from uploaded PDFs.

---

## 16. Project Structure (Phase 2 Initialized)

```text
Cyber Black Sentinel/
├── README.md
├── .gitignore
├── .gitattributes
├── .editorconfig
├── .env.example
├── frontend/                     # React + Vite + Tailwind CSS foundation
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/           # common/, layout/, shared/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── modules/              # 6 approved module directories
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── .env.example
│   └── README.md
├── backend/                      # Python + Flask REST API foundation
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── routes/               # health.py (GET /api/health)
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middleware/
│   │   ├── utils/
│   │   └── models/
│   ├── tests/
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── run.py
│   ├── .env.example
│   └── README.md
├── ml/                           # ML directories (dataset & training pending Phase 3)
│   ├── datasets/                 # raw/ (pending owner dataset), processed/
│   ├── preprocessing/
│   ├── feature-engineering/
│   ├── training/
│   ├── evaluation/
│   ├── artifacts/
│   ├── notebooks/
│   ├── requirements.txt
│   └── README.md
├── docs/
│   ├── phase-01-analysis/        # Phase 1 analysis, requirements & architecture docs
│   └── implementation/           # PHASE_STATUS.md & phase completion reports
├── tests/
│   ├── integration/
│   └── end-to-end/
└── scripts/
```

---

## 17. Installation Prerequisites (Verified)

- **Node.js** `v24.12.0` (or compatible LTS) and **npm** `11.6.2`
- **Python** `3.11.9` (`venv` + `pip`)
- **Git** `2.55+`
- **Supabase Project** & **API Keys** (VirusTotal, AbuseIPDB  required in later phases)

---

## 18. Environment Configuration Guide (Placeholders)

Copy the `.env.example` templates into local `.env` files (never commit `.env` files):
- Root reference: `.env.example`
- Backend: `backend/.env.example` → `backend/.env`
- Frontend: `frontend/.env.example` → `frontend/.env`

Backend `backend/.env` (server-side only):
```ini
FLASK_ENV=development
FLASK_HOST=127.0.0.1
FLASK_PORT=5000
FLASK_SECRET_KEY=<your-flask-secret-key>
CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
SUPABASE_URL=<your-supabase-project-url>
SUPABASE_ANON_KEY=<your-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
VIRUSTOTAL_API_KEY=<your-virustotal-api-key>
ABUSEIPDB_API_KEY=<your-abuseipdb-api-key>
MAX_UPLOAD_MB=25
```

Frontend `frontend/.env`:
```ini
VITE_API_BASE_URL=http://127.0.0.1:5000
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

---

## 19. Local Development Setup (Verified Phase 2 Foundation)

### Backend (Flask)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe run.py
```
Verify health endpoint: `GET http://127.0.0.1:5000/api/health`

### Frontend (React + Vite + Tailwind CSS)
```powershell
cd frontend
npm install
npm run dev
```
Verify foundation page at `http://127.0.0.1:5173/` (`Cyber Black Sentinel – Frontend Foundation Ready`). Production build: `npm run build`.

*(Module UIs, Supabase connection, and ML inference will be implemented in Phases 3–4.)*

---

## 20. Testing Approach

- **Backend (Verified in Phase 2):** `.\.venv\Scripts\python.exe -m pytest` (currently runs `backend/tests/test_health.py`; expands in Phases 3–4 to parsers, ML inference, Sigma rules, Threat Intel, PDF, and auth).
- **Frontend:** Production build (`npm run build`) verified in Phase 2; component and workflow integration tests planned for Phases 3–4.

---

## 21. Deployment Overview (Planned)

- **Frontend:** Static SPA build (`vite build`) deployable to standard static/edge hosting.
- **Backend:** Python Flask WSGI service (e.g., Gunicorn) with environment-injected secrets.
- **Data/Auth:** Managed Supabase PostgreSQL, Auth, and Storage.

---

## 22. Project Limitations

- **No Runtime ML Training:** Model retraining is offline only.
- **No OCR for Scanned PDFs:** Image-only/scanned PDFs are flagged as unreadable rather than OCR-processed.
- **API Rate Limits:** Free-tier VirusTotal/AbuseIPDB quotas constrain high-volume automated lookups.
- **WHOIS Privacy:** Redacted or rate-limited WHOIS responses may omit registrant fields.
- **V1.0 Scope:** No enterprise SOAR automated response, sandbox detonation, or multi-tenant team RBAC.

---

## 23. Future Scope

- Additional log format parsers and expanded Sigma rule coverage.
- Optional OCR support for scanned PDF ingestion.
- Multi-analyst team workspaces and role-based access control.
- Scheduled/automated recurring log ingestion and alerting pipelines.

---

## 24. Academic Project Information

- **Project Title:** Cyber Black Sentinel – Central Management System in Security Operations
- **Phase 1 Documentation:** See [docs/phase-01-analysis/](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/docs/phase-01-analysis/PHASE_01_COMPLETION_REPORT.md)

---

## 25. License

*License has not yet been officially decided by the project owner.*
