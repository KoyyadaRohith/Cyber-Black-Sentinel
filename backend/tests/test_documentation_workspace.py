"""Tests for the centralized Documentation workspace (preview, multi-source PDF, snapshot, delete safety, RLS)."""

from app.repositories.incident_repository import IncidentRepository
from app.repositories.log_repository import LogRepository
from tests.conftest import make_jwt


def _seed_data(app, user_id):
    with app.app_context():
        job = LogRepository.create_job(
            {
                "id": f"job-doc-{user_id}",
                "user_id": user_id,
                "original_filename": "doc_test_auth.log",
                "storage_bucket": "security-logs",
                "storage_path": f"{user_id}/doc_test_auth.log",
                "file_size": 2048,
                "content_type": "text/plain",
                "detected_format": "windows_event_jsonl",
                "processing_status": "completed",
                "total_events": 2,
                "normal_count": 1,
                "anomaly_count": 1,
                "rule_finding_count": 1,
            }
        )
        LogRepository.insert_events(
            [
                {
                    "id": f"ev-doc-1-{user_id}",
                    "user_id": user_id,
                    "analysis_job_id": job["id"],
                    "record_index": 1,
                    "event_timestamp": "2027-01-01T10:00:00+00:00",
                    "event_id": "4625",
                    "event_type": "Failed Logon",
                    "source_ip": "198.51.100.10",
                    "destination_ip": "192.0.2.10",
                    "username": "alice",
                    "ml_prediction": "Suspicious (Ranking)",
                    "normalised_event": {
                        "detection_classification": "Suspicious",
                        "severity": "high",
                        "detection_source": "rule_based",
                        "detection_reason": "Burst match.",
                    },
                    "raw_event": {},
                },
                {
                    "id": f"ev-doc-2-{user_id}",
                    "user_id": user_id,
                    "analysis_job_id": job["id"],
                    "record_index": 2,
                    "event_timestamp": "2027-01-01T10:05:00+00:00",
                    "event_id": "4624",
                    "event_type": "Successful Logon",
                    "source_ip": "198.51.100.11",
                    "destination_ip": "192.0.2.10",
                    "username": "bob",
                    "ml_prediction": "Normal",
                    "normalised_event": {
                        "detection_classification": "Normal",
                        "severity": "low",
                        "detection_source": "none",
                        "detection_reason": "Completed clean.",
                    },
                    "raw_event": {},
                },
            ]
        )
        LogRepository.insert_findings(
            [
                {
                    "id": f"find-doc-1-{user_id}",
                    "user_id": user_id,
                    "analysis_job_id": job["id"],
                    "log_event_id": f"ev-doc-1-{user_id}",
                    "finding_source": "rule_based",
                    "severity": "high",
                    "title": "Repeated Failed Logons",
                    "description": "CBS-AUTH-SEQ-001",
                    "evidence": {},
                    "created_at": "2027-01-01T10:01:00+00:00",
                }
            ]
        )
        inc = IncidentRepository.create_incident(
            {
                "id": f"inc-doc-1-{user_id}",
                "user_id": user_id,
                "title": "Auth Investigation",
                "description": "Investigating failed login burst.",
                "severity": "high",
                "status": "open",
                "source_module": "log_analysis",
                "analysis_job_id": job["id"],
                "created_at": "2027-01-01T10:10:00+00:00",
            }
        )
        return job, inc


