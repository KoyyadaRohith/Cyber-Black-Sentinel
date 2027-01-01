"""Threat Detection persistence & Incident Management CRUD tests."""

import io
from app.services.pdf_service import PDFService
from tests.conftest import make_jwt


def test_threat_investigation_and_consolidated_summary(client, app):
    tok_a = make_jwt(app, "analyst-a")
    tok_b = make_jwt(app, "analyst-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    res = client.post(
        "/api/v1/threat-investigations",
        json={"indicators": [{"value": "8.8.8.8"}, {"value": "example.com"}]},
        headers=headers_a,
    )
    assert res.status_code == 201
    inv_id = res.get_json()["data"]["investigation_id"]
    assert res.get_json()["data"]["tools"] == ["whois", "virustotal", "abuseipdb"]

    sep = client.get(f"/api/v1/threat-investigations/{inv_id}/results", headers=headers_a).get_json()["data"]
    assert len(sep["whois"]) == 2
    assert len(sep["virustotal"]) == 2
    # AbuseIPDB marks domain as not_queried
    ind_by_id = {i["id"]: i["indicator_value"] for i in sep["indicators"]}
    abuse_statuses = {ind_by_id[r["indicator_id"]]: r["lookup_status"] for r in sep["abuseipdb"]}
    assert abuse_statuses["example.com"] == "not_queried"

    summary = client.get(f"/api/v1/threat-investigations/{inv_id}/summary", headers=headers_a).get_json()["data"]
    assert summary["reused_saved_lookups"] is True

    # Cross-user blocked
    assert client.get(f"/api/v1/threat-investigations/{inv_id}/results", headers=headers_b).status_code == 404


