# Functional Requirements Specification  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Approved Baseline  
**Requirement Naming Convention:** `FR-<MODULE>-<NNN>`  
- `DASH`: Module 1  Dashboard  
- `LOG`: Module 2  Log Analysis  
- `THR`: Module 3  Threat Detection  
- `DEC`: Module 4  Decode  
- `INC`: Module 5  Incident Management  
- `REP`: Module 6  Automation & Reports  

---

## 1. Module 1  Dashboard (`FR-DASH`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-DASH-001** | The application shall display an overall security activity summary across the workspace. | High |
| **FR-DASH-002** | The application shall display log analysis statistics (e.g., total jobs, analysed events, normal/suspicious/malicious counts). | High |
| **FR-DASH-003** | The application shall display threat investigation statistics (e.g., total IOC lookups, flagged indicators). | High |
| **FR-DASH-004** | The application shall display suspicious and potentially malicious finding statistics. | High |
| **FR-DASH-005** | The application shall display incident statistics grouped by status (`Open`, `Investigating`, `Resolved`) and severity. | High |
| **FR-DASH-006** | The application shall display a feed of recent application activities across modules. | Medium |
| **FR-DASH-007** | The application shall provide quick-access links/actions to core operations (e.g., Upload Logs, Investigate IOC, Create Incident, View Reports). | Medium |
| **FR-DASH-008** | The Dashboard shall maintain a clean, uncluttered layout without excessive charts or non-essential widgets. | High |

---

## 2. Module 2  Log Analysis (`FR-LOG`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-LOG-001** | The application shall allow analysts to upload supported security log files directly. | High |
| **FR-LOG-002** | The application shall identify supported log formats automatically without requiring manual log-source selection. | High |
| **FR-LOG-003** | The application shall validate uploaded files and display clear validation and processing status messages. | High |
| **FR-LOG-004** | The application shall parse uploaded log records, clean and normalize supported fields, and extract ML features while preserving the original log file and record references. | High |
| **FR-LOG-005** | The application shall apply the pre-trained ML model during log analysis to classify records as normal, suspicious, or potentially malicious. | High |
| **FR-LOG-006** | The application shall apply relevant rule-based detections and supported Sigma rules (via PyYAML) during log analysis. | High |
| **FR-LOG-007** | The application shall clearly distinguish ML predictions, rule/Sigma matches, and verified external intelligence in all outputs. | High |
| **FR-LOG-008** | The application shall extract available Indicators of Compromise (IP addresses, domains, URLs, file hashes) from analysed logs. | High |
| **FR-LOG-009** | The results screen shall present exactly two primary top-level sections: **Analysis Summary** and **Analysed Logs**. | High |
| **FR-LOG-010** | The **Analysis Summary** section shall display file info, format info, total records processed/analysed, normal/suspicious/malicious counts, extracted IOCs, ML predictions & confidence (where supported), rule matches, detection reasons, observations, and analysis limitations. | High |
| **FR-LOG-011** | The **Analysed Logs** section shall display complete parsed log records including timestamp, Event ID (where available), source info, event details, ML prediction, severity, detection reason, and classification. | High |
| **FR-LOG-012** | The **Analysed Logs** section shall support searching and filtering across records. | High |
| **FR-LOG-013** | The application shall allow analysts to filter suspicious and potentially malicious records and select individual findings. | High |
| **FR-LOG-014** | The application shall generate three separate PDFs: **Analysis Summary PDF**, **Complete Analysed Logs PDF**, and **Filtered Findings PDF**, and register each in the central Report Library. | High |
| **FR-LOG-015** | The application shall allow analysts to send selected findings directly to **Threat Detection** or create an incident in **Incident Management** with preserved evidence links. | High |

---

## 3. Module 3  Threat Detection (`FR-THR`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-THR-001** | The application shall accept IP addresses, domains, URLs, and file hashes via manual entry, direct transfer from Log Analysis or Decode, or compatible findings PDF upload. | High |
| **FR-THR-002** | The application shall validate all submitted IOC types and route only supported indicators to the appropriate intelligence service(s). | High |
| **FR-THR-003** | When uploading a compatible Log Analysis findings PDF, the application shall extract and validate supported IOCs and allow analyst review before submission, without trusting arbitrary PDF content. | High |
| **FR-THR-004** | The Threat Detection module shall integrate **exclusively** three tools: **WHOIS**, **VirusTotal**, and **AbuseIPDB** (no Defang, separate RDAP, or Sandbox tools). | High |
| **FR-THR-005** | The application shall provide **WHOIS** investigation results (domain/IP registration details, registrar, creation/expiration/updated dates, name servers, organization info where available). | High |
| **FR-THR-006** | The application shall provide **VirusTotal** investigation results for IPs, domains, URLs, and hashes (malicious, suspicious, harmless, undetected counts, vendor analysis, reputation info). | High |
| **FR-THR-007** | The application shall provide **AbuseIPDB** investigation results for IP addresses (abuse confidence score, report count, last reported date, country/ISP, abuse categories). | High |
| **FR-THR-008** | The application shall display **Separate Tool Results** in three independent result cards (WHOIS, VirusTotal, AbuseIPDB), each showing tool results, lookup status, result source, lookup timestamp, and an individual PDF download. | High |
| **FR-THR-009** | A failure or unavailability in one threat-intelligence tool shall not prevent the remaining tools from returning their available results. | High |
| **FR-THR-010** | The application shall provide an option to generate one **All Separate Tool Results PDF** containing all three tool results as separate sections. | Medium |
| **FR-THR-011** | The application shall provide a separate **Get Overall Results** action that produces one consolidated investigation result (submitted IOCs, all three tool results, statuses, failed/unavailable info, evidence-based summary, analyst assessment, observations) and an **Overall Investigation PDF**. | High |
| **FR-THR-012** | **Get Overall Results** shall reuse existing saved lookup results rather than making unnecessary repeated external API requests. | High |
| **FR-THR-013** | All generated Threat Detection PDFs shall be automatically registered in the central Report Library. | High |

