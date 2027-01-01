# Backend Database Schema  Cyber Black Sentinel (V1.0)

**Status:** **READY FOR MANUAL DATABASE SETUP** (Scripts `00_DATABASE_PREFLIGHT.sql` – `07_DATABASE_VERIFICATION.sql` ready in `backend/migrations/`; not yet executed against live Supabase).

## 1. Approved 13-Table Architecture
1. `profiles` (`user_id` PK/FK → `auth.users(id)`)
2. `analysis_jobs` (`uploaded`, `pending`, `processing`, `completed`, `partially_completed`, `failed`)
3. `log_events` (nullable normalized fields, `ml_prediction`, `anomaly_score`, `normalised_event`, `raw_event`)
4. `detection_findings` (`finding_source`: `ml_anomaly` | `rule_based`)
5. `sigma_rules` (system-managed, read-only for `authenticated`)
6. `rule_matches` (rule evidence without ML scores)
7. `threat_investigations`
8. `threat_indicators` (`ip`, `domain`, `url`, `hash`)
9. `threat_intel_lookups` (`whois`, `virustotal`, `abuseipdb` only)
10. `incidents` (`CBS-000001` sequence, `open`, `investigating`, `resolved`)
11. `incident_evidence` (non-destructive links)
12. `security_reports` (metadata & private storage path only)
13. `security_report_sources` (non-destructive source links)

## 2. Permission Matrix
- `anon`: Zero privileges on all 13 tables.
- `authenticated`: Owner-scoped `user_id = (SELECT auth.uid())` across all 12 user-owned tables; read-only on `sigma_rules` where `is_enabled = TRUE`; folder-scoped (`auth.uid()`) access on private `security-logs` and `security-reports` buckets.