def test_incident_crud_and_cross_user_isolation(client, app):
    tok_a = make_jwt(app, "analyst-a")
    tok_b = make_jwt(app, "analyst-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    create_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "Suspicious Encoded PowerShell",
            "description": "Detected during triage.",
            "severity": "High",
            "status": "Open",
            "source_module": "Log Analysis",
            "evidence": [{"evidence_type": "analysis_job", "reference_id": "job-123"}],
        },
        headers=headers_a,
    )
    assert create_res.status_code == 201
    inc_id = create_res.get_json()["data"]["id"]

    assert client.patch(f"/api/v1/incidents/{inc_id}", json={"status": "Investigating"}, headers=headers_a).status_code == 200
    assert client.patch(f"/api/v1/incidents/{inc_id}", json={"status": "Resolved"}, headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/incidents/{inc_id}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/incidents/{inc_id}", headers=headers_a).status_code == 200


def test_threat_tools_overall_pdf_import_and_exports(client, app):
    tok = make_jwt(app, "analyst-td")
    headers = {"Authorization": f"Bearer {tok}"}

    # Validate IPv4, IPv6, Domain, URL, MD5, SHA-1, SHA-256
    indicators = [
        {"type": "ip", "value": "185.220.101.32"},
        {"type": "ip", "value": "2001:4860:4860::8888"},
        {"type": "domain", "value": "Example.COM"},
        {"type": "url", "value": "https://example.com/login"},
        {"type": "hash", "value": "d41d8cd98f00b204e9800998ecf8427e"},
        {"type": "hash", "value": "da39a3ee5e6b4b0d3255bfef95601890afd80709"},
        {"type": "hash", "value": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"},
    ]
    res = client.post(
        "/api/v1/threat-investigations",
        json={"title": "Multi-IOC Triage", "source_module": "log_analysis", "indicators": indicators},
        headers=headers,
    )
    assert res.status_code == 201
    inv_id = res.get_json()["data"]["investigation_id"]

    # Invalid indicator rejected
    bad = client.post(
        "/api/v1/threat-investigations",
        json={"indicators": [{"type": "ip", "value": "not-an-ip"}]},
        headers=headers,
    )
    assert bad.status_code == 400

    # Individual tool runs + unsupported tool error
    assert client.post(f"/api/v1/threat-investigations/{inv_id}/tools/whois", headers=headers).status_code == 200
    assert client.post(f"/api/v1/threat-investigations/{inv_id}/tools/virustotal", headers=headers).status_code == 200
    assert client.post(f"/api/v1/threat-investigations/{inv_id}/tools/abuseipdb", headers=headers).status_code == 200
    assert client.post(f"/api/v1/threat-investigations/{inv_id}/tools/sandbox", headers=headers).status_code == 400

    # Run overall & verify history filters
    overall = client.post(f"/api/v1/threat-investigations/{inv_id}/run-overall", headers=headers)
    assert overall.status_code == 200
    assert overall.get_json()["data"]["reused_saved_lookups"] is True

    hist = client.get(
        "/api/v1/threat-investigations?search=Multi-IOC&indicator_type=domain",
        headers=headers,
    )
    assert hist.status_code == 200
    assert any(h["id"] == inv_id for h in hist.get_json()["data"])

    # PDF import & IOC extraction
    sample_pdf = PDFService.generate_pdf(
        "Log Analysis Findings",
        [{"heading": "IOCs", "body": ["Source IP 185.220.101.32 connected to evil-c2.com and 185.220.101.32"]}],
    )
    imp = client.post(
        "/api/v1/threat-investigations/import-pdf",
        data={"file": (io.BytesIO(sample_pdf), "findings.pdf")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert imp.status_code == 200
    imp_data = imp.get_json()["data"]
    assert imp_data["readable"] is True
    assert any(i["value"] == "185.220.101.32" for i in imp_data["indicators"])

    # All 5 PDF report types + download
    for rtype in (
        "WHOIS PDF",
        "VirusTotal PDF",
        "AbuseIPDB PDF",
        "Combined Three-Tool PDF",
        "Overall Investigation PDF",
    ):
        pdf_res = client.post(
            f"/api/v1/threat-investigations/{inv_id}/pdf",
            json={"report_type": rtype},
            headers=headers,
        )
        assert pdf_res.status_code == 201
        rep = pdf_res.get_json()["data"]
        assert rep["report_category"] == "threat_detection"
        dl = client.get(f"/api/v1/reports/{rep['id']}/download", headers=headers)
        assert dl.status_code == 200
        assert dl.data.startswith(b"%PDF-")


def test_incident_overview_evidence_preservation_and_pdf(client, app):
    tok_a = make_jwt(app, "analyst-inc-a")
    tok_b = make_jwt(app, "analyst-inc-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    # Create a Threat Investigation to verify original source record preservation
    ti = client.post(
        "/api/v1/threat-investigations",
        json={"title": "Source TI", "indicators": [{"type": "ip", "value": "8.8.8.8"}]},
        headers=headers_a,
    )
    assert ti.status_code == 201
    ti_id = ti.get_json()["data"]["investigation_id"]

    # Create Incident
    inc_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "Malicious IP C2 Beacon",
            "description": "Detected outbound connection to 8.8.8.8",
            "severity": "high",
            "source_module": "threat_detection",
        },
        headers=headers_a,
    )
    assert inc_res.status_code == 201
    inc = inc_res.get_json()["data"]
    inc_id = inc["id"]
    assert inc["incident_number"].startswith("CBS-")
    assert inc["status"] == "open"

    # Overview reflects actual counts
    ov = client.get("/api/v1/incidents/overview", headers=headers_a).get_json()["data"]
    assert ov["total"] >= 1
    assert ov["open"] >= 1

    # Associate & remove evidence (cross-user blocked)
    ev_res = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        json={
            "source_module": "threat_detection",
            "evidence_type": "threat_investigation",
            "source_record_id": ti_id,
            "title": "Linked TI",
            "description": "Evidence link",
        },
        headers=headers_a,
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.get_json()["data"]["id"]

    assert client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        json={"source_module": "manual", "evidence_type": "manual_note", "title": "Steal"},
        headers=headers_b,
    ).status_code == 404

    # Export Incident PDF
    pdf_res = client.post(f"/api/v1/incidents/{inc_id}/pdf", headers=headers_a)
    assert pdf_res.status_code == 201
    rep = pdf_res.get_json()["data"]
    assert rep["report_category"] == "incident_management"
    dl = client.get(f"/api/v1/reports/{rep['id']}/download", headers=headers_a)
    assert dl.status_code == 200
    assert dl.data.startswith(b"%PDF-")

    # Remove evidence association & delete incident -> original TI must remain intact
    assert client.delete(f"/api/v1/incidents/{inc_id}/evidence/{ev_id}", headers=headers_a).status_code == 200
    assert client.delete(f"/api/v1/incidents/{inc_id}", headers=headers_a).status_code == 200
    assert client.get(f"/api/v1/threat-investigations/{ti_id}", headers=headers_a).status_code == 200


def test_incident_links_owned_logset_and_rejects_foreign_logset(client, app):
    tok_a = make_jwt(app, "analyst-link-a")
    tok_b = make_jwt(app, "analyst-link-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    # Create an analysis job owned by analyst-a directly via repository
    from app.repositories.log_repository import LogRepository

    with app.app_context():
        job = LogRepository.create_job(
            {
                "id": "job-owned-a-1",
                "user_id": "analyst-link-a",
                "original_filename": "auth_sample.log",
                "storage_bucket": "security-logs",
                "storage_path": "analyst-link-a/auth_sample.log",
                "file_size": 1024,
                "content_type": "text/plain",
                "detected_format": "linux_auditd",
                "processing_status": "completed",
                "total_events": 42,
                "normal_count": 38,
                "anomaly_count": 4,
                "rule_finding_count": 4,
                "created_at": "2026-12-30T10:00:00+00:00",
                "completed_at": "2026-12-30T10:00:05+00:00",
            }
        )

    # Analyst A can create an incident linked to their own logset
    res_ok = client.post(
        "/api/v1/incidents",
        json={
            "title": "Brute Force Sequence",
            "description": "Linked from analysed logset.",
            "analysis_job_id": job["id"],
            "status": "investigating",
            "severity": "high",
        },
        headers=headers_a,
    )
    assert res_ok.status_code == 201
    inc = res_ok.get_json()["data"]
    assert inc["status"] == "investigating"
    assert inc["severity"] == "high"
    assert inc["source_module"] == "log_analysis"
    assert len(inc["evidence"]) == 1
    assert inc["evidence"][0]["evidence_type"] == "analysis_job"
    assert inc["evidence"][0]["source_record_id"] == job["id"]
    assert inc["evidence"][0]["evidence_data"]["total_events"] == 42

    # Analyst B cannot link Analyst A's logset
    res_bad = client.post(
        "/api/v1/incidents",
        json={
            "title": "Unauthorized Link Attempt",
            "description": "Should fail.",
            "analysis_job_id": job["id"],
            "status": "open",
            "severity": "medium",
        },
        headers=headers_b,
    )
    assert res_bad.status_code == 400


def test_incident_logset_investigation_notes_status_and_reports(client, app):
    tok_a = make_jwt(app, "analyst-inv-a")
    tok_b = make_jwt(app, "analyst-inv-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    from app.repositories.log_repository import LogRepository

    with app.app_context():
        job = LogRepository.create_job(
            {
                "id": "job-inv-a-1",
                "user_id": "analyst-inv-a",
                "original_filename": "ssh_bruteforce.log",
                "storage_bucket": "security-logs",
                "storage_path": "analyst-inv-a/ssh_bruteforce.log",
                "file_size": 2048,
                "content_type": "text/plain",
                "detected_format": "linux_auditd",
                "processing_status": "completed",
                "total_events": 2,
                "normal_count": 1,
                "anomaly_count": 1,
                "rule_finding_count": 1,
                "created_at": "2026-12-30T11:00:00+00:00",
                "completed_at": "2026-12-30T11:00:03+00:00",
            }
        )
        LogRepository.insert_events(
            [
                {
                    "id": "ev-inv-1",
                    "user_id": "analyst-inv-a",
                    "analysis_job_id": job["id"],
                    "record_index": 1,
                    "event_type": "USER_AUTH",
                    "event_id": "1001",
                    "source_ip": "185.220.101.32",
                    "destination_ip": "10.0.0.5",
                    "ml_prediction": "Suspicious",
                    "anomaly_score": 0.91,
                    "normalised_event": {"event_type": "USER_AUTH", "username": "root"},
                    "raw_event": {"raw": "failed ssh"},
                },
                {
                    "id": "ev-inv-2",
                    "user_id": "analyst-inv-a",
                    "analysis_job_id": job["id"],
                    "record_index": 2,
                    "event_type": "USER_LOGIN",
                    "event_id": "1002",
                    "source_ip": "10.0.0.10",
                    "destination_ip": "10.0.0.5",
                    "ml_prediction": "Normal",
                    "anomaly_score": 0.05,
                    "normalised_event": {"event_type": "USER_LOGIN", "username": "alice"},
                    "raw_event": {"raw": "normal login"},
                },
            ]
        )
        LogRepository.insert_findings(
            [
                {
                    "id": "find-inv-1",
                    "user_id": "analyst-inv-a",
                    "analysis_job_id": job["id"],
                    "log_event_id": "ev-inv-1",
                    "finding_source": "rule_based",
                    "severity": "high",
                    "title": "Repeated Failed Logins",
                    "description": "Brute force pattern detected.",
                    "evidence": {"risk_score": 82},
                }
            ]
        )

    # Create incident linked to logset
    inc_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "SSH Brute Force Investigation",
            "description": "Investigating repeated SSH failures.",
            "analysis_job_id": job["id"],
            "status": "In Progress",
            "severity": "high",
        },
        headers=headers_a,
    )
    assert inc_res.status_code == 201
    inc_id = inc_res.get_json()["data"]["id"]
    assert inc_res.get_json()["data"]["status"] == "investigating"
    assert inc_res.get_json()["data"]["status_label"] == "In Progress"
    assert inc_res.get_json()["data"]["logset_name"] == "ssh_bruteforce.log"

    # Cross-user blocked on investigation & notes
    assert client.get(f"/api/v1/incidents/{inc_id}/investigation", headers=headers_b).status_code == 404
    assert client.post(f"/api/v1/incidents/{inc_id}/notes", json={"content": "steal"}, headers=headers_b).status_code == 404

    # Add two notes (must append without overwriting)
    n1 = client.post(
        f"/api/v1/incidents/{inc_id}/notes",
        json={"content": "First observation from logs.", "analyst_name": "Analyst A"},
        headers=headers_a,
    )
    n2 = client.post(
        f"/api/v1/incidents/{inc_id}/notes",
        json={"content": "Second observation — escalated.", "analyst_name": "Analyst A"},
        headers=headers_a,
    )
    assert n1.status_code == 201
    assert n2.status_code == 201

    # Fetch investigation details
    inv_res = client.get(f"/api/v1/incidents/{inc_id}/investigation", headers=headers_a)
    assert inv_res.status_code == 200
    inv = inv_res.get_json()["data"]
    assert inv["summary"]["total_logs"] == 2
    assert inv["summary"]["total_classified"] == 2
    assert inv["summary"]["suspicious_logs"] == 1
    assert inv["summary"]["normal_logs"] == 1
    assert "needs_review_logs" not in inv["summary"]
    assert inv["summary"]["highest_severity"] == "High"
    assert inv["summary"]["overall_assessment"] == "Suspicious"
    assert len(inv["logs"]) == 2
    assert inv["logs"][0]["risk_score"] == 82.0
    assert inv["risk_analysis"]["risk_score"] == 82.0
    assert len(inv["threat_indicators"]) >= 1
    assert len(inv["notes"]) == 2
    assert len(inv["activity_history"]) >= 4

    # Log TI lookup activity
    act_res = client.post(
        f"/api/v1/incidents/{inc_id}/activity",
        json={"activity_type": "ti_lookup", "title": "Threat Intelligence lookup performed", "detail": "Checked 185.220.101.32"},
        headers=headers_a,
    )
    assert act_res.status_code == 201

    # Update status to Completed (maps to 'resolved') with resolution summary
    upd = client.patch(
        f"/api/v1/incidents/{inc_id}",
        json={"status": "Completed", "resolution_note": "Confirmed brute force and blocked source IP."},
        headers=headers_a,
    )
    assert upd.status_code == 200
    assert upd.get_json()["data"]["status"] == "resolved"
    assert upd.get_json()["data"]["status_label"] == "Completed"

    inv_after = client.get(f"/api/v1/incidents/{inc_id}/investigation", headers=headers_a).get_json()["data"]
    assert inv_after["resolution_summary"] is not None
    assert "blocked source IP" in inv_after["resolution_summary"]["content"]

    # Generate complete incident PDF & notes PDF
    rep_full = client.post(f"/api/v1/incidents/{inc_id}/pdf", headers=headers_a)
    assert rep_full.status_code == 201
    rep_notes = client.post(f"/api/v1/incidents/{inc_id}/notes/pdf", headers=headers_a)
    assert rep_notes.status_code == 201

    # Deleting incident must preserve original log analysis job & events
    assert client.delete(f"/api/v1/incidents/{inc_id}", headers=headers_a).status_code == 200
    with app.app_context():
        assert LogRepository.get_job(job["id"], "analyst-inv-a") is not None
        assert len(LogRepository.list_events(job["id"], "analyst-inv-a")) == 2
