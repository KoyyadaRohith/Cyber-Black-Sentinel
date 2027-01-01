# Security Requirements  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Security Baseline  
**Purpose:** Define application security controls, threat mitigations, and operational safeguards across all six modules.

---

## 1. Authentication & Authorization

- **Supabase Auth:** All users authenticate via Supabase Auth; unauthenticated requests to protected frontend routes redirect to `/login`.
- **Backend JWT Verification:** Flask validates the Bearer JWT on every protected API endpoint before processing any request.
- **Row Level Security (RLS):** Every user-owned table in Supabase PostgreSQL (`analysis_jobs`, `log_events`, `detection_findings`, `threat_intel_lookups`, `incidents`, `incident_evidence`, `security_reports`) must enforce RLS scoped to `auth.uid() = user_id`.
- **Private Storage Buckets:** `raw-logs` and `security-reports` buckets must be private, accessed via authenticated backend service or short-lived signed URLs.

---

## 2. Secret & API Key Management

- **No Client-Side Secrets:** VirusTotal API keys, AbuseIPDB API keys, Flask secret keys, and Supabase `service_role` keys must reside strictly in server-side environment variables.
- **No Secret Leakage:** `.env` files must be excluded via `.gitignore`; logs and error responses must never print API keys, JWTs, or database credentials.

---

## 3. Input Validation & Safe File Handling

- **Log Uploads:** Validate file extension, MIME type, and maximum size; sanitize filenames; store raw files without executing them.
- **PDF Uploads (Threat Detection & Reports):** Treat uploaded PDFs as untrusted data. Limit file size, extract text safely, and strictly validate extracted IOCs (IP, domain, URL, hash) with analyst confirmation before external API submission.
- **IOC Validation:** Reject malformed or local/loopback/private-only edge cases where inappropriate, or handle them explicitly before sending to VirusTotal/AbuseIPDB.

---

## 4. Safe Decoding & Cryptography (Module 4: Decode)

- **No External Decoding APIs:** All Base64, URL, Hex, HTML, Unicode, hashing, JWT decoding, and AES-256-GCM operations execute locally in the browser.
- **No Payload Execution / XSS Prevention:** Decoded strings must be rendered strictly as escaped textnever injected into `innerHTML`, `eval`, or `dangerouslySetInnerHTML`.
- **JWT Inspector Disclaimer:** Explicitly warn analysts that decoding a JWT inspects header/payload claims only and **does not** verify the cryptographic signature.
- **AES-256-GCM Standards:** Use Web Crypto API (`SubtleCrypto`) with a 256-bit key, unique 96-bit random IV/nonce per encryption, and PBKDF2 with a random salt when deriving keys from passphrases. Never persist keys or passphrases.

---

## 5. Evidence Integrity & Auditability

- Preserve original log files and record indices.
- Non-destructive incident deletion (`DELETE /incidents/:id` never deletes source logs, findings, lookups, or reports).
- Clearly label ML predictions vs. Sigma/rule matches vs. external threat-intel results to prevent analytical confusion.
