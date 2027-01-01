# Module Specifications  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Approved Baseline  
**Scope:** Detailed specification of the exactly six approved top-level modules.

---

## Module 1: Dashboard

### Purpose
Provide a centralized, at-a-glance overview of security operations across Cyber Black Sentinel without visual clutter.

### Key Components & Data Displayed
- **Overall Security Activity Summary:** High-level KPI cards (total analysed logs, suspicious/malicious findings, active IOC investigations, open incidents).
- **Log Analysis Statistics:** Breakdown of normal vs. suspicious vs. potentially malicious events across recent jobs.
- **Threat Investigation Statistics:** Total IOCs investigated and flagged indicators by tool.
- **Incident Statistics:** Counts by status (`Open`, `Investigating`, `Resolved`) and severity.
- **Recent Application Activities:** Chronological feed of recent uploads, investigations, incident updates, and generated reports.
- **Quick Access Actions:** Direct buttons to Upload Logs, Investigate IOC, Open Decode Utilities, Create Incident, and Open Reports.

### Design Constraints
- Light enterprise layout; no excessive charts, animated gauges, or dense SIEM widgets.

---

## Module 2: Log Analysis

### Purpose
Enable analysts to upload security log files directly, automatically identify supported formats, classify events using pre-trained ML and rule/Sigma detections, extract IOCs, and export structured PDFs.

### Approved End-to-End Pipeline
1. **Direct Upload:** Analyst uploads log file (no manual log-source dropdown).
2. **Format Identification:** Backend inspects file signature/structure to identify supported format.
3. **Parsing & Normalization:** Parse records into normalized schema while preserving raw log file and record IDs.
4. **Feature Extraction:** Extract numeric/categorical/text features required by the trained ML pipeline.
5. **ML Inference:** Pre-trained Scikit-learn model classifies events and outputs confidence scores (where supported).
6. **Rule & Sigma Evaluation:** Apply built-in rules and supported PyYAML Sigma rules.
7. **IOC Extraction:** Extract IPv4/IPv6 addresses, domains, URLs, and MD5/SHA-1/SHA-256 hashes.
8. **Results Presentation:** Display two top-level sections:
   - **Section A  Analysis Summary:** File & format metadata, event counts (total, normal, suspicious, potentially malicious), extracted IOCs, ML predictions & confidence, rule matches, detection reasons, observations, and limitations. Includes **Analysis Summary PDF** download.
   - **Section B  Analysed Logs:** Searchable, filterable table of all parsed records (timestamp, Event ID if available, source info, event details, ML prediction, severity, detection reason, classification). Includes **Complete Analysed Logs PDF** download.
9. **Filtered Findings & Cross-Module Actions:** Filter suspicious/malicious records, select findings, download **Filtered Findings PDF**, send selected IOCs directly to **Threat Detection**, or create an incident in **Incident Management**.

### Restrictions
- No manual log-source selection.
- No runtime ML training; training happens offline in Phase 3.
- Clearly distinguish ML predictions from rule/Sigma matches and external threat intel.

---

## Module 3: Threat Detection

### Purpose
Investigate IP addresses, domains, URLs, and file hashes using **exactly three** threat-intelligence integrations.

### Approved Tools (Strict Exclusion of Others)
1. **WHOIS:** Domain/IP registration details, registrar, creation/expiration/updated dates, name servers, organization info (where available).
2. **VirusTotal:** Reputation for IPs, domains, URLs, and file hashes (malicious, suspicious, harmless, undetected counts, vendor analysis, reputation metadata).
3. **AbuseIPDB:** IP abuse reputation (abuse confidence score, total reports, last reported date, country/ISP, abuse categories).

*Excluded:* Defang, separate RDAP tool, Sandbox analysis, and any other threat-intel feeds.

### Input Sources
- Manual IOC entry.
- Direct transfer from **Log Analysis** or **Decode**.
- Upload of compatible **Log Analysis Findings PDF** (extracts IOCs, validates format, presents for analyst review before submission).

