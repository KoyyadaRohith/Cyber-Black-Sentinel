-- =============================================================================
-- Cyber Black Sentinel V1.0 - 01_CORE_SCHEMA.sql
-- Type: ADDITIVE SCHEMA CREATION (Non-Destructive)
-- Prerequisites: 00_DATABASE_PREFLIGHT.sql reviewed; target public tables reset/clean.
-- Execution Order: Step 1 of 7 (after Preflight).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS private;

-- 1. profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL DEFAULT 'SOC Analyst',
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. analysis_jobs (Module 2: Log Analysis)
CREATE TABLE IF NOT EXISTS public.analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    original_filename TEXT NOT NULL,
    storage_bucket TEXT NOT NULL DEFAULT 'security-logs',
    storage_path TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size >= 0),
    content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    detected_format TEXT NOT NULL,
    processing_status TEXT NOT NULL CHECK (processing_status IN ('uploaded', 'pending', 'processing', 'completed', 'partially_completed', 'failed')),
    total_events INTEGER NOT NULL DEFAULT 0 CHECK (total_events >= 0),
    normal_count INTEGER NOT NULL DEFAULT 0 CHECK (normal_count >= 0),
    anomaly_count INTEGER NOT NULL DEFAULT 0 CHECK (anomaly_count >= 0),
    rule_finding_count INTEGER NOT NULL DEFAULT 0 CHECK (rule_finding_count >= 0),
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE (id, user_id)
);

-- 3. log_events (Module 2: Normalized Log Records)
CREATE TABLE IF NOT EXISTS public.log_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    record_index INTEGER NOT NULL CHECK (record_index >= 1),
    event_timestamp TIMESTAMPTZ,
    event_source TEXT,
    event_type TEXT,
    event_id TEXT,
    hostname TEXT,
    username TEXT,
    source_ip TEXT,
    destination_ip TEXT,
    source_port INTEGER CHECK (source_port IS NULL OR (source_port >= 0 AND source_port <= 65535)),
    destination_port INTEGER CHECK (destination_port IS NULL OR (destination_port >= 0 AND destination_port <= 65535)),
    protocol TEXT,
    model_family TEXT,
    ml_prediction TEXT NOT NULL DEFAULT 'Model Unavailable',
    anomaly_score DOUBLE PRECISION,
    normalised_event JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_event JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_job_id, record_index),
    UNIQUE (id, user_id)
);

-- 4. detection_findings (Module 2: Separate ML Anomaly vs Rule-Based Findings via finding_source)
CREATE TABLE IF NOT EXISTS public.detection_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    log_event_id UUID,
    finding_source TEXT NOT NULL CHECK (finding_source IN ('ml_anomaly', 'rule_based')),
    severity TEXT NOT NULL CHECK (severity IN ('informational', 'low', 'medium', 'high', 'critical')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 5. sigma_rules (Module 2: System-Managed Sigma Subset)
CREATE TABLE IF NOT EXISTS public.sigma_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_identifier TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    severity TEXT NOT NULL CHECK (severity IN ('informational', 'low', 'medium', 'high', 'critical')),
    log_source JSONB NOT NULL DEFAULT '{}'::jsonb,
    rule_definition TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    rule_version TEXT NOT NULL DEFAULT '1.0.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. rule_matches (Module 2: Deterministic Rule Match Evidence)
CREATE TABLE IF NOT EXISTS public.rule_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    log_event_id UUID NOT NULL,
    sigma_rule_id UUID NOT NULL,
    detection_finding_id UUID,
    match_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_job_id, log_event_id, sigma_rule_id)
);

-- 7. threat_investigations (Module 3: Threat Detection Investigations)
CREATE TABLE IF NOT EXISTS public.threat_investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Threat Investigation',
    source_module TEXT NOT NULL CHECK (source_module IN ('log_analysis', 'decode', 'manual', 'pdf_import')),
    source_analysis_job_id UUID,
    investigation_status TEXT NOT NULL CHECK (investigation_status IN ('pending', 'completed', 'partial', 'failed')) DEFAULT 'pending',
    overall_summary JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE (id, user_id)
);

-- 8. threat_indicators (Module 3: Validated IOCs per Investigation)
CREATE TABLE IF NOT EXISTS public.threat_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL,
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('ip', 'domain', 'url', 'hash')),
    indicator_value TEXT NOT NULL,
    normalized_value TEXT NOT NULL,
    validation_status TEXT NOT NULL DEFAULT 'valid',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (investigation_id, indicator_type, normalized_value),
    UNIQUE (id, user_id)
);

-- 9. threat_intel_lookups (Module 3: Strictly WHOIS, VirusTotal, AbuseIPDB)
CREATE TABLE IF NOT EXISTS public.threat_intel_lookups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL,
    indicator_id UUID NOT NULL,
    tool_name TEXT NOT NULL CHECK (tool_name IN ('whois', 'virustotal', 'abuseipdb')),
    lookup_status TEXT NOT NULL CHECK (lookup_status IN ('pending', 'completed', 'partial', 'failed', 'not_queried')),
    result_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_timestamp TIMESTAMPTZ,
    lookup_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. incidents (Module 5: Simple Incident Management CRUD)
CREATE TABLE IF NOT EXISTS public.incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    status TEXT NOT NULL CHECK (status IN ('open', 'investigating', 'resolved')) DEFAULT 'open',
    source_module TEXT NOT NULL CHECK (source_module IN ('log_analysis', 'threat_detection', 'decode', 'manual')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 11. incident_evidence (Module 5: Non-Destructive Evidence Links)
CREATE TABLE IF NOT EXISTS public.incident_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL,
    evidence_type TEXT NOT NULL,
    source_module TEXT NOT NULL,
    source_record_id TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    evidence_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    storage_bucket TEXT,
    storage_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. security_reports (Module 6: Central Reports Library Metadata)
CREATE TABLE IF NOT EXISTS public.security_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_name TEXT NOT NULL,
    report_category TEXT NOT NULL CHECK (report_category IN ('overall', 'log_analysis', 'threat_detection', 'incident_management', 'decode', 'custom', 'consolidated_summary')),
    source_module TEXT NOT NULL,
    generation_type TEXT NOT NULL CHECK (generation_type IN ('generated', 'uploaded')),
    storage_bucket TEXT NOT NULL DEFAULT 'security-reports',
    storage_path TEXT NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    report_status TEXT NOT NULL DEFAULT 'available',
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 13. security_report_sources (Module 6: Non-Destructive Source Links)
CREATE TABLE IF NOT EXISTS public.security_report_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_id UUID NOT NULL,
    source_report_id UUID,
    source_module TEXT NOT NULL,
    source_record_id TEXT,
    source_document_name TEXT NOT NULL,
    source_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