---

## 4. Module 4  Decode (`FR-DEC`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-DEC-001** | The Decode module shall provide **exclusively** four tools: **Decode & Encode**, **Hash Analyzer**, **JWT Inspector**, and **Encryption & Decryption**. | High |
| **FR-DEC-002** | **Decode & Encode** shall support local Base64, URL, Hexadecimal, HTML entities, and Unicode encoding and decoding. | High |
| **FR-DEC-003** | **Decode & Encode** shall allow copying results, downloading results, and extracting potential indicators (IPs, domains, URLs, hashes). | Medium |
| **FR-DEC-004** | **Hash Analyzer** shall compute local MD5, SHA-1, and SHA-256 hashes for text and uploaded files, and support hash comparison. | High |
| **FR-DEC-005** | **JWT Inspector** shall decode JWT headers and payloads locally, inspect claims, expiry (`exp`/`nbf`/`iat`), and declared algorithm (`alg`), and display a clear notice that decoding does not verify signature or authenticity. | High |
| **FR-DEC-006** | **Encryption & Decryption** shall implement local AES-256-GCM encryption and decryption with secure key generation, proper nonce/IV handling, and appropriate salt and key-derivation (e.g., PBKDF2) when passphrases are used. | High |
| **FR-DEC-007** | All Decode operations shall execute locally (preferring browser-side Web Crypto / JS) without calling external decoding APIs, without executing decoded content, and without storing plaintext credentials or secret keys. | High |
| **FR-DEC-008** | The application shall allow supported extracted indicators from Decode to be transferred directly to **Threat Detection** or referenced in **Incident Management**. | Medium |

---

## 5. Module 5  Incident Management (`FR-INC`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-INC-001** | The application shall support full CRUD operations for security incidents: Create, View, Update, and Delete (with confirmation). | High |
| **FR-INC-002** | Incidents shall be creatable from **Log Analysis**, **Threat Detection**, **Decode**, or **Manual creation**. | High |
| **FR-INC-003** | Each incident shall store an auto-generated ID, title, description, severity, status (`Open`, `Investigating`, `Resolved`), source module, creation timestamp, updated timestamp, and related evidence/source references. | High |
| **FR-INC-004** | The application shall support searching and filtering incidents by status, severity, source module, and keywords. | High |
| **FR-INC-005** | The application shall maintain references to original evidence (log files, findings, threat lookups) and ensure that deleting an incident does not delete the associated original records or source reports. | High |
| **FR-INC-006** | The application shall support generating an individual **Incident PDF** when required and registering it in the central Report Library. | Medium |

---

## 6. Module 6  Automation & Reports (`FR-REP`)

| ID | Requirement Statement | Priority |
| :--- | :--- | :--- |
| **FR-REP-001** | The **Reports Dashboard** shall display total reports, generated PDFs, uploaded PDFs, overall reports, and report category counts. | High |
| **FR-REP-002** | The **Generate Reports** section shall support generating: Complete Overall Security Report, Log Analysis Report, Threat Detection Report, Incident Management Report, and Custom Filtered Report. | High |
| **FR-REP-003** | Report generation shall support filtering by date range, module, severity, incident status, finding classification, and report category. | High |
| **FR-REP-004** | The **Report Library** shall automatically register every PDF successfully generated by any module and display search, category/module filters, preview, download, delete, source info, uploaded/generated classification, and timestamp. | High |
| **FR-REP-005** | The **Upload Existing PDFs and Generate Complete Summary** section shall allow multiple PDF files to be uploaded, extract readable text, and produce one consolidated summary following the 10-part standard structure. | High |
| **FR-REP-006** | Consolidated summary generation shall clearly handle unreadable or scanned PDFs, avoid inventing information, include source document references, detect duplicate findings where practical, and transparently note conflicting information. | High |
| **FR-REP-007** | The application shall also support generating consolidated summaries directly from stored application records without requiring PDFs to be downloaded and re-uploaded. | High |
| **FR-REP-008** | Generated consolidated summary reports shall be stored and registered in the central Report Library. | High |
