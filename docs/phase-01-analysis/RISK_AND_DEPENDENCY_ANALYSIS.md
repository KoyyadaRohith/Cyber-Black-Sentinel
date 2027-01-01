# Risk and Dependency Analysis  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Risk Register  

---

## 1. Technical & Project Risk Register

| Risk ID | Risk Area & Description | Impact | Likelihood | Mitigation Strategy | Dependencies | Resolve Before Impl? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-01** | **Dataset Quality & Labels:** Owner-provided dataset in Phase 3 may have class imbalance, missing fields, or inconsistent attack labels. | High | Medium | Perform thorough Phase 3 EDA, document limitations, use stratified splits, and pair ML with deterministic Sigma rules. | Owner-provided dataset (Phase 3) | Before Phase 3 ML training |
| **RSK-02** | **Supported Log Format Complexity:** Real-world logs vary across JSON, EVTX, CSV, and syslog; auto-detection could misclassify ambiguous files. | High | Medium | Validate auto-detection signatures strictly against confirmed Phase 3 formats and fail clearly on unsupported formats. | Phase 3 dataset formats | Before Phase 3 parser completion |
| **RSK-03** | **Model Generalization & False Positives:** ML model trained on lab datasets may produce false positives on unseen logs. | Medium | High | Clearly distinguish ML predictions from rule matches and external intel; display confidence and limitations in Analysis Summary. | Phase 3 ML evaluation | Phase 3 |
| **RSK-04** | **External API Rate Limits & Availability:** VirusTotal free tier (e.g., 4 req/min) and AbuseIPDB limits may throttle bulk IOC lookups. | High | High | Cache lookups in `threat_intel_lookups`, reuse saved results for `Get Overall Results`, isolate tool errors, and enforce timeouts. | VT & AbuseIPDB API keys | Phase 2 |
| **RSK-05** | **WHOIS Lookup Limitations:** Private/GDPR-redacted WHOIS records, rate limits, or port-43 blocks may return incomplete data. | Medium | High | Handle missing WHOIS fields gracefully and explicitly display unavailable fields rather than failing the whole lookup. | Network/WHOIS library | Phase 2 |
| **RSK-06** | **Supabase Schema Compatibility:** Existing Supabase project was not auditable in Phase 1; existing tables/buckets may differ from proposed schema. | High | Medium | Audit existing Supabase schema before running any Phase 2 migrations; write non-destructive additive migrations. | Owner Supabase access | **Yes (before Phase 2 DB work)** |
| **RSK-07** | **RLS & Ownership Implementation:** Misconfigured RLS policies could block legitimate queries or leak cross-user data. | High | Medium | Test RLS policies with multiple test accounts and verify backend JWT scoping in Phase 2/4. | Supabase Auth & DB | Phase 2 |
| **RSK-08** | **Large File Processing:** Large log uploads may exceed synchronous HTTP request timeouts or Flask memory limits. | Medium | Medium | Enforce `MAX_UPLOAD_MB`, stream/chunk parsing with Pandas, and use `analysis_jobs` status tracking. | Flask + Storage | Phase 2 |
| **RSK-09** | **PDF Extraction Reliability:** Scanned/image-only PDFs or complex multi-column layouts may yield garbled or empty text. | Medium | High | Detect empty/low-text pages, warn the analyst clearly (no OCR in V1.0), and require analyst review of extracted IOCs. | PyMuPDF / pypdf | Phase 2 |
| **RSK-10** | **PDF Report Generation Complexity:** Large Complete Analysed Logs PDFs could be slow or memory-intensive in ReportLab. | Medium | Medium | Paginate/cap or stream large log tables cleanly and document export limits if needed. | ReportLab | Phase 2 |
| **RSK-11** | **Miro Design Alignment:** Miro board was private at Phase 1 start; outdated diagrams may exist until reviewed. | Medium | Medium | Complete read-only Miro review once authenticated and reconcile any discrepancies before Phase 2 coding. | Owner Miro auth | **Yes (during Phase 1/before Phase 2)** |
| **RSK-12** | **Cross-Module Integration Complexity:** Passing IOCs, findings, and report registrations across 6 modules can introduce state bugs. | Medium | Medium | Define clean REST API contracts and shared frontend navigation state schemas in Phase 2. | Phase 2 API design | Phase 2 |

---

## 2. Critical Path Dependencies

1. **Miro Board Access** → Finalizes design-to-requirement reconciliation in Phase 1.
2. **Existing Supabase Schema Audit** → Required before executing any Phase 2 database migrations.
3. **Owner-Provided Dataset (Phase 3)** → Required before finalizing log parsers, feature engineering, and ML model training.
4. **VirusTotal & AbuseIPDB API Keys** → Required in Phase 2/4 for live Threat Detection integration testing.
