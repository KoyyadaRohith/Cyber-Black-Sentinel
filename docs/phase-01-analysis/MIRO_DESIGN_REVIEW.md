# Miro Software Design Review  Cyber Black Sentinel (V1.0)

**Board Name:** Cyber Black Sentinel – Software Design  
**Miro URL:** `https://miro.com/app/board/uXjVEJG42II=/`  
**Review Mode:** Read-Only (no edits, deletions, or modifications performed)  
**Review Status:** **AWAITING AUTHENTICATION / ACCESS IN BROWSER PANE**

---

## 1. Access & Inspection Status

- When accessed initially via the Antigravity browser subagent, Miro returned HTTP 403 and displayed: *"This is a private board from Koyyada. Sign up for free in order to access"*.
- The project owner indicated they will authenticate through the Antigravity browser pane to grant read-only access.
- A follow-up check has been dispatched to the browser subagent; this document will be updated immediately if board access succeeds during this session, or remains marked as requiring manual/post-auth review.

---

## 2. Expected Ten Diagrams Requiring Verification

Once read-only access is confirmed, the following ten diagrams must be compared against the finalized V1.0 six-module requirements:

| # | Diagram | Verification Focus Against V1.0 Specification |
| :--- | :--- | :--- |
| 1 | **System Architecture** | Confirm React/Vite + Flask + Supabase + ML/Sigma + ReportLab + WHOIS/VT/AbuseIPDB alignment |
| 2 | **DFD Level 0** | Confirm external entities (Analyst, WHOIS, VirusTotal, AbuseIPDB, Supabase) and single-system boundary |
| 3 | **DFD Level 1** | Confirm exactly six modules (Dashboard, Log Analysis, Threat Detection, Decode, Incident Mgmt, Automation & Reports) |
| 4 | **Use Case Diagram** | Confirm no extra top-level modules (no separate ML training, Defang, RDAP, or Sandbox) |
| 5 | **Activity Diagram** | Confirm automatic log format detection (no manual source-type step) and Threat Intel partial-failure handling |
| 6 | **Sequence Diagram** | Confirm Supabase JWT auth flow, `Get Overall Results` lookup reuse, and Report Library auto-registration |
| 7 | **Class Diagram** | Confirm alignment with proposed domain models (`AnalysisJob`, `LogEvent`, `ThreatLookup`, `Incident`, `SecurityReport`) |
| 8 | **Object Diagram** | Confirm runtime object relationships and non-destructive incident evidence references |
| 9 | **Component Diagram** | Confirm local browser-side Decode/Web Crypto vs. backend Flask services |
| 10 | **Deployment Diagram** | Confirm static frontend, Flask API server, and existing Supabase cloud services |