### Result Modes
1. **Separate Tool Results:**
   - Three independent cards: **WHOIS**, **VirusTotal**, **AbuseIPDB**.
   - Each card shows tool results, lookup status, result source, lookup timestamp, and an **Individual Tool PDF** download.
   - Option to download **All Separate Tool Results PDF** (three sections in one PDF).
   - Partial failure resilience: one tool failing does not block the other two.
2. **Overall Investigation Results (`Get Overall Results`):**
   - Consolidated view combining submitted IOCs, all three tool results, tool statuses, failed/unavailable notices, evidence-based overall summary, analyst assessment, and key observations.
   - Reuses saved lookup records in PostgreSQL without unnecessary repeat API calls.
   - Includes **Overall Investigation PDF** download.

---

## Module 4: Decode

### Purpose
Provide local, safe encoding/decoding, hashing, JWT inspection, and authenticated encryption utilities.

### Approved Four Tools
1. **Decode & Encode:** Base64, URL, Hexadecimal, HTML entities, Unicode; copy/download results; extract potential IOCs for transfer to Threat Detection.
2. **Hash Analyzer:** Local MD5, SHA-1, and SHA-256 generation for text and files, plus hash comparison.
3. **JWT Inspector:** Local decoding of Header and Payload, claims inspection, expiry (`exp`/`iat`/`nbf`) check, declared `alg` display, and explicit warning that **decoding does not verify signature or authenticity**.
4. **Encryption & Decryption:** Local **AES-256-GCM** encryption/decryption with secure random key generation, proper 96-bit nonce/IV handling, and salted key derivation (PBKDF2) for passphrase mode.

### Restrictions
- Prefer local browser-side execution (Web Crypto API / JS).
- No external decoding APIs; never execute decoded payloads; never persist plaintext keys or passphrases.

---

## Module 5: Incident Management

### Purpose
Simple, evidence-linked CRUD workspace for tracking security incidents.

### Core Capabilities
- **Operations:** Create, View, Update, Delete (with confirmation modal).
- **Sources:** Log Analysis, Threat Detection, Decode, or Manual Creation.
- **Fields:** Auto-generated Incident ID, title, description, severity, status (`Open`, `Investigating`, `Resolved`), source module, created timestamp, updated timestamp, and linked evidence/source references.
- **Search & Filter:** Filter by status, severity, source module, and text query.
- **PDF Export:** Generate individual Incident PDF (registered in Report Library).
- **Non-Destructive Deletion:** Deleting an incident removes the incident record only; original logs, analysis jobs, lookups, and reports remain intact.

---

## Module 6: Automation & Reports

### Purpose
Centralized reporting hub, PDF repository, and multi-source summary generator.

### Four Core Sections
1. **Section A  Reports Dashboard:** Counts of total reports, generated PDFs, uploaded PDFs, overall reports, and category breakdowns.
2. **Section B  Generate Reports:** Generate Complete Overall Security Report, Log Analysis Report, Threat Detection Report, Incident Management Report, or Custom Filtered Report (filters: date range, module, severity, incident status, finding classification, category).
3. **Section C  Report Library:** Central repository automatically registering all PDFs generated across all modules (Log Analysis, Threat Detection, Incident Management, Decode exports, Reports Centre) plus uploaded PDFs. Supports search, category/module filters, preview, download, delete, source info, and classification.
4. **Section D  Upload Existing PDFs & Generate Complete Summary:**
   - Multi-PDF upload with text extraction (`PyMuPDF`/`pypdf`).
   - Clear error/warning handling for scanned or unreadable PDFs.
   - Generates a 10-section consolidated summary: (1) Executive Summary, (2) Log Analysis Summary, (3) Threat Detection Summary, (4) Relevant Decode Results, (5) Incident Summary, (6) Important Security Findings, (7) Overall Observations, (8) Recommendations, (9) Conclusion, (10) Source Documents.
   - Also supports generating consolidated summaries directly from stored database records without re-uploading PDFs.
   - Flags duplicate findings and conflicting information transparently without inventing data.
