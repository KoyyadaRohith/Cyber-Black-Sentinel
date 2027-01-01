# Implementation Roadmap  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  High-Level Roadmap  
**Governance Rule:** Phase 2 must not begin until Phase 1 deliverables are reviewed and explicitly approved by the project owner.

---

## Phase 1: Project Analysis, Requirements & Documentation (Current Phase)
- Workspace audit, requirements engineering (FR/NFR), six-module specifications.
- Architecture, workflows, database proposal, security requirements, and risk register.
- Read-only Miro design board review (pending/in-progress authentication).
- Supabase audit status documentation (pending access).
- Dataset requirements & pending inventory template.
- Root `README.md` and Phase 1 Completion Report.

## Phase 2: Core Application Foundation & Module Scaffolding (Awaiting Owner Approval)
- Reconcile existing Supabase project schema (after live audit) and apply approved migrations + RLS.
- Initialize React + Vite + Tailwind CSS frontend shell with light enterprise theme and 6-module routing.
- Initialize Python + Flask REST API backend with Supabase JWT auth middleware.
- Implement Module 1 (Dashboard), Module 4 (Decode  local browser utilities), Module 5 (Incident Management CRUD), and Module 6 (Automation & Reports / ReportLab + Report Library).
- Implement Module 3 (Threat Detection: WHOIS, VirusTotal, AbuseIPDB, PDF IOC import, Separate & Overall results).

## Phase 3: Dataset Integration, Parsers & Machine Learning Pipeline
- Owner manually places dataset into workspace; complete `DATASET_INVENTORY.md`.
- Exploratory Data Analysis (EDA), data quality checks, and feature engineering.
- Implement Module 2 (Log Analysis) automatic format detector, parsers, and Sigma rule evaluator (`PyYAML`).
- Train, validate, and serialize Scikit-learn ML model (`Joblib`) offline; integrate inference into Flask backend.

## Phase 4: End-to-End Integration, Testing & Verification
- Cross-module integration testing (Log Analysis → Threat Detection → Incident Management → Automation & Reports).
- Automated backend tests (`Pytest`) and frontend tests.
- Security verification (RLS isolation, JWT enforcement, no secret leakage, input/PDF validation).
- Final documentation updates, deployment guide verification, and V1.0 release readiness.
