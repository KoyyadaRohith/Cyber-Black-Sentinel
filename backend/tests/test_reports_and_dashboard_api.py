"""Reports Library, PDF extraction/consolidation, and Dashboard summary tests."""

import io
from app.services.pdf_service import PDFService
from tests.conftest import make_jwt


def test_reports_upload_consolidate_download_and_dashboard(client, app):
    tok_a = make_jwt(app, "analyst-a")
    tok_b = make_jwt(app, "analyst-b")
    headers_a = {"Authorization": f"Bearer {tok_a}"}
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    # Generate valid PDF bytes via ReportLab
    sample_pdf = PDFService.generate_pdf(
        "Sample Findings",
        [{"heading": "Finding 1", "body": "Observed suspicious activity from 10.0.0.5"}],
    )

    up_res = client.post(
        "/api/v1/reports/upload",
        data={"file": (io.BytesIO(sample_pdf), "findings.pdf")},
        content_type="multipart/form-data",
        headers=headers_a,
    )
    assert up_res.status_code == 201
    rep_id = up_res.get_json()["data"]["id"]
    assert up_res.get_json()["data"]["extraction_summary"]["readable"] is True

    # Consolidate multiple PDFs + stored records
    cons_res = client.post(
        "/api/v1/reports/consolidate",
        data={"files": [(io.BytesIO(sample_pdf), "findings.pdf")]},
        content_type="multipart/form-data",
        headers=headers_a,
    )
    assert cons_res.status_code == 201
    cons_id = cons_res.get_json()["data"]["report"]["id"]
    assert len(cons_res.get_json()["data"]["sections"]) == 10

    # Download & cross-user protection
    dl_a = client.get(f"/api/v1/reports/{cons_id}/download", headers=headers_a)
    assert dl_a.status_code == 200
    assert dl_a.data.startswith(b"%PDF")
    assert client.get(f"/api/v1/reports/{cons_id}/download", headers=headers_b).status_code == 404

    # Dashboard summary reflects real counts
    dash = client.get("/api/v1/dashboard/summary", headers=headers_a).get_json()["data"]
    assert dash["generated_reports"] >= 1
    assert dash["uploaded_reports"] >= 1

    # Delete report
    assert client.delete(f"/api/v1/reports/{rep_id}", headers=headers_a).status_code == 200


def test_reports_overview_dedupe_sources_and_reference_protection(client, app):
    tok = make_jwt(app, "analyst-rep-adv")
    headers = {"Authorization": f"Bearer {tok}"}

    # Reject invalid PDF signature even with .pdf extension
    bad_sig = client.post(
        "/api/v1/reports/upload",
        data={"file": (io.BytesIO(b"NOT_A_PDF_HEADER"), "fake.pdf")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert bad_sig.status_code == 400

    # Valid PDF upload + SHA-256 duplicate prevention
    pdf_bytes = PDFService.generate_pdf("Source Report", [{"heading": "H1", "body": ["Event 101"]}])
    up1 = client.post(
        "/api/v1/reports/upload",
        data={"file": (io.BytesIO(pdf_bytes), "source_a.pdf"), "report_category": "log_analysis"},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert up1.status_code == 201
    src_id = up1.get_json()["data"]["id"]

    up_dup = client.post(
        "/api/v1/reports/upload",
        data={"file": (io.BytesIO(pdf_bytes), "source_a_copy.pdf")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert up_dup.status_code == 200
    assert up_dup.get_json()["data"]["duplicate_detected"] is True
    assert up_dup.get_json()["data"]["id"] == src_id

    # Generate Overall report
    ov_rep = client.post(
        "/api/v1/reports",
        json={"report_name": "Overall SOC Report", "report_category": "overall"},
        headers=headers,
    )
    assert ov_rep.status_code == 201

    # Consolidate referencing src_id
    cons = client.post(
        "/api/v1/reports/consolidate",
        json={"source_report_ids": [src_id], "from_stored_records": True},
        headers=headers,
    )
    assert cons.status_code == 201
    cons_id = cons.get_json()["data"]["report"]["id"]

    # Overview counts & sources endpoint
    ov = client.get("/api/v1/reports/overview", headers=headers).get_json()["data"]
    assert ov["total"] >= 3
    assert ov["consolidated"] >= 1

    sources = client.get(f"/api/v1/reports/{cons_id}/sources", headers=headers).get_json()["data"]
    assert any(s["source_report_id"] == src_id for s in sources)

    # Inline preview disposition
    inline_res = client.get(f"/api/v1/reports/{cons_id}/download?inline=1", headers=headers)
    assert inline_res.status_code == 200
    assert "inline;" in inline_res.headers.get("Content-Disposition", "")

    # Referenced source report cannot be deleted directly (409)
    del_src = client.delete(f"/api/v1/reports/{src_id}", headers=headers)
    assert del_src.status_code == 409

    # Deleting consolidated report succeeds and preserves src_id
    assert client.delete(f"/api/v1/reports/{cons_id}", headers=headers).status_code == 200
    assert client.get(f"/api/v1/reports/{src_id}", headers=headers).status_code == 200
