# Backend Testing Report  Cyber Black Sentinel (V1.0)

**Test Runner:** `.\backend\.venv\Scripts\python.exe -m pytest -v`  
**Result:** **8 passed in 17.03s**  
**Test Store Mode:** `TestingConfig` (`InMemoryStore` + HS256 test JWTs; zero live Supabase or external API calls).

## Test Cases Executed
1. `tests/test_health.py::test_health_endpoint`  PASSED
2. `tests/test_auth_and_profile.py::test_missing_invalid_expired_tokens`  PASSED
3. `tests/test_auth_and_profile.py::test_valid_auth_and_profile_update`  PASSED
4. `tests/test_log_analysis_api.py::test_windows_log_upload_ml_sigma_and_isolation`  PASSED
5. `tests/test_log_analysis_api.py::test_linux_auditd_model_unavailable_and_unsupported_format`  PASSED
6. `tests/test_threat_and_incidents_api.py::test_threat_investigation_and_consolidated_summary`  PASSED
7. `tests/test_threat_and_incidents_api.py::test_incident_crud_and_cross_user_isolation`  PASSED
8. `tests/test_reports_and_dashboard_api.py::test_reports_upload_consolidate_download_and_dashboard`  PASSED

*Note:* Phase 3 ML tests (`ml/tests`) were also verified prior to integration: **9 passed in 16.53s**.
