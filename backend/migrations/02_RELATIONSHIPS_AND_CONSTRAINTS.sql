-- =============================================================================
-- Cyber Black Sentinel V1.0 - 02_RELATIONSHIPS_AND_CONSTRAINTS.sql
-- Type: ADDITIVE CONSTRAINTS (Idempotent via pg_constraint catalog checks)
-- Prerequisites: 01_CORE_SCHEMA.sql executed successfully.
-- Execution Order: Step 2 of 7.
-- =============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_log_events_job_owner') THEN
        ALTER TABLE public.log_events
            ADD CONSTRAINT fk_log_events_job_owner
            FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_findings_job_owner') THEN
        ALTER TABLE public.detection_findings
            ADD CONSTRAINT fk_findings_job_owner
            FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_findings_event_owner') THEN
        ALTER TABLE public.detection_findings
            ADD CONSTRAINT fk_findings_event_owner
            FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rule_matches_job_owner') THEN
        ALTER TABLE public.rule_matches
            ADD CONSTRAINT fk_rule_matches_job_owner
            FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rule_matches_event_owner') THEN
        ALTER TABLE public.rule_matches
            ADD CONSTRAINT fk_rule_matches_event_owner
            FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rule_matches_sigma_rule') THEN
        ALTER TABLE public.rule_matches
            ADD CONSTRAINT fk_rule_matches_sigma_rule
            FOREIGN KEY (sigma_rule_id) REFERENCES public.sigma_rules(id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rule_matches_finding_owner') THEN
        ALTER TABLE public.rule_matches
            ADD CONSTRAINT fk_rule_matches_finding_owner
            FOREIGN KEY (detection_finding_id, user_id) REFERENCES public.detection_findings(id, user_id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_threat_inv_job_owner') THEN
        ALTER TABLE public.threat_investigations
            ADD CONSTRAINT fk_threat_inv_job_owner
            FOREIGN KEY (source_analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_threat_ind_inv_owner') THEN
        ALTER TABLE public.threat_indicators
            ADD CONSTRAINT fk_threat_ind_inv_owner
            FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_lookups_inv_owner') THEN
        ALTER TABLE public.threat_intel_lookups
            ADD CONSTRAINT fk_lookups_inv_owner
            FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_lookups_ind_owner') THEN
        ALTER TABLE public.threat_intel_lookups
            ADD CONSTRAINT fk_lookups_ind_owner
            FOREIGN KEY (indicator_id, user_id) REFERENCES public.threat_indicators(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_inc_evidence_inc_owner') THEN
        ALTER TABLE public.incident_evidence
            ADD CONSTRAINT fk_inc_evidence_inc_owner
            FOREIGN KEY (incident_id, user_id) REFERENCES public.incidents(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rep_sources_rep_owner') THEN
        ALTER TABLE public.security_report_sources
            ADD CONSTRAINT fk_rep_sources_rep_owner
            FOREIGN KEY (report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rep_sources_src_rep_owner') THEN
        ALTER TABLE public.security_report_sources
            ADD CONSTRAINT fk_rep_sources_src_rep_owner
            FOREIGN KEY (source_report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE SET NULL;
    END IF;
END
$$;
