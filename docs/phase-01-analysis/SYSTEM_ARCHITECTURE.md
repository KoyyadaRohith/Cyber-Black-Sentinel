# System Architecture  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Proposed Architecture (Aligned with V1.0 Requirements)  
**Note:** Confirmed decisions are separated from proposed designs and unresolved items pending Miro board review and Phase 2/3 validation.

---

## 1. High-Level Architecture Overview

Cyber Black Sentinel follows a **three-tier web application architecture**:

1. **Presentation Layer (React + Vite + Tailwind CSS):** Single-page application (SPA) with six module views, local browser-side Decode/crypto utilities, and Supabase Auth session management.
2. **Application & Intelligence Layer (Python + Flask REST API):** Handles authenticated API requests, log format detection, parsing/normalization, ML inference, Sigma/rule evaluation, external threat-intel orchestration (WHOIS, VirusTotal, AbuseIPDB), PDF generation (ReportLab), PDF extraction (`PyMuPDF`/`pypdf`), and report consolidation.
3. **Data, Auth & Storage Layer (Existing Supabase Platform):**
   - **Supabase Auth:** User authentication and JWT issuance.
   - **Supabase PostgreSQL + RLS:** Relational persistence for profiles, jobs, parsed events, findings, rules, lookups, incidents, and report metadata.
   - **Supabase Storage:** Object storage for raw uploaded log files and generated/uploaded PDFs.

```mermaid
flowchart LR
    subgraph Client["Presentation Layer (React + Vite + Tailwind CSS)"]
        UI["6 Modules UI\n(Dashboard, Log Analysis, Threat Detection,\nDecode, Incident Mgmt, Automation & Reports)"]
        LocalDecode["Local Browser Decode & Web Crypto\n(Base64/URL/Hex/HTML/Unicode, Hashing,\nJWT Decode, AES-256-GCM)"]
    end

    subgraph Backend["Application Layer (Python + Flask REST API)"]
        AuthMW["JWT Auth Middleware"]
        LogEngine["Log Format Detector,\nParser & Feature Extractor"]
        MLEngine["ML Inference Service\n(Scikit-learn / Joblib)"]
        RuleEngine["Rule & Sigma Engine\n(PyYAML)"]
        ThreatSvc["Threat Intel Orchestrator\n(WHOIS, VirusTotal, AbuseIPDB)"]
        PDFSvc["PDF Service\n(ReportLab + PyMuPDF/pypdf)"]
    end

    subgraph Supabase["Data & Storage Layer (Existing Supabase Project)"]
        SupaAuth["Supabase Auth"]
        SupaDB["Supabase PostgreSQL + RLS"]
        SupaStore["Supabase Storage\n(Raw Logs & PDFs)"]
    end

    subgraph External["External Threat Intel APIs"]
        WHOIS["WHOIS"]
        VT["VirusTotal API"]
        Abuse["AbuseIPDB API"]
    end

    UI -->|HTTPS + Bearer JWT / Axios| AuthMW
    UI --> LocalDecode
    UI <-->|Login / Session| SupaAuth
    AuthMW --> LogEngine
    AuthMW --> ThreatSvc
    AuthMW --> PDFSvc
    LogEngine --> MLEngine
    LogEngine --> RuleEngine
    ThreatSvc --> WHOIS
    ThreatSvc --> VT
    ThreatSvc --> Abuse
    Backend <-->|SQL / REST / Service Role| SupaDB
    Backend <-->|Upload / Signed Download| SupaStore
```

---

## 2. Component Responsibilities

