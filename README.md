
# 🛡️ Cyber Black Sentinel
### Centralized Security Operations & Threat Management Platform

Cyber Black Sentinel is a web-based Security Operations Center (SOC) management platform designed to simplify security log analysis, threat detection, threat intelligence, incident investigation and security documentation through a unified workspace.

The platform combines rule-based detection, machine learning-assisted analysis, external threat intelligence services and centralized incident management to help security analysts investigate security events and organize their workflows.

<p align="center">
  <strong>Analyze. Detect. Investigate. Document.</strong>
</p>

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Project Objectives](#-project-objectives)
4. [Core Features](#-core-features)
5. [Application Modules](#-application-modules)
6. [Threat Detection Architecture](#-threat-detection-architecture)
7. [Threat Intelligence Integration](#-threat-intelligence-integration)
8. [System Architecture](#-system-architecture)
9. [Technology Stack](#-technology-stack)
10. [Supported Log Formats](#-supported-log-formats)
11. [Database and Storage](#-database-and-storage)
12. [Project Structure](#-project-structure)
13. [Installation and Setup](#-installation-and-setup)
14. [Environment Configuration](#-environment-configuration)
15. [Running the Application](#-running-the-application)
16. [Testing](#-testing)
17. [Security Practices](#-security-practices)
18. [Deployment](#-deployment)
19. [Known Limitations](#-known-limitations)
20. [Future Enhancements](#-future-enhancements)
21. [Project Information](#-project-information)
22. [License](#-license)

---

## 🚀 Project Overview

Cyber Black Sentinel provides a centralized environment for handling common SOC analyst activities.

Instead of switching between separate log analysis tools, threat intelligence websites, incident tracking applications and document editors, analysts can perform these tasks through a single application.

The platform supports:

- Security log ingestion and analysis.
- Event parsing and normalization.
- Rule-based and correlation-based threat detection.
- Machine learning-assisted threat analysis.
- IP reputation checks through external intelligence providers.
- Security investigation and incident tracking.
- Encoding, decoding, hashing and encryption utilities.
- Customized security report generation and PDF management.

The application uses a React frontend, Flask backend and Supabase services, with a focus on security, evidence preservation and organized investigation workflows.

## 🎯 Problem Statement

SOC analysts and cybersecurity learners frequently use multiple disconnected tools to investigate security events.

This creates several challenges:

1. **Tool Fragmentation:** Log analysis, threat intelligence, decoding and reporting require switching between different applications.
2. **Investigation Complexity:** Manually connecting security events, indicators and incidents can make investigations difficult.
3. **Detection Limitations:** Security teams need to combine behavioural detection, detection rules and external intelligence without confusing their results.
4. **Reporting Challenges:** Preparing structured investigation reports manually consumes time and makes evidence tracking difficult.
5. **Data Management:** Original security evidence must remain accessible without accidental deletion during incident management.

Cyber Black Sentinel addresses these challenges through a unified SOC management workspace.

## 🎯 Project Objectives

- Centralize security monitoring and investigation workflows.
- Support automated detection of supported security log formats.
- Parse and normalize security events.
- Identify suspicious authentication activities through applicable detection rules.
- Integrate existing machine learning models as supplementary detection evidence.
- Enrich eligible IP addresses through VirusTotal and AbuseIPDB.
- Maintain clear separation between detection results and threat intelligence.
- Provide centralized incident investigation and evidence management.
- Generate professional PDF security reports.
- Preserve user data through authenticated access and database security policies.

---

## ✨ Core Features

| Feature | Description |
|---|---|
| SOC Dashboard | Centralized overview of security activity, threats and incidents. |
| Log Analysis | Upload, parse, normalize and investigate supported security logs. |
| Threat Detection | Rule-based and correlation-based detection with supplementary ML evidence. |
| Threat Intelligence | IP reputation enrichment using VirusTotal and AbuseIPDB. |
| Decode Utilities | Encoding, decoding, hashing and encryption/decryption. |
| Incident Management | Create, investigate and manage security incidents. |
| Documentation | Generate, preview, download and manage security PDF reports. |
| Authentication | Secure access using Supabase Auth. |
| Data Protection | PostgreSQL Row Level Security and private storage policies. |

---

## 🧩 Application Modules

### 1. SOC Dashboard

Provides a centralized view of security activity.

**Features:**
- Security activity overview.
- Detection and severity statistics.
- Incident summaries.
- Recent security events.
- Quick navigation to SOC modules.
- Time-based threat activity visualization.

Dashboard statistics are derived from persisted application data and should reconcile with the underlying records.

### 2. Log Analysis

Provides the main security log ingestion and investigation workflow.

**Features:**
- `.log` file upload.
- Automatic log format detection.
- Event parsing and normalization.
- Analysis job management.
- Analysed logset listing.
- Parsed record inspection.
- Search and filtering.
- Detection result summaries.
- Security findings.
- Analysis history.
- PDF exports.

The upload interface currently accepts `.log` files up to the configured application limit of 25 MB.

The file extension alone does not establish compatibility. The file contents must match one of the supported parser formats.

### 3. Threat Detection

Identifies suspicious authentication activities through applicable detection rules and correlation logic.

**Final detection classifications:**

| Classification | Meaning |
|---|---|
| SUSPICIOUS | Security evidence supports suspicious activity. |
| NORMAL | Required evaluation completed without qualifying suspicious evidence. |

Unsupported records and processing failures must remain separate technical states and must not be incorrectly classified as Normal.

**Detection capabilities:**
- Authentication event analysis.
- Repeated authentication failure detection.
- Failed authentication followed by successful login correlation.
- Multiple-user authentication failure patterns.
- Detection rule matching.
- Risk and severity assessment.
- Event-level investigation.
- Supplementary machine learning evidence.

### 4. Threat Intelligence

Enriches eligible public IP addresses using external threat intelligence providers.

**Integrated providers:**

- VirusTotal API v3.
- AbuseIPDB API v2.

**Threat Intelligence statuses:**

| Status | Description |
|---|---|
| HIGH | Strong threat reputation evidence. |
| MEDIUM | Some suspicious or malicious reputation evidence. |
| LOW | Available, sufficiently current information with little reported threat evidence. |
| UNKNOWN | Unavailable, stale or insufficient provider information. |

The application preserves individual provider results and displays a separate combined Threat Intelligence status.

Threat intelligence reputation is not proof that an IP address attacked the monitored system.

### 5. Decode

Provides security utilities for working with encoded data, hashes and encryption.

| Tool | Functionality |
|---|---|
| Encode & Decode | Supported Base64, URL, Hex, HTML and Unicode operations. |
| Hash Analyzer | MD5, SHA-1 and SHA-256 hashing utilities. |
| Encryption & Decryption | AES-256-GCM encryption and decryption. |

**Encryption support:**
- Passphrase-based key derivation using PBKDF2.
- 256-bit raw key mode.
- AES-256-GCM authenticated encryption.
- Secure handling of salt, nonce and encryption metadata.

Encryption keys, passphrases and decrypted secrets must not be stored in application history or exposed through logs.

### 6. Incident Management

Provides a centralized environment for managing security incidents.

**Features:**
- Incident creation and management.
- Incident title and description.
- Severity and status tracking.
- Link incidents to existing analysed logsets.
- Investigation details.
- Evidence management.
- Analyst notes.
- Activity timeline.
- Resolution information.
- Incident reporting.

Deleting an incident must not delete its original security logs or independent detection evidence.

### 7. Documentation

Provides a centralized workspace for generating and managing security documentation.

The module contains three internal sections.

#### Documents
- Browse generated reports.
- Search and filter documents.
- View report details.
- Preview PDF.
- Download PDF.
- Delete generated documents.

#### Report Generator

Generate customized PDF reports using:

- Analysed Logs.
- Security Findings.
- Incident Management.

**Available report capabilities:**
- Select one or multiple logsets.
- Select one or multiple incidents.
- Apply date ranges.
- Filter by severity.
- Filter by detection classification.
- Filter by incident status.
- Configure report sections.
- Preview matching record counts.
- Generate professional PDF reports.

#### History
- Track report generation.
- Track completed and failed operations.
- Track document deletion activities.
- Review report-related activity information.
- Search and filter historical activities.

Generated PDFs are intended to preserve the selected source information as a snapshot at the time of generation.

---

## 🧠 Threat Detection Architecture

Cyber Black Sentinel separates final detection classifications, detection rules, machine learning evidence and external threat intelligence.

### Machine Learning Integration

The application integrates:

**PU Bagging Random Forest v1.0.0**

The existing model is retained as supplementary machine learning evidence.

Its output includes:

- Model name and version.
- RF score.
- RF tier.
- Applied threshold.
- Inference timestamp.
- Model limitation information.

The reliability audit identified a significant NTLM-related training-distribution bias.

Therefore:

- The PU Random Forest is not treated as a standalone general-purpose attack classifier.
- Its original artifacts and thresholds are preserved.
- NTLM alone must not establish malicious activity.
- PU ranking scores must not be described as calibrated attack probabilities.
- Model output remains separate from final detection classification.

### Authentication Correlation Rules

The current detection workflow includes correlation rules for:

| Rule ID | Detection Scenario |
|---|---|
| CBS-AUTH-SEQ-001 | Repeated authentication failures. |
| CBS-AUTH-SEQ-002 | Failed authentication followed by successful authentication. |
| CBS-AUTH-SEQ-003 | Multiple-user authentication failures from a common source. |

The actual thresholds and correlation windows are configured in the backend detection service.

An isolated failed login is not automatically treated as a confirmed attack.

### Detection Evidence Separation

| Evidence Type | Purpose |
|---|---|
| Detection Rules | Identify activity matching configured security conditions. |
| Correlation Rules | Identify suspicious patterns across multiple events. |
| PU Random Forest | Provide supplementary ML ranking evidence. |
| Isolation Forest | Provide supplementary anomaly evidence. |
| Threat Intelligence | Provide external IP reputation information. |

---

## 🌐 Threat Intelligence Integration

Cyber Black Sentinel integrates external intelligence services.

| Provider | API | Information |
|---|---|---|
| VirusTotal | API v3 | Malicious, suspicious, harmless and undetected engine results. |
| AbuseIPDB | API v2 | Abuse confidence score, reports and IP metadata. |

**Additional capabilities:**
- Public IP validation.
- IPv4 and IPv6 support.
- Request deduplication.
- Cached intelligence results.
- Provider timeout handling.
- Rate-limit handling.
- Stale intelligence checks.
- Independent provider result preservation.

Provider API keys remain on the backend and must never be exposed in the frontend.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    USER["SOC Analyst"]
    UI["React + Vite Frontend"]
    API["Flask REST API"]
    AUTH["Supabase Auth"]
    DB["Supabase PostgreSQL"]
    STORAGE["Supabase Storage"]
    PARSER["Log Parsing and Normalization"]
    DETECTION["Detection Rules and Correlation"]
    ML["Supplementary ML Evidence"]
    TI["Threat Intelligence Services"]
    VT["VirusTotal API v3"]
    ABUSE["AbuseIPDB API v2"]
    DOCS["PDF Documentation Services"]

    USER --> UI
    UI --> AUTH
    UI --> API
    API --> DB
    API --> STORAGE
    API --> PARSER
    PARSER --> DETECTION
    DETECTION --> ML
    API --> TI
    TI --> VT
    TI --> ABUSE
    API --> DOCS
```

### Application Workflow

1. Analyst authenticates through Supabase Auth.
2. Security logs are uploaded through Log Analysis.
3. The backend identifies the supported format.
4. Records are parsed and normalized.
5. Detection rules and correlation logic evaluate available evidence.
6. Compatible machine learning inference provides supplementary evidence.
7. Eligible IP indicators are enriched through threat intelligence providers.
8. Results are persisted and displayed in Analysed Logs and Security Findings.
9. Analysts create and investigate incidents.
10. Documentation generates PDF snapshots from selected security data.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, JavaScript |
| Styling | Tailwind CSS |
| Navigation | React Router |
| HTTP Client | Axios |
| Icons | Lucide React |
| Backend | Python, Flask |
| API | REST APIs |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Database Security | PostgreSQL Row Level Security |
| Machine Learning | Scikit-learn, Pandas, NumPy |
| Model Serialization | Joblib |
| Threat Intelligence | VirusTotal API v3, AbuseIPDB API v2 |
| PDF Generation | ReportLab |
| PDF Processing | PyMuPDF / pypdf where used |
| Backend Testing | Pytest |
| Frontend Testing | Vitest |
| Build Tool | Vite |

---

## 📂 Supported Log Formats

The parser registry currently identifies the following content formats:

| Format | Detection Method |
|---|---|
| Windows Event JSONL | Recognized Windows Event JSON fields. |
| Zeek JSONL | JSON records containing `@stream` and supported `ts` or `uid` fields. |
| Linux Auditd | Native Auditd records beginning with `type=... msg=audit(...):`. |

### Windows Event JSONL Example

One JSON object per line in a `.log` file:

```json
{"EventID":4624,"Channel":"Security","Hostname":"dc01.corp.local","EventTime":"2027-01-01T10:00:00Z","TargetUserName":"analyst","SourceIp":"203.0.113.25","DestinationIp":"192.0.2.10"}
```

This is an illustrative parser example, not a real authentication record.

**Important:** CSV upload is not currently enabled. Renaming a CSV file to `.log` does not make it compatible.

Linux Auditd records may not contain destination IP information. The application must never copy a source IP into the destination IP field.

---

## 🗄️ Database and Storage

Cyber Black Sentinel uses Supabase for backend data management.

| Component | Purpose |
|---|---|
| Supabase PostgreSQL | Application data persistence. |
| Supabase Auth | Authentication and user sessions. |
| Supabase Storage | Private log and report storage. |
| Row Level Security | User-level data access control. |

Existing database functionality includes data associated with:

- User profiles.
- Analysis jobs.
- Parsed log records.
- Detection findings.
- Threat intelligence lookups.
- Incidents and incident evidence.
- Security reports and report sources.

Refer to the `backend/migrations/` directory for the project's database migration files.

Database migrations must be reviewed and applied according to the existing project state. Do not reset an existing production database.

---

## 📁 Project Structure

```text
Cyber-Black-Sentinel/
│
├── README.md
├── LICENSE
├── .gitignore
├── .gitattributes
├── .env.example
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
│
├── backend/
│   ├── app/
│   │   ├── integrations/
│   │   ├── middleware/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── migrations/
│   ├── tests/
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   └── run.py
│
├── ml/
│   ├── artifacts/
│   ├── datasets/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   └── requirements.txt
│
├── docs/
│
└── deployment/
```

The structure above is a high-level overview. Refer to the repository for the complete current file tree.

---

## ⚙️ Installation and Setup

### Prerequisites

| Requirement | Purpose |
|---|---|
| Git | Repository management. |
| Node.js | Frontend development. |
| npm | Frontend dependencies. |
| Python 3.11 | Backend environment. |
| Supabase Project | Database, authentication and storage. |
| VirusTotal API Key | Threat intelligence integration. |
| AbuseIPDB API Key | Threat intelligence integration. |

### 1. Clone the Repository

```bash
git clone https://github.com/KoyyadaRohith/Cyber-Black-Sentinel.git

cd Cyber-Black-Sentinel
```

Check out the production release branch:

```bash
git checkout release/production-freeze
```

### 2. Backend Setup

Open a terminal:

```powershell
cd backend

python -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install -r requirements-dev.txt
```

Configure the backend environment using:

`backend/.env.example`

Start the Flask application:

```powershell
python run.py
```

Default local health endpoint, where configured:

```text
http://127.0.0.1:5000/api/health
```

### 3. Frontend Setup

Open another terminal:

```powershell
cd frontend

npm install
```

Configure the frontend environment using:

`frontend/.env.example`

Start the frontend:

```powershell
npm run dev
```

Open the local URL shown in the terminal, commonly:

```text
http://127.0.0.1:5173
```

### 4. Production Build

From the frontend directory:

```bash
npm run build
```

The production output is generated in:

```text
frontend/dist/
```

---

## 🔐 Environment Configuration

Use the supplied environment templates.

### Frontend Configuration

Example:

```ini
VITE_API_BASE_URL=http://127.0.0.1:5000
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-public-key>
```

### Backend Configuration

Example:

```ini
FLASK_SECRET_KEY=<your-strong-random-secret>

SUPABASE_URL=<your-supabase-project-url>
SUPABASE_ANON_KEY=<your-supabase-public-key>

VIRUSTOTAL_API_KEY=<your-virustotal-api-key>
ABUSEIPDB_API_KEY=<your-abuseipdb-api-key>

CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173

MAX_UPLOAD_MB=25
```

If required by the actual backend implementation, configure `SUPABASE_SERVICE_ROLE_KEY` on the backend only.

**Security requirements:**
- Never commit `.env` files.
- Never expose service-role keys in frontend code.
- Never expose VirusTotal or AbuseIPDB API keys.
- Use Vercel or backend-host environment settings for production secrets.

Refer to `.env.example` files for the exact required variable names.

---

## 🧪 Testing

### Backend Testing

From the backend directory:

```bash
python -m pytest -q
```

### Frontend Testing

From the frontend directory:

```bash
npx vitest run
```

### Frontend Production Build

```bash
npm run build
```

### Recorded Release Verification

The following automated results were reported for the `release/production-freeze` working tree at commit `c72c618`:

| Test | Result |
|---|---|
| Backend pytest | 84 passed |
| Frontend Vitest | 34 passed |
| Frontend test files | 12 passed |
| Vite production build | Successful |

One sandbox-only permission issue was reported for an external Windows Downloads fixture during backend testing.

These results represent the reported development environment verification. They do not replace live production testing, authenticated Supabase verification or end-to-end deployment validation.

---

## 🔒 Security Practices

Cyber Black Sentinel follows several security principles:

- Supabase JWT validation for protected backend routes.
- PostgreSQL Row Level Security for user-owned records.
- Private Storage access policies.
- Backend-only API credentials.
- File size and input validation.
- Safe handling of uploaded security logs.
- Non-destructive incident evidence management.
- Separation of detection results and threat intelligence.
- No persistence of encryption keys or passphrases.
- No exposure of private credentials in frontend bundles.

---

## ☁️ Deployment

### Recommended Deployment Architecture

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render, Railway or Google Cloud Run |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| File Storage | Supabase Storage |

The frontend can be deployed as a Vite application using the `frontend/` directory.

The Flask backend should be deployed separately on a suitable Python hosting platform.

The reported backend dependency footprint is approximately 276.90–401.37 MB, which exceeds the standard 250 MB Vercel serverless bundle limit cited in the release preparation audit.

Large log uploads and long-running ML analysis should use an architecture that respects hosting request and execution limits.

**Deployment status:** A successful GitHub push and local production build do not establish that the application is deployed and operating in production. Verify production URLs and complete live smoke tests separately.

---

## ⚠️ Known Limitations

1. **PU Random Forest Bias:** The existing PU Bagging Random Forest v1.0.0 shows a strong NTLM-related training-distribution shortcut.
2. **Supplementary ML Role:** PU model scores are ranking evidence, not calibrated attack probabilities or standalone general-purpose classifications.
3. **Ground Truth:** Available training data does not establish all conventional false-positive and false-negative metrics using confirmed benign labels.
4. **Linux Auditd ML:** Linux Auditd parsing and feature engineering are implemented, but a dedicated, independently trained and evaluated Linux Auditd model is not yet established as complete.
5. **Threat Intelligence:** External provider lookups depend on API quotas, availability and data freshness.
6. **Upload Formats:** CSV upload is not currently enabled.
7. **PDF OCR:** Scanned, image-only PDF OCR is not guaranteed.
8. **Production Verification:** Authenticated live Supabase, storage, browser and production-host verification must be completed separately.
9. **Enterprise SOAR:** Automated containment and response capabilities are outside the current project scope.

---

## 🔮 Future Enhancements

- Dedicated Linux Auditd machine learning model.
- Independently labelled benign and malicious authentication datasets.
- Improved model generalization and calibration.
- Expanded authentication and event correlation detection.
- Additional security log parsers and detection rules.
- Durable background processing for large logsets.
- Enhanced SOC investigation workflows.
- Expanded report templates and document lifecycle auditing.
- Multi-analyst collaboration and role-based team workflows.
- Complete production deployment and end-to-end validation.

---

## 👨‍💻 Project Information

| Information | Details |
|---|---|
| Project Name | Cyber Black Sentinel |
| Project Type | Web-Based SOC Management Platform |
| Domain | Cybersecurity / Security Operations |
| Frontend | React + Vite |
| Backend | Python + Flask |
| Database | Supabase PostgreSQL |
| Machine Learning | Scikit-learn |
| Threat Intelligence | VirusTotal + AbuseIPDB |
| Repository | GitHub |

### GitHub Repository

[Cyber Black Sentinel — GitHub](https://github.com/KoyyadaRohith/Cyber-Black-Sentinel)

### Project Release

- Release branch: `release/production-freeze`
- Release commit: `c72c6185cf8dbeb9ac636ff4abc407bacd3a7610`

---

## 📜 License

This repository contains a `LICENSE` file. Refer to the existing file for the applicable license terms.

---

<p align="center">
  <strong>Cyber Black Sentinel</strong><br>
  Centralized Security Operations & Threat Management
  <br><br>
  <em>Analyze. Detect. Investigate. Document.</em>
</p>
