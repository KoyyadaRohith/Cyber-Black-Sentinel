-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 002: Foreign Keys & Performance Indexes
-- STATUS: PENDING OWNER APPROVAL
-- Uses composite (id, user_id) foreign keys to prevent cross-user record linking.
-- =============================================================================

-- Composite ownership Foreign Keys
ALTER TABLE public.log_events
    ADD CONSTRAINT fk_log_events_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.detection_findings
    ADD CONSTRAINT fk_findings_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.detection_findings
    ADD CONSTRAINT fk_findings_event_owner
    FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_event_owner
    FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_sigma_rule
    FOREIGN KEY (sigma_rule_id) REFERENCES public.sigma_rules(id) ON DELETE RESTRICT;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_finding_owner
    FOREIGN KEY (detection_finding_id, user_id) REFERENCES public.detection_findings(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.threat_investigations
    ADD CONSTRAINT fk_threat_inv_job_owner
    FOREIGN KEY (source_analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.threat_indicators
    ADD CONSTRAINT fk_threat_ind_inv_owner
    FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.threat_intel_lookups
    ADD CONSTRAINT fk_lookups_inv_owner
    FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.threat_intel_lookups
    ADD CONSTRAINT fk_lookups_ind_owner
    FOREIGN KEY (indicator_id, user_id) REFERENCES public.threat_indicators(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.incident_evidence
    ADD CONSTRAINT fk_inc_evidence_inc_owner
    FOREIGN KEY (incident_id, user_id) REFERENCES public.incidents(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.security_report_sources
    ADD CONSTRAINT fk_rep_sources_rep_owner
    FOREIGN KEY (report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.security_report_sources
    ADD CONSTRAINT fk_rep_sources_src_rep_owner
    FOREIGN KEY (source_report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE SET NULL;

-- Query & RLS Performance Indexes
CREATE INDEX IF NOT EXISTS idx_analysis_jobs_user_created ON public.analysis_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_events_user_job_idx ON public.log_events(user_id, analysis_job_id, record_index);
CREATE INDEX IF NOT EXISTS idx_log_events_timestamp ON public.log_events(event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_log_events_event_id ON public.log_events(event_id) WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_log_events_src_dst_ip ON public.log_events(source_ip, destination_ip);
CREATE INDEX IF NOT EXISTS idx_findings_user_job_sev ON public.detection_findings(user_id, analysis_job_id, finding_source, severity);
CREATE INDEX IF NOT EXISTS idx_rule_matches_job ON public.rule_matches(user_id, analysis_job_id);
CREATE INDEX IF NOT EXISTS idx_threat_inv_user_created ON public.threat_investigations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threat_ind_type_norm ON public.threat_indicators(user_id, indicator_type, normalized_value);
CREATE INDEX IF NOT EXISTS idx_threat_lookups_inv_tool ON public.threat_intel_lookups(user_id, investigation_id, tool_name, lookup_status);
CREATE INDEX IF NOT EXISTS idx_incidents_user_status_sev ON public.incidents(user_id, status, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inc_evidence_inc ON public.incident_evidence(user_id, incident_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_cat_created ON public.security_reports(user_id, report_category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rep_sources_rep ON public.security_report_sources(user_id, report_id, source_order);
