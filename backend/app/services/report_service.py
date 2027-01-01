"""Central Automation & Reports service aligned with security_reports & security_report_sources."""

import hashlib
from typing import Any, Dict, List, Optional
import uuid
from flask import current_app

from app.repositories.incident_repository import IncidentRepository
from app.repositories.log_repository import LogRepository
from app.repositories.report_repository import ReportRepository
from app.repositories.storage_repository import StorageRepository
from app.repositories.threat_repository import ThreatRepository
from app.services.pdf_service import PDFService
from app.utils.validators import sanitize_filename, validate_file_extension

SUPPORTED_REPORT_CATEGORIES = {
    "overall",
    "log_analysis",
    "threat_detection",
    "incident_management",
    "decode",
    "custom",
    "consolidated_summary",
}


class ReportService:
    @staticmethod
    def generate_and_register(
        user_id: str,
        report_name: str,
        report_category: str,
        source_module: str,
        sections: List[Dict[str, Any]],
        source_references: Optional[List[str]] = None,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        cat = report_category.strip().lower().replace(" ", "_")
        if cat not in SUPPORTED_REPORT_CATEGORIES:
            raise ValueError(f"Unsupported report_category '{report_category}'.")

        report_id = str(uuid.uuid4())
        pdf_bytes = PDFService.generate_pdf(report_name, sections)
        content_hash = hashlib.sha256(pdf_bytes).hexdigest()
        safe_pdf_name = sanitize_filename(f"{report_name}.pdf")
        if not safe_pdf_name.lower().endswith(".pdf"):
            safe_pdf_name += ".pdf"

        storage_path = StorageRepository.upload_report(
            user_id, report_id, safe_pdf_name, pdf_bytes, access_token=access_token
        )

        report = ReportRepository.create_report(
            {
                "id": report_id,
                "user_id": user_id,
                "report_name": report_name,
                "report_category": cat,
                "source_module": source_module,
                "generation_type": "generated",
                "storage_bucket": current_app.config.get("SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports"),
                "storage_path": storage_path,
                "file_size": len(pdf_bytes),
                "mime_type": "application/pdf",
                "report_status": "available",
                "summary": {"section_count": len(sections)},
                "metadata": {
                    "source_references": source_references or [],
                    "content_hash": content_hash,
                },
            },
            access_token=access_token,
        )

        if source_references:
            src_rows = []
            for idx, ref in enumerate(source_references, start=1):
                if isinstance(ref, dict):
                    src_rows.append(
                        {
                            "user_id": user_id,
                            "report_id": report_id,
                            "source_report_id": ref.get("source_report_id"),
                            "source_module": ref.get("source_module") or source_module,
                            "source_record_id": ref.get("source_record_id"),
                            "source_document_name": ref.get("source_document_name") or "Source Document",
                            "source_order": idx,
                        }
                    )
                else:
                    src_rows.append(
                        {
                            "user_id": user_id,
                            "report_id": report_id,
                            "source_report_id": None,
                            "source_module": source_module,
                            "source_record_id": str(ref),
                            "source_document_name": str(ref),
                            "source_order": idx,
                        }
                    )
            ReportRepository.add_sources(src_rows, access_token=access_token)

        return report

    @staticmethod
    def upload_existing_pdf(
        user_id: str,
        filename: str,
        pdf_bytes: bytes,
        report_category: str = "custom",
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        ok, err = validate_file_extension(filename, {".pdf"})
        if not ok:
            raise ValueError(err)
        if not pdf_bytes:
            raise ValueError("Uploaded PDF is empty.")
        if len(pdf_bytes) > 25 * 1024 * 1024:
            raise ValueError("Uploaded PDF exceeds the 25 MB size limit.")
        if not pdf_bytes.lstrip().startswith(b"%PDF-"):
            raise ValueError("Invalid PDF signature: file does not start with %PDF-.")

        cat = (report_category or "custom").strip().lower().replace(" ", "_")
        if cat not in SUPPORTED_REPORT_CATEGORIES:
            cat = "custom"

        content_hash = hashlib.sha256(pdf_bytes).hexdigest()
        existing = ReportRepository.list_reports(user_id, access_token=access_token)
        for rep in existing:
            if (rep.get("metadata") or {}).get("content_hash") == content_hash:
                dup = dict(rep)
                dup["duplicate_detected"] = True
                return dup

        report_id = str(uuid.uuid4())
        safe_name = sanitize_filename(filename)
        extraction = PDFService.extract_text_from_pdf(pdf_bytes, filename=safe_name)
        storage_path = StorageRepository.upload_report(
            user_id, report_id, safe_name, pdf_bytes, access_token=access_token
        )

        record = ReportRepository.create_report(
            {
                "id": report_id,
                "user_id": user_id,
                "report_name": safe_name,
                "report_category": cat,
                "source_module": "automation_reports",
                "generation_type": "uploaded",
                "storage_bucket": current_app.config.get("SUPABASE_STORAGE_REPORTS_BUCKET", "security-reports"),
                "storage_path": storage_path,
                "file_size": len(pdf_bytes),
                "mime_type": "application/pdf",
                "report_status": "readable" if extraction["readable"] else "unreadable_scanned",
                "summary": {"page_count": extraction["page_count"], "warning": extraction["warning"]},
                "metadata": {"content_hash": content_hash},
            },
            access_token=access_token,
        )
        record["extraction_summary"] = {
            "readable": extraction["readable"],
            "page_count": extraction["page_count"],
            "warning": extraction["warning"],
        }
        return record

    @staticmethod
    def consolidate_reports(
        user_id: str,
        uploaded_files: Optional[List[Dict[str, Any]]] = None,
        from_stored_records: bool = True,
        source_report_ids: Optional[List[str]] = None,
        report_name: str = "Consolidated Security Summary",
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Generate a deterministic 10-section consolidated summary without inventing findings."""
        extracted_docs = []
        seen_lines = set()
        duplicate_count = 0
        source_refs: List[Dict[str, Any]] = []

        # Include registered stored reports selected by the analyst
        for rep_id in source_report_ids or []:
            rep = ReportRepository.get_report(rep_id, user_id, access_token=access_token)
            if not rep:
                continue
            pdf_bytes = StorageRepository.download_report(
                rep["storage_path"], user_id, access_token=access_token
            )
            res = (
                PDFService.extract_text_from_pdf(pdf_bytes, filename=rep["report_name"])
                if pdf_bytes
                else {"readable": False, "warning": "Stored PDF bytes unavailable.", "text": ""}
            )
            unique_lines = []
            for line in res["text"].splitlines():
                norm = line.strip()
                if not norm:
                    continue
                if norm in seen_lines:
                    duplicate_count += 1
                else:
                    seen_lines.add(norm)
                    unique_lines.append(norm)
            extracted_docs.append(
                {
                    "filename": rep["report_name"],
                    "readable": res["readable"],
                    "warning": res["warning"],
                    "excerpt": " ".join(unique_lines[:15]) if unique_lines else "",
                }
            )
            source_refs.append(
                {
                    "source_report_id": rep["id"],
                    "source_module": rep.get("source_module") or "automation_reports",
                    "source_record_id": rep["id"],
                    "source_document_name": rep["report_name"],
                }
            )

        for item in uploaded_files or []:
            fname = sanitize_filename(item.get("filename", "uploaded.pdf"))
            res = PDFService.extract_text_from_pdf(item.get("bytes", b""), filename=fname)
            unique_lines = []
            for line in res["text"].splitlines():
                norm = line.strip()
                if not norm:
                    continue
                if norm in seen_lines:
                    duplicate_count += 1
                else:
                    seen_lines.add(norm)
                    unique_lines.append(norm)
            extracted_docs.append(
                {
                    "filename": fname,
                    "readable": res["readable"],
                    "warning": res["warning"],
                    "excerpt": " ".join(unique_lines[:15]) if unique_lines else "",
                }
            )
            source_refs.append(
                {
                    "source_module": "automation_reports",
                    "source_document_name": fname,
                }
            )

        jobs = LogRepository.list_jobs(user_id, access_token=access_token) if from_stored_records else []
        lookups = ThreatRepository.list_all_user_lookups(user_id, access_token=access_token) if from_stored_records else []
        incidents = IncidentRepository.list_incidents(user_id, access_token=access_token) if from_stored_records else []

        sections = [
            {
                "heading": "1. Executive Summary",
                "body": f"Consolidated deterministic report covering {len(extracted_docs)} PDF source(s), {len(jobs)} log analysis job(s), {len(lookups)} threat lookup(s), and {len(incidents)} incident(s). Duplicate lines skipped: {duplicate_count}.",
            },
            {
                "heading": "2. Log Analysis Summary",
                "body": [f"{j['original_filename']} ({j['detected_format']}): {j['total_events']} events, {j['anomaly_count']} anomalous, {j['rule_finding_count']} rule findings." for j in jobs] or "No stored log analysis jobs included.",
            },
            {
                "heading": "3. Threat Detection Summary",
                "body": f"{len(lookups)} saved WHOIS/VirusTotal/AbuseIPDB lookup record(s) referenced." if lookups else "No stored threat lookups included.",
            },
            {
                "heading": "4. Relevant Decode Results",
                "body": "Decode utilities run locally in the browser; only referenced evidence items are included when linked.",
            },
            {
                "heading": "5. Incident Summary",
                "body": [f"{i['incident_number']} [{i['status']}/{i['severity']}]: {i['title']}" for i in incidents] or "No stored incidents included.",
            },
            {
                "heading": "6. Important Security Findings",
                "body": [d["excerpt"] for d in extracted_docs if d["excerpt"]] or "Review individual module findings for detailed evidence.",
            },
            {
                "heading": "7. Overall Observations",
                "body": [f"{d['filename']}: {d['warning']}" for d in extracted_docs if d["warning"]] or "All readable sources processed without extraction warnings.",
            },
            {
                "heading": "8. Recommendations",
                "body": "Prioritize High-tier ML anomalies alongside deterministic Sigma rule matches and open incidents.",
            },
            {
                "heading": "9. Conclusion",
                "body": "Summary compiled strictly from verified stored records and readable PDF extracts with no fabricated findings.",
            },
            {
                "heading": "10. Source Documents",
                "body": [r["source_document_name"] for r in source_refs] or ["Stored Cyber Black Sentinel database records"],
            },
        ]

        report = ReportService.generate_and_register(
            user_id=user_id,
            report_name=report_name or "Consolidated Security Summary",
            report_category="consolidated_summary",
            source_module="automation_reports",
            sections=sections,
            source_references=source_refs,
            access_token=access_token,
        )
        return {"report": report, "sections": sections, "extracted_documents": extracted_docs}

    @staticmethod
    def get_overview(user_id: str, access_token: Optional[str] = None) -> Dict[str, Any]:
        rows = ReportRepository.list_reports(user_id, access_token=access_token)
        generated = [r for r in rows if r.get("generation_type") == "generated"]
        uploaded = [r for r in rows if r.get("generation_type") == "uploaded"]
        consolidated = [r for r in rows if r.get("report_category") == "consolidated_summary"]
        available = [r for r in rows if r.get("report_status") in ("available", "readable")]

        cat_counts: Dict[str, int] = {}
        for r in rows:
            cat = r.get("report_category") or "custom"
            cat_counts[cat] = cat_counts.get(cat, 0) + 1
        top_category = max(cat_counts, key=cat_counts.get) if cat_counts else None

        return {
            "total": len(rows),
            "generated": len(generated),
            "uploaded": len(uploaded),
            "consolidated": len(consolidated),
            "available": len(available),
            "recent_generated": generated[0] if generated else None,
            "recent_uploaded": uploaded[0] if uploaded else None,
            "top_category": top_category,
        }

    @staticmethod
    def generate_data_report(
        user_id: str,
        report_name: str,
        report_category: str,
        filters: Optional[Dict[str, Any]] = None,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        f = filters or {}
        jobs = LogRepository.list_jobs(user_id, access_token=access_token)
        lookups = ThreatRepository.list_all_user_lookups(user_id, access_token=access_token)
        incidents = IncidentRepository.list_incidents(user_id, access_token=access_token)

        sev_filter = (f.get("severity") or "").strip().lower()
        st_filter = (f.get("status") or "").strip().lower()
        if sev_filter:
            incidents = [i for i in incidents if (i.get("severity") or "").lower() == sev_filter]
        if st_filter:
            incidents = [i for i in incidents if (i.get("status") or "").lower() == st_filter]

        sections = [
            {
                "heading": "1. Operations Overview",
                "body": f"Generated from stored Cyber Black Sentinel records: {len(jobs)} log analysis job(s), {len(lookups)} threat lookup(s), and {len(incidents)} incident(s).",
            },
            {
                "heading": "2. Log Analysis Jobs",
                "body": [f"{j['original_filename']} ({j['detected_format']}): {j['total_events']} events, {j['anomaly_count']} anomalous, {j['rule_finding_count']} rule findings" for j in jobs[:25]] or "No log analysis jobs recorded.",
            },
            {
                "heading": "3. Threat Detection Lookups",
                "body": f"{len(lookups)} saved WHOIS/VirusTotal/AbuseIPDB lookup record(s)." if lookups else "No threat lookups recorded.",
            },
            {
                "heading": "4. Incidents",
                "body": [f"{i['incident_number']} [{i['status']}/{i['severity']}]: {i['title']}" for i in incidents[:25]] or "No matching incidents recorded.",
            },
        ]
        return ReportService.generate_and_register(
            user_id=user_id,
            report_name=report_name,
            report_category=report_category,
            source_module="automation_reports",
            sections=sections,
            access_token=access_token,
        )

    @staticmethod
    def list_reports(
        user_id: str,
        category: Optional[str] = None,
        source_module: Optional[str] = None,
        generation_type: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        sort_order: str = "desc",
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        rows = ReportRepository.list_reports(user_id, access_token=access_token)
        q = (search or "").strip().lower()
        cat = category.strip().lower().replace(" ", "_") if category else None
        gt = generation_type.strip().lower() if generation_type else None
        st = status.strip().lower() if status else None
        df = (date_from or "").strip()
        dt = (date_to or "").strip()

        out = []
        for r in rows:
            if cat and r.get("report_category") != cat:
                continue
            if source_module and r.get("source_module") != source_module:
                continue
            if gt and r.get("generation_type") != gt:
                continue
            if st and (r.get("report_status") or "").lower() != st:
                continue
            created = (r.get("created_at") or "")[:10]
            if df and created and created < df:
                continue
            if dt and created and created > dt:
                continue
            if q and q not in r.get("report_name", "").lower():
                continue
            out.append(r)

        if sort_order == "asc":
            out = sorted(out, key=lambda r: r.get("created_at", ""))
        return out

    @staticmethod
    def delete_report(
        report_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Dict[str, Any]:
        rep = ReportRepository.get_report(report_id, user_id, access_token=access_token)
        if not rep:
            return {"status": "not_found"}

        refs = ReportRepository.list_referencing_sources(report_id, user_id, access_token=access_token)
        if refs:
            return {
                "status": "referenced",
                "referencing_report_ids": [r.get("report_id") for r in refs],
            }

        ReportRepository.delete_sources_for_report(report_id, user_id, access_token=access_token)
        storage_deleted = StorageRepository.delete_report_file(
            rep["storage_path"], user_id, access_token=access_token
        )
        db_deleted = ReportRepository.delete_report(report_id, user_id, access_token=access_token) > 0
        return {
            "status": "deleted" if db_deleted else "db_delete_failed",
            "storage_deleted": storage_deleted,
            "db_deleted": db_deleted,
        }
