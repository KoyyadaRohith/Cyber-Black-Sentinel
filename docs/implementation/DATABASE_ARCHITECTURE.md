# Database Architecture  Cyber Black Sentinel (V1.0)

**Status:** **READY FOR MANUAL DATABASE SETUP**  
**Platform:** Existing Supabase PostgreSQL (`auth.users`, `public` schema, `private` schema, private Storage buckets)

---

## 1. Six-Module Database Alignment

| Module | Tables Used | Key Architectural Decisions |
| :--- | :--- | :--- |
| **1. Dashboard** | Aggregated reads across `analysis_jobs`, `detection_findings`, `threat_investigations`, `incidents`, `security_reports` | User-scoped RLS counts; no dedicated dashboard table required |
| **2. Log Analysis** | `analysis_jobs`, `log_events`, `detection_findings`, `sigma_rules`, `rule_matches` | `finding_source` (`ml_anomaly` vs `rule_based`) keeps ML prioritization separate from Sigma/rule detections |
| **3. Threat Detection** | `threat_investigations`, `threat_indicators`, `threat_intel_lookups` | Strictly `whois`, `virustotal`, `abuseipdb` (no Defang, RDAP, or Sandbox) |
| **4. Decode** | Local browser utilities; optional evidence reference via `incident_evidence` | No plaintext encryption keys, JWTs, or secrets stored in PostgreSQL |
| **5. Incident Management** | `incidents`, `incident_evidence` | Auto-generated `CBS-000001` via sequence; deleting an incident never deletes original logs/findings/reports |
| **6. Automation & Reports** | `security_reports`, `security_report_sources` | PDFs stored in private `security-reports` bucket; deleting a consolidated report never deletes source reports |