### 2.1 Frontend Components (Confirmed Stack)
- **React + Vite + JavaScript:** Modular SPA organized around the six approved modules.
- **Tailwind CSS + Lucide React:** Light enterprise UI theme (white/light-blue surfaces, dark navy text, blue accents).
- **React Router:** Client-side routing for `/dashboard`, `/log-analysis`, `/threat-detection`, `/decode`, `/incidents`, `/reports`, and `/login`.
- **Axios:** HTTP client with request interceptor attaching the Supabase `access_token` (`Authorization: Bearer <token>`).
- **Local Decode Utilities:** Executes Base64, URL, Hex, HTML entity, Unicode, MD5/SHA-1/SHA-256 hashing, JWT inspection, and AES-256-GCM encryption/decryption locally in the browser.

### 2.2 Backend Services (Confirmed Stack + Proposed Modularity)
- **Flask REST API:** Exposes versioned endpoints (proposed `/api/v1/...`) with strict request validation and error formatting.
- **Auth Middleware:** Verifies Supabase JWT signatures/claims on protected routes and extracts `user_id` for ownership scoping.
- **Log Parser & Preprocessing Engine:**
  - Automatically inspects uploaded files (magic bytes, structure, headers/keys) to detect supported log formats without manual selection.
  - Preserves original log files in Supabase Storage and maps each parsed `log_events` row back to its source file and line/record index.
  - Normalizes fields and extracts features matching the offline ML training pipeline.
- **ML Inference Service (Inference-Only at Runtime):**
  - Loads serialized model and preprocessing artifacts (via `Joblib`) at startup.
  - Produces predictions (`Normal`, `Suspicious`, `Potentially Malicious`) and confidence scores where supported.
  - *Training vs. Inference Separation:* Model training, evaluation, and artifact export happen strictly offline during Phase 3.
- **Rule & Sigma Evaluation Engine:**
  - Evaluates deterministic detection rules and supported Sigma YAML rules (`PyYAML`) against normalized log records.
  - Produces explicit `rule_matches` records distinct from ML predictions.
- **Threat Intelligence Integration Service:**
  - Routes validated IOCs to **WHOIS**, **VirusTotal**, and/or **AbuseIPDB** only.
  - Isolates per-tool exceptions/timeouts so partial results succeed independently.
  - Persists results in `threat_intel_lookups` so `Get Overall Results` reuses cached lookups.
- **PDF Generation & Extraction Service:**
  - **Generation (`ReportLab`):** Generates Analysis Summary PDFs, Complete Analysed Logs PDFs, Filtered Findings PDFs, Individual/All/Overall Threat Detection PDFs, Incident PDFs, and Consolidated Security Reports.
  - **Extraction (`PyMuPDF` or `pypdf`):** Extracts text from uploaded Log Analysis findings PDFs (for Threat Detection IOC pre-population) and multi-PDF uploads (for Automation & Reports consolidation), flagging scanned/unreadable files cleanly.
  - **Central Registration:** Uploads every generated PDF to Supabase Storage and inserts a metadata row into `security_reports`.

---

## 3. Data Flow & Communication Patterns

### 3.1 Authentication Workflow
1. User signs in via Supabase Auth in the React frontend.
2. Supabase returns a JWT session; frontend stores session securely via Supabase client.
3. All Flask API calls include `Authorization: Bearer <jwt>`.
4. Flask verifies the JWT and enforces user ownership on every database/storage operation, complemented by PostgreSQL RLS.

### 3.2 Confirmed vs. Proposed Architectural Decisions

| Area | Status | Details |
| :--- | :--- | :--- |
| Six-module frontend + Flask + Supabase + ML/Sigma + ReportLab stack | **Confirmed** | Specified in V1.0 master specification. |
| Offline ML training / runtime inference only | **Confirmed** | Specified in V1.0 master specification. |
| Async job tracking (`analysis_jobs`) for large log files | **Proposed** | Recommended to avoid HTTP timeouts on large log uploads. |
| Backend-proxied external Threat Intel calls | **Confirmed / Best Practice** | Keeps VirusTotal and AbuseIPDB API keys off the client. |
| Exact Supabase table/bucket names | **Unresolved** | Pending live audit of existing Supabase project. |
