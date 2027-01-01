# Database Relationships  Cyber Black Sentinel (V1.0)

## Composite Ownership Foreign Keys (`02_RELATIONSHIPS_AND_CONSTRAINTS.sql`)

All child tables reference `(parent_id, user_id)` rather than `id` alone, preventing cross-user record linking at the PostgreSQL constraint layer:

- `log_events.(analysis_job_id, user_id)` → `analysis_jobs.(id, user_id)` (`ON DELETE CASCADE`)
- `detection_findings.(analysis_job_id, user_id)` → `analysis_jobs.(id, user_id)` (`ON DELETE CASCADE`)
- `detection_findings.(log_event_id, user_id)` → `log_events.(id, user_id)` (`ON DELETE SET NULL`)
- `rule_matches.(analysis_job_id, user_id)` → `analysis_jobs.(id, user_id)` (`ON DELETE CASCADE`)
- `rule_matches.(log_event_id, user_id)` → `log_events.(id, user_id)` (`ON DELETE CASCADE`)
- `rule_matches.sigma_rule_id` → `sigma_rules.id` (`ON DELETE RESTRICT`)
- `rule_matches.(detection_finding_id, user_id)` → `detection_findings.(id, user_id)` (`ON DELETE SET NULL`)
- `threat_investigations.(source_analysis_job_id, user_id)` → `analysis_jobs.(id, user_id)` (`ON DELETE SET NULL`)
- `threat_indicators.(investigation_id, user_id)` → `threat_investigations.(id, user_id)` (`ON DELETE CASCADE`)
- `threat_intel_lookups.(investigation_id, user_id)` → `threat_investigations.(id, user_id)` (`ON DELETE CASCADE`)
- `threat_intel_lookups.(indicator_id, user_id)` → `threat_indicators.(id, user_id)` (`ON DELETE CASCADE`)
- `incident_evidence.(incident_id, user_id)` → `incidents.(id, user_id)` (`ON DELETE CASCADE`  deletes only the evidence link row, never original logs/findings/reports)
- `security_report_sources.(report_id, user_id)` → `security_reports.(id, user_id)` (`ON DELETE CASCADE`)
- `security_report_sources.(source_report_id, user_id)` → `security_reports.(id, user_id)` (`ON DELETE SET NULL`  preserves source PDFs)
