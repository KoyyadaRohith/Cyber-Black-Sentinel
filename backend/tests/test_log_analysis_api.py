"""Log Analysis backend API, ML integration, Sigma rule, and ownership tests."""

import io
import json
from tests.conftest import make_jwt


def test_windows_log_upload_ml_sigma_and_isolation(client, app):
    tok_a = make_jwt(app, "analyst-a")
    tok_b = make_jwt(app, "analyst-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    sample_logs = "\n".join([
        json.dumps({
            "EventID": 4688,
            "Channel": "Security",
            "Hostname": "ws01.corp",
            "EventTime": "2020-08-06 02:26:33",
            "CommandLine": "powershell.exe -enc SQBFAFgA",
            "SourceIp": "192.168.1.50",
        }),
        json.dumps({
            "EventID": 4624,
            "Channel": "Security",
            "Hostname": "ws01.corp",
            "EventTime": "2020-08-06 02:26:35",
        }),
    ]).encode("utf-8")

    res = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(sample_logs), "win_sample.log")},
        content_type="multipart/form-data",
        headers=headers_a,
    )
    assert res.status_code == 201
    job = res.get_json()["data"]
    job_id = job["id"]
    assert job["detected_format"] == "windows_event_jsonl"
    assert job["total_events"] == 2
    assert job["rule_finding_count"] >= 1
    assert "192.168.1.50" in job["summary"]["extracted_iocs"]["ips"]

    # Cross-user access prevention
    assert client.get(f"/api/v1/log-analysis/jobs/{job_id}", headers=headers_b).status_code == 404

    # Events, findings, summary, PDF export
    assert client.get(f"/api/v1/log-analysis/jobs/{job_id}/events", headers=headers_a).status_code == 200
    findings = client.get(f"/api/v1/log-analysis/jobs/{job_id}/findings", headers=headers_a).get_json()["data"]
    assert any(f["finding_source"] == "rule_based" for f in findings)

    pdf_res = client.post(
        f"/api/v1/log-analysis/jobs/{job_id}/pdf",
        json={"report_type": "Log Analysis Summary PDF"},
        headers=headers_a,
    )
    assert pdf_res.status_code == 201


def test_linux_auditd_model_unavailable_and_unsupported_format(client, app):
    tok = make_jwt(app, "analyst-a")
    headers = {"Authorization": f"Bearer {tok}"}

    auditd = b'type=SYSCALL msg=audit(1604996384.965:93777): arch=c000003e syscall=59 success=yes exit=0 pid=2168 uid=1000 exe="/usr/bin/dd"\n'
    res = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(auditd), "linux_audit.log")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["detected_format"] == "linux_auditd"
    assert data["processing_status"] == "completed"
    assert data["summary"]["ml_supported"] is False

    bad = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(b"not a log"), "bad.exe")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert bad.status_code == 400

    # Unsupported .log content must return 400 and NOT be saved in job history
    before_count = len(client.get("/api/v1/log-analysis/jobs", headers=headers).get_json()["data"])
    unparsed = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(b"random garbage text not matching any parser"), "bad.log")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert unparsed.status_code == 400
    after_count = len(client.get("/api/v1/log-analysis/jobs", headers=headers).get_json()["data"])
    assert after_count == before_count

    # CSV upload support is temporarily disabled — must return 400
    csv_bytes = (
        "timestamp,source,action,hostname,username,source_ip,destination_ip,protocol\n"
        "2026-12-26T10:00:00Z,firewall,ALLOW,fw-01,admin,192.0.2.10,198.51.100.5,TCP\n"
        "2026-12-26T10:01:00Z,firewall,DENY,fw-01,guest,203.0.113.7,198.51.100.5,UDP\n"
    ).encode("utf-8")
    csv_res = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(csv_bytes), "firewall.csv")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert csv_res.status_code == 400


def test_log_analysis_filters_and_all_pdf_report_types(client, app):
    tok = make_jwt(app, "analyst-filter")
    headers = {"Authorization": f"Bearer {tok}"}

    sample_logs = "\n".join([
        json.dumps({
            "EventID": 4688,
            "Channel": "Security",
            "Hostname": "ws02.corp",
            "EventTime": "2020-08-06 03:10:00",
            "CommandLine": "powershell.exe -enc SQBFAFgA",
            "SourceIp": "10.10.20.30",
        }),
        json.dumps({
            "EventID": 4624,
            "Channel": "Security",
            "Hostname": "ws03.corp",
            "EventTime": "2020-08-06 03:11:00",
        }),
    ]).encode("utf-8")

    res = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(sample_logs), "filter_test.log")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert res.status_code == 201
    job_id = res.get_json()["data"]["id"]

    # Job list filters
    jobs_res = client.get(
        "/api/v1/log-analysis/jobs?search=filter_test&format=windows_event_jsonl",
        headers=headers,
    )
    assert jobs_res.status_code == 200
    assert any(j["id"] == job_id for j in jobs_res.get_json()["data"])

    # Event filters
    ev_res = client.get(
        f"/api/v1/log-analysis/jobs/{job_id}/events?event_id=4688&hostname=ws02&source_ip=10.10.20.30",
        headers=headers,
    )
    assert ev_res.status_code == 200
    ev_data = ev_res.get_json()["data"]
    assert len(ev_data) == 1
    assert ev_data[0]["event_id"] == "4688"

    # Findings pagination and filters
    find_res = client.get(
        f"/api/v1/log-analysis/jobs/{job_id}/findings?finding_source=rule_based&page=1&limit=10",
        headers=headers,
    )
    assert find_res.status_code == 200
    find_payload = find_res.get_json()
    assert "pagination" in find_payload
    assert all(f["finding_source"] == "rule_based" for f in find_payload["data"])

    # Complete Analysed Logs PDF, Filtered Findings PDF, and Security Findings PDF
    for report_type in ("Complete Analysed Logs PDF", "Filtered Findings PDF", "Security Findings PDF"):
        pdf_res = client.post(
            f"/api/v1/log-analysis/jobs/{job_id}/pdf",
            json={"report_type": report_type, "filters": {"finding_source": "rule_based"}},
            headers=headers,
        )
        assert pdf_res.status_code == 201
        report_id = pdf_res.get_json()["data"]["id"]
        dl_res = client.get(f"/api/v1/reports/{report_id}/download", headers=headers)
        assert dl_res.status_code == 200
        assert dl_res.data.startswith(b"%PDF-")

    # Raw evidence exports (CSV & JSONL)
    csv_exp = client.get(f"/api/v1/log-analysis/jobs/{job_id}/findings/export?format=csv", headers=headers)
    assert csv_exp.status_code == 200
    assert "finding_id" in csv_exp.get_data(as_text=True)

    jsonl_exp = client.get(f"/api/v1/log-analysis/jobs/{job_id}/findings/export?format=jsonl", headers=headers)
    assert jsonl_exp.status_code == 200
    assert "detection_classification" in jsonl_exp.get_data(as_text=True)

    # Classification filter on events
    cls_res = client.get(
        f"/api/v1/log-analysis/jobs/{job_id}/events?classification=Suspicious",
        headers=headers,
    )
    assert cls_res.status_code == 200
    assert len(cls_res.get_json()["data"]) >= 1
