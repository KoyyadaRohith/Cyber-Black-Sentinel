# Workflow Documentation  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Approved Baseline  
**Purpose:** Document end-to-end operational workflows within and across the six modules.

---

## 1. Cross-Module End-to-End SOC Workflow

```mermaid
flowchart TD
    A["1. Upload Raw Security Log\n(Module 2: Log Analysis)"] --> B["Auto-Detect Format, Parse,\nNormalize & Extract Features"]
    B --> C["Run Pre-trained ML Model\n& Rule/Sigma Detections"]
    C --> D["Extract IOCs & Render\nAnalysis Summary + Analysed Logs"]
    D -->|Download PDFs| R["Auto-Register in\nCentral Report Library\n(Module 6)"]
    D -->|Direct Transfer or Findings PDF| E["2. Investigate IOCs\n(Module 3: Threat Detection)"]
    Dec["Local Decode / Hash / JWT / AES\n(Module 4: Decode)"] -->|Extracted IOCs| E
    E --> F["Independent Tool Cards:\nWHOIS | VirusTotal | AbuseIPDB"]
    F --> G["Get Overall Results\n(Reuses Saved Lookups)"]
    F -->|Download PDFs| R
    G -->|Download Overall PDF| R
    D -->|Create Incident| H["3. Track & Manage Incident\n(Module 5: Incident Management)"]
    G -->|Create Incident| H
    Dec -->|Create Incident| H
    H -->|Incident PDF| R
    R --> I["4. Generate Consolidated Summary\n(From Uploaded PDFs or DB Records)"]
    I --> R
    D --> Dash["Module 1: Dashboard\n(Aggregated Stats & Recent Activity)"]
    G --> Dash
    H --> Dash
    R --> Dash
```

---

## 2. Module 2  Log Analysis Workflow

1. **Upload:** Analyst drags/selects a log file (no manual source-type dropdown).
2. **Validation & Storage:** Backend validates file extension, size, and readability; stores raw original file in Supabase Storage; creates an `analysis_jobs` record (`pending` → `processing`).
3. **Format Detection:** Format detector inspects file structure/headers to identify the supported log format. Unsupported formats fail gracefully with a clear message.
4. **Parsing & Normalization:** Parser extracts records into normalized fields (`timestamp`, `event_id`, `source`, `details`, raw line reference) and persists `log_events`.
5. **Dual Detection:**
   - **ML Pipeline:** Extracts features and runs the pre-trained Scikit-learn model (`Normal`, `Suspicious`, `Potentially Malicious` + confidence).
   - **Rule/Sigma Engine:** Evaluates built-in rules and supported Sigma YAML rules, recording `rule_matches`.
6. **IOC Extraction:** Regex/field extractors collect IPs, domains, URLs, and hashes.
7. **Results Display:**
   - **Analysis Summary** (top section A) + **Analysis Summary PDF**.
   - **Analysed Logs** (top section B, searchable/filterable) + **Complete Analysed Logs PDF**.
8. **Triage Actions:** Filter suspicious/malicious records → select findings → export **Filtered Findings PDF**, send IOCs to **Threat Detection**, or create an **Incident**.

---

## 3. Module 3  Threat Detection Workflow

1. **IOC Input:** Analyst provides IPs, domains, URLs, or hashes via manual input, transfer from Log Analysis/Decode, or uploading a Log Analysis Findings PDF.
2. **PDF IOC Import (if used):** Backend extracts text, regex-matches candidate IOCs, validates syntax, and returns them to the UI for **analyst review/confirmation** before any external lookup runs.
3. **Tool Routing & Independent Execution:**
   - **WHOIS:** Queries domain/IP registration metadata.
   - **VirusTotal:** Queries IP, domain, URL, or file hash reputation.
   - **AbuseIPDB:** Queries IP abuse confidence and reports (IPs only; non-IP indicators marked N/A).
4. **Separate Tool Results Display:** Three independent cards render with status, source, timestamp, and individual PDF download, plus an **All Separate Tool Results PDF** option. Failures in one tool are isolated.
5. **Consolidated Investigation (`Get Overall Results`):** Backend retrieves the saved `threat_intel_lookups` records (avoiding duplicate API calls), synthesizes an evidence-based summary, highlights unavailable/failed tools, and supports **Overall Investigation PDF** export.
6. **Report Registration:** Every exported PDF is automatically registered in Module 6's Report Library.

---

## 4. Module 4  Decode Workflow

1. **Decode & Encode:** Analyst inputs text → selects Base64, URL, Hex, HTML, or Unicode (encode/decode) → processes locally → copies, downloads, or extracts IOCs to send to Threat Detection.
2. **Hash Analyzer:** Analyst inputs text or selects a local file → browser computes MD5, SHA-1, SHA-256 → optionally compares against a target hash.
3. **JWT Inspector:** Analyst pastes JWT → local decoder splits header/payload, displays claims, `alg`, and `exp`/`iat` status, and displays a permanent notice that signature verification is not performed.
4. **Encryption & Decryption:** Analyst selects AES-256-GCM → generates a random 256-bit key or enters a passphrase (derived via PBKDF2 + random salt) + random 96-bit nonce/IV → encrypts or decrypts locally in browser memory without storing keys.

---

## 5. Module 5  Incident Management Workflow

1. **Create:** Analyst creates an incident manually or from a finding in Log Analysis, Threat Detection, or Decode (pre-populating title, description, severity, source module, and `incident_evidence` references).
2. **Track & Update:** Analyst searches/filters incidents (`Open`, `Investigating`, `Resolved`), views linked evidence, and updates status/notes/severity.
3. **Export:** Analyst can export an individual Incident PDF (registered in Report Library).
4. **Delete:** Analyst confirms deletion; only the incident record (and its link rows) are deletedoriginal logs, analysis jobs, lookups, and reports remain untouched.

---

## 6. Module 6  Automation & Reports Workflow

1. **Reports Dashboard:** Displays counts of generated vs. uploaded PDFs, overall reports, and categories.
2. **Generate Reports:** Analyst selects report type (Overall Security, Log Analysis, Threat Detection, Incident Management, or Custom Filtered) and applies filters → ReportLab generates PDF → stored in Supabase Storage → registered in `security_reports`.
3. **Report Library:** Lists all generated and uploaded PDFs with search, filters, preview, download, and delete.
4. **Consolidated Summary Generation:**
   - **Path A (Multi-PDF Upload):** Analyst uploads multiple PDFs → backend extracts readable text, flags scanned/unreadable PDFs, deduplicates/cross-references findings, notes conflicts, and generates the 10-section consolidated summary PDF.
   - **Path B (Database Records):** Backend compiles the same 10-section consolidated summary directly from stored PostgreSQL records without PDF re-upload.
