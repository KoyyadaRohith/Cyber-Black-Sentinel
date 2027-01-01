# Database Entity-Relationship Diagram  Cyber Black Sentinel (V1.0)

```mermaid
erDiagram
    AUTH_USERS ||--|| profiles : "1:1"
    AUTH_USERS ||--o{ analysis_jobs : "owns"
    AUTH_USERS ||--o{ threat_investigations : "owns"
    AUTH_USERS ||--o{ incidents : "owns"
    AUTH_USERS ||--o{ security_reports : "owns"

    analysis_jobs ||--o{ log_events : "contains"
    analysis_jobs ||--o{ detection_findings : "produces"
    analysis_jobs ||--o{ rule_matches : "records"
    analysis_jobs |o--o{ threat_investigations : "optional source"

    log_events |o--o{ detection_findings : "flagged in"
    log_events ||--o{ rule_matches : "matched by"
    sigma_rules ||--o{ rule_matches : "defines"
    detection_findings |o--o{ rule_matches : "links"

    threat_investigations ||--o{ threat_indicators : "contains"
    threat_investigations ||--o{ threat_intel_lookups : "tracks"
    threat_indicators ||--o{ threat_intel_lookups : "enriched via WHOIS/VT/AbuseIPDB"

    incidents ||--o{ incident_evidence : "links (non-destructive)"
    security_reports ||--o{ security_report_sources : "tracks sources (non-destructive)"
```