def test_documentation_preview_generate_view_download_delete_and_rls(client, app):
    tok_a = make_jwt(app, "doc-user-a")
    tok_b = make_jwt(app, "doc-user-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}
    job, inc = _seed_data(app, "doc-user-a")

    # 1. Invalid date range rejected
    bad = client.post(
        "/api/v1/reports/preview",
        json={"sources": ["analysed_logs"], "filters": {"date_from": "2027-02-01", "date_to": "2027-01-01"}},
        headers=headers_a,
    )
    assert bad.status_code == 400

    # 2. Zero matching records blocks generation
    zero = client.post(
        "/api/v1/reports/generate-custom",
        json={
            "report_name": "Empty Test",
            "sources": ["analysed_logs"],
            "filters": {"severities": ["critical"]},
        },
        headers=headers_a,
    )
    assert zero.status_code == 400

    # 3. Combined multi-source preview + generate
    payload = {
        "report_name": "Multi Source Doc Report",
        "description": "Combined audit report.",
        "sources": ["analysed_logs", "security_findings", "incident_management"],
        "filters": {
            "logset_ids": [job["id"]],
            "incident_ids": [inc["id"]],
            "severities": ["high"],
            "incident_statuses": ["open"],
        },
    }
    prev = client.post("/api/v1/reports/preview", json=payload, headers=headers_a)
    assert prev.status_code == 200
    counts = prev.get_json()["data"]["matching_counts"]
    assert counts["analysed_logs"] == 1
    assert counts["security_findings"] == 1
    assert counts["incident_management"] == 1
    assert counts["total"] == 3

    gen = client.post("/api/v1/reports/generate-custom", json=payload, headers=headers_a)
    assert gen.status_code == 201
    rep = gen.get_json()["data"]
    rep_id = rep["id"]
    assert rep["metadata"]["sections_snapshot"]
    assert rep["metadata"]["matching_counts"]["total"] == 3

    # 4. Cross-user isolation (RLS / ownership)
    assert client.get(f"/api/v1/reports/{rep_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/reports/{rep_id}/download", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/reports/{rep_id}", headers=headers_b).status_code == 404

    # 5. Authorized download returns valid PDF bytes
    dl = client.get(f"/api/v1/reports/{rep_id}/download", headers=headers_a)
    assert dl.status_code == 200
    assert dl.data.startswith(b"%PDF-")

    # 6. Deleting report MUST NOT delete source logs, findings, or incidents
    rem = client.delete(f"/api/v1/reports/{rep_id}", headers=headers_a)
    assert rem.status_code == 200
    with app.app_context():
        assert len(LogRepository.list_events(job["id"], "doc-user-a")) == 2
        assert len(LogRepository.list_findings(job["id"], "doc-user-a")) == 1
        assert len(IncidentRepository.list_incidents("doc-user-a")) == 1


def test_documentation_single_source_and_classification_filter(client, app):
    tok = make_jwt(app, "doc-user-single")
    headers = {"Authorization": f"Bearer {tok}"}
    _seed_data(app, "doc-user-single")

    res_susp = client.post(
        "/api/v1/reports/preview",
        json={"sources": ["analysed_logs"], "filters": {"classification": "Suspicious"}},
        headers=headers,
    )
    assert res_susp.status_code == 200
    assert res_susp.get_json()["data"]["matching_counts"]["suspicious_events"] == 1
    assert res_susp.get_json()["data"]["matching_counts"]["normal_events"] == 0

    res_norm = client.post(
        "/api/v1/reports/preview",
        json={"sources": ["analysed_logs"], "filters": {"classification": "Normal"}},
        headers=headers,
    )
    assert res_norm.status_code == 200
    assert res_norm.get_json()["data"]["matching_counts"]["normal_events"] == 1
    assert res_norm.get_json()["data"]["matching_counts"]["suspicious_events"] == 0


def test_documentation_advanced_filters_templates_sections_sort_and_history(client, app):
    tok = make_jwt(app, "doc-user-adv")
    headers = {"Authorization": f"Bearer {tok}"}
    _seed_data(app, "doc-user-adv")

    # Advanced filter by username + event_type + source_ip
    prev = client.post(
        "/api/v1/reports/preview",
        json={
            "report_name": "Alpha Auth Report",
            "template": "log_analysis_report",
            "selected_sections": ["Detailed Analysed Log"],
            "sources": ["analysed_logs"],
            "filters": {
                "username": "alice",
                "event_type": "Failed Logon",
                "source_ip": "198.51.100.10",
            },
        },
        headers=headers,
    )
    assert prev.status_code == 200
    pdata = prev.get_json()["data"]
    assert pdata["matching_counts"]["analysed_logs"] == 1
    assert pdata["template"] == "log_analysis_report"

    # Generate report and verify it appears in history + searchable by report ID + sortable
    gen = client.post(
        "/api/v1/reports/generate-custom",
        json={
            "report_name": "Alpha Auth Report",
            "template": "log_analysis_report",
            "selected_sections": ["Detailed Analysed Log"],
            "sources": ["analysed_logs"],
            "filters": {"username": "alice"},
        },
        headers=headers,
    )
    assert gen.status_code == 201
    rid = gen.get_json()["data"]["id"]

    by_id = client.get(f"/api/v1/reports?search={rid[:8]}", headers=headers)
    assert by_id.status_code == 200
    assert len(by_id.get_json()["data"]) == 1

    sorted_res = client.get("/api/v1/reports?sort_order=title_asc", headers=headers)
    assert sorted_res.status_code == 200

    hist = client.get("/api/v1/reports/history", headers=headers)
    assert hist.status_code == 200
    hist_items = hist.get_json()["data"]
    assert any(h["report_id"] == rid and h["status"] == "Completed" for h in hist_items)
