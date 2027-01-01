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
            if q and q not in r.get("report_name", "").lower() and q not in str(r.get("id") or "").lower():
                continue
            out.append(r)

        if sort_order == "asc":
            out = sorted(out, key=lambda r: r.get("created_at", ""))
        elif sort_order == "title_asc":
            out = sorted(out, key=lambda r: str(r.get("report_name") or "").lower())
        elif sort_order == "title_desc":
            out = sorted(out, key=lambda r: str(r.get("report_name") or "").lower(), reverse=True)
        return out

    @staticmethod
    def delete_report(
        report_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Dict[str, Any]:
        rep = ReportRepository.get_report(report_id, user_id, access_token=access_token)
        if not rep:
            return {"status": "not_found"}

        try:
            refs = ReportRepository.list_referencing_sources(report_id, user_id, access_token=access_token)
        except Exception:
            refs = []
        if refs:
            return {
                "status": "referenced",
                "referencing_report_ids": [r.get("report_id") for r in refs],
            }

        try:
            ReportRepository.delete_sources_for_report(report_id, user_id, access_token=access_token)
        except Exception:
            pass

        storage_deleted = False
        storage_path = rep.get("storage_path")
        if storage_path:
            try:
                storage_deleted = StorageRepository.delete_report_file(
                    storage_path, user_id, access_token=access_token
                )
            except Exception:
                storage_deleted = False

        try:
            db_deleted = ReportRepository.delete_report(report_id, user_id, access_token=access_token) > 0
        except Exception as exc:
            return {
                "status": "db_delete_failed",
                "storage_deleted": storage_deleted,
                "db_deleted": False,
                "error": str(exc),
            }
        return {
            "status": "deleted" if db_deleted else "db_delete_failed",
            "storage_deleted": storage_deleted,
            "db_deleted": db_deleted,
        }

    @staticmethod
    def build_custom_report_data(
        user_id: str,
        payload: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Build deterministic, deduplicated report data from selected Sentinel modules.

        Reuses existing repositories and canonical classify_persisted_event() without
        mutating source logs, findings, incidents, or Threat Intelligence records.
        """
        from datetime import datetime, timezone
        from app.services.log_service import classify_persisted_event

        sources = [str(s).strip().lower() for s in (payload.get("sources") or []) if s]
        valid_sources = {"analysed_logs", "security_findings", "incident_management"}
        selected_sources = [s for s in sources if s in valid_sources]
        if not selected_sources:
            raise ValueError("Select at least one source module (Analysed Logs, Security Findings, or Incident Management).")

        filters = payload.get("filters") if isinstance(payload.get("filters"), dict) else {}
        date_from = str(filters.get("date_from") or "").strip()
        date_to = str(filters.get("date_to") or "").strip()
        if date_from and date_to and date_from > date_to:
            raise ValueError("Invalid date range: start date cannot be after end date.")

        logset_ids = [str(i) for i in (filters.get("logset_ids") or []) if i]
        incident_ids = [str(i) for i in (filters.get("incident_ids") or []) if i]
        severities = {str(s).strip().lower() for s in (filters.get("severities") or []) if s}
        cls_filter = str(filters.get("classification") or "").strip().lower()
        if cls_filter and cls_filter not in ("suspicious", "normal"):
            raise ValueError("Classification filter must be 'Suspicious' or 'Normal'.")
        finding_source_filter = str(filters.get("finding_source") or "").strip().lower()
        inc_statuses = {str(s).strip().lower() for s in (filters.get("incident_statuses") or []) if s}
        event_type_filter = str(filters.get("event_type") or "").strip().lower()
        source_ip_filter = str(filters.get("source_ip") or "").strip().lower()
        dest_ip_filter = str(filters.get("destination_ip") or "").strip().lower()
        username_filter = str(filters.get("username") or "").strip().lower()
        hostname_filter = str(filters.get("hostname") or "").strip().lower()
        ti_status_filter = str(filters.get("ti_status") or "").strip().lower()
        template = str(payload.get("template") or "").strip().lower()
        selected_sections = [str(s).strip() for s in (payload.get("selected_sections") or []) if s]

        def _in_date(ts: Any) -> bool:
            if not date_from and not date_to:
                return True
            d = str(ts or "")[:10]
            if not d:
                return False
            if date_from and d < date_from:
                return False
            if date_to and d > date_to:
                return False
            return True

        all_jobs = LogRepository.list_jobs(user_id, access_token=access_token)
        job_by_id = {str(j["id"]): j for j in all_jobs if j.get("id")}
        target_job_ids = [jid for jid in logset_ids if jid in job_by_id] if logset_ids else list(job_by_id.keys())

        matched_events: List[Dict[str, Any]] = []
        matched_findings: List[Dict[str, Any]] = []
        matched_incidents: List[Dict[str, Any]] = []
        seen_event_ids = set()
        seen_finding_ids = set()
        seen_incident_ids = set()
        event_cls_counts = {"suspicious": 0, "normal": 0, "unprocessed": 0}
        sev_counts: Dict[str, int] = {}

        if "analysed_logs" in selected_sources or "security_findings" in selected_sources:
            for jid in target_job_ids:
                ev_list = LogRepository.list_events(jid, user_id, access_token=access_token)
                f_list = LogRepository.list_findings(jid, user_id, access_token=access_token)
                f_by_ev: Dict[str, List[Dict[str, Any]]] = {}
                for f in f_list:
                    eid = str(f.get("log_event_id") or "")
                    if eid:
                        f_by_ev.setdefault(eid, []).append(f)

                if "analysed_logs" in selected_sources:
                    for ev in ev_list:
                        eid = str(ev.get("id") or "")
                        if not eid or eid in seen_event_ids:
                            continue
                        if not _in_date(ev.get("event_timestamp") or ev.get("created_at")):
                            continue
                        canon = classify_persisted_event(ev, f_by_ev.get(eid, []))
                        c_cls = str(canon.get("classification") or "").lower()
                        c_sev = str(canon.get("severity") or "informational").lower()
                        if cls_filter and c_cls != cls_filter:
                            continue
                        if severities and c_sev not in severities:
                            continue
                        if event_type_filter and event_type_filter not in str(ev.get("event_type") or "").lower():
                            continue
                        if source_ip_filter and source_ip_filter not in str(ev.get("source_ip") or "").lower():
                            continue
                        if dest_ip_filter and dest_ip_filter not in str(ev.get("destination_ip") or "").lower():
                            continue
                        if username_filter and username_filter not in str(ev.get("username") or "").lower():
                            continue
                        if hostname_filter and hostname_filter not in str(ev.get("hostname") or "").lower():
                            continue
                        seen_event_ids.add(eid)
                        if c_cls == "suspicious":
                            event_cls_counts["suspicious"] += 1
                        elif c_cls == "normal":
                            event_cls_counts["normal"] += 1
                        else:
                            event_cls_counts["unprocessed"] += 1
                        sev_counts[c_sev] = sev_counts.get(c_sev, 0) + 1
                        norm = ev.get("normalised_event") if isinstance(ev.get("normalised_event"), dict) else {}
                        matched_events.append({
                            "id": eid,
                            "job_id": jid,
                            "logset_name": job_by_id.get(jid, {}).get("original_filename") or jid,
                            "event_timestamp": ev.get("event_timestamp"),
                            "event_id": ev.get("event_id"),
                            "event_type": ev.get("event_type"),
                            "source_ip": ev.get("source_ip"),
                            "destination_ip": ev.get("destination_ip"),
                            "username": ev.get("username"),
                            "classification": canon.get("classification"),
                            "severity": c_sev,
                            "detection_source": canon.get("detection_source"),
                            "reason": canon.get("detection_reason"),
                            "rf_score": norm.get("rf_score"),
                            "rf_tier": norm.get("rf_tier"),
                        })

                if "security_findings" in selected_sources:
                    for f in f_list:
                        fid = str(f.get("id") or "")
                        if not fid or fid in seen_finding_ids:
                            continue
                        f_sev = str(f.get("severity") or "informational").lower()
                        f_src = str(f.get("finding_source") or "").lower()
                        if severities and f_sev not in severities:
                            continue
                        if finding_source_filter and f_src != finding_source_filter:
                            continue
                        if ti_status_filter:
                            f_ev = f.get("evidence") if isinstance(f.get("evidence"), dict) else {}
                            f_ti = str(f_ev.get("threat_intelligence_status") or "unknown").lower()
                            if f_ti != ti_status_filter:
                                continue
                        if not _in_date(f.get("created_at")):
                            continue
                        seen_finding_ids.add(fid)
                        sev_counts[f_sev] = sev_counts.get(f_sev, 0) + 1
                        matched_findings.append({
                            "id": fid,
                            "job_id": jid,
                            "logset_name": job_by_id.get(jid, {}).get("original_filename") or jid,
                            "title": f.get("title"),
                            "description": f.get("description"),
                            "severity": f_sev,
                            "finding_source": f.get("finding_source"),
                            "created_at": f.get("created_at"),
                            "evidence": f.get("evidence") or {},
                        })

        if "incident_management" in selected_sources:
            all_incs = IncidentRepository.list_incidents(user_id, access_token=access_token)
            for inc in all_incs:
                iid = str(inc.get("id") or "")
                if not iid or iid in seen_incident_ids:
                    continue
                if incident_ids and iid not in incident_ids:
                    continue
                i_sev = str(inc.get("severity") or "").lower()
                i_st = str(inc.get("status") or "").lower()
                if severities and i_sev not in severities:
                    continue
                if inc_statuses and i_st not in inc_statuses:
                    continue
                if not _in_date(inc.get("created_at") or inc.get("updated_at")):
                    continue
                seen_incident_ids.add(iid)
                sev_counts[i_sev] = sev_counts.get(i_sev, 0) + 1
                notes_rows = IncidentRepository.list_evidence(iid, user_id, access_token=access_token)
                note_texts = [
                    f"{n.get('created_at', '')[:19]} — {n.get('description') or n.get('title') or ''}"
                    for n in notes_rows
                    if str(n.get("evidence_type") or "") == "note"
                ]
                matched_incidents.append({
                    "id": iid,
                    "incident_number": inc.get("incident_number") or iid[:8],
                    "title": inc.get("title"),
                    "description": inc.get("description"),
                    "status": inc.get("status"),
                    "severity": i_sev,
                    "logset_name": inc.get("logset_name") or job_by_id.get(str(inc.get("analysis_job_id") or ""), {}).get("original_filename") or "N/A",
                    "created_at": inc.get("created_at"),
                    "updated_at": inc.get("updated_at"),
                    "notes": note_texts,
                })

        total_matching = len(matched_events) + len(matched_findings) + len(matched_incidents)
        report_title = str(payload.get("report_name") or "Security Documentation Report").strip()
        report_desc = str(payload.get("description") or "").strip()
        generated_at = datetime.now(timezone.utc).isoformat()
        selected_logset_names = [
            job_by_id[jid].get("original_filename") or jid
            for jid in (logset_ids if logset_ids else target_job_ids)
            if jid in job_by_id
        ]
        source_labels = {
            "analysed_logs": "Analysed Logs",
            "security_findings": "Security Findings",
            "incident_management": "Incident Management",
        }
        readable_sources = [source_labels[s] for s in selected_sources]

        # Build dynamic PDF sections strictly for selected sources
        sections: List[Dict[str, Any]] = [
            {
                "heading": "Executive Summary & Report Scope",
                "body": [
                    f"Report Title: {report_title}",
                    f"Description: {report_desc or 'N/A'}",
                    f"Generated At (UTC): {generated_at}",
                    f"Selected Sources: {', '.join(readable_sources)}",
                    f"Date Range: {date_from or 'All'} to {date_to or 'All'} (UTC)",
                    f"Total Matching Records: {total_matching} (Analysed Events: {len(matched_events)}, Findings: {len(matched_findings)}, Incidents: {len(matched_incidents)})",
                ],
            },
            {
                "heading": "Applied Filters & Summary Statistics",
                "body": [
                    f"Classification Filter: {cls_filter.title() if cls_filter else 'All (Suspicious & Normal)'}",
                    f"Severity Filter: {', '.join(sorted(severities)) if severities else 'All'}",
                    f"Incident Status Filter: {', '.join(sorted(inc_statuses)) if inc_statuses else 'All'}",
                    f"Event Classification Counts: Suspicious={event_cls_counts['suspicious']}, Normal={event_cls_counts['normal']} (Unprocessed excluded from both: {event_cls_counts['unprocessed']})",
                    f"Severity Breakdown: {sev_counts or 'None'}",
                ],
            },
        ]

        if "analysed_logs" in selected_sources:
            ev_slice = matched_events[:250]
            ev_headers = ["#", "Timestamp", "Source IP", "Destination IP", "User", "Event", "Status", "Severity"]
            ev_rows = [
                [
                    idx + 1,
                    str(e.get("event_timestamp") or "N/A"),
                    str(e.get("source_ip") or "N/A"),
                    str(e.get("destination_ip") or "Not available"),
                    str(e.get("username") or "N/A"),
                    f"{e.get('event_id') or 'N/A'} ({e.get('event_type') or 'N/A'})",
                    str(e.get("classification") or "Unclassified"),
                    "Low"
                    if str(e.get("classification") or "").lower() == "normal"
                    else str(e.get("severity") or "low").capitalize(),
                ]
                for idx, e in enumerate(ev_slice)
            ]
            ev_lines = [
                f"[{e['classification'] or 'Unclassified'} | {e['severity'].upper()}] {e['event_timestamp'] or 'N/A'} | "
                f"Logset: {e['logset_name']} | Event: {e['event_id'] or 'N/A'} ({e['event_type'] or 'N/A'}) | "
                f"Src: {e['source_ip'] or 'N/A'} -> Dst: {e['destination_ip'] or 'Not available'} | User: {e['username'] or 'N/A'}"
                + (f" | PU-RF v1.0.0 (supp): {e['rf_score']} ({e['rf_tier']})" if e.get("rf_score") is not None else "")
                for e in ev_slice
            ]
            ev_section: Dict[str, Any] = {
                "heading": f"Detailed Analysed Log Records ({len(matched_events)})",
                "body": ev_lines or "No analysed log records matched the selected filters.",
            }
            if ev_rows:
                ev_section["table"] = {"headers": ev_headers, "rows": ev_rows}
            sections.append(ev_section)

        if "security_findings" in selected_sources:
            f_lines = [
                f"[{f['severity'].upper()} | {f['finding_source']}] {f['title']} | Logset: {f['logset_name']} | "
                f"Created: {f['created_at'] or 'N/A'} | {f['description'] or ''}"
                for f in matched_findings[:250]
            ]
            sections.append({
                "heading": f"Security Findings & Evidence ({len(matched_findings)})",
                "body": f_lines or "No security findings matched the selected filters.",
            })

        if "incident_management" in selected_sources:
            inc_lines = []
            for i in matched_incidents[:100]:
                inc_lines.append(
                    f"{i['incident_number']} [{str(i['status']).upper()} | {i['severity'].upper()}] {i['title']} | "
                    f"Logset: {i['logset_name']} | Created: {i['created_at'] or 'N/A'} | Desc: {i['description'] or 'N/A'}"
                )
                for nt in i["notes"][:10]:
                    inc_lines.append(f"  Note: {nt}")
            sections.append({
                "heading": f"Incident Investigation Details ({len(matched_incidents)})",
                "body": inc_lines or "No incidents matched the selected filters.",
            })

        sections.append({
            "heading": "Conclusion",
            "body": (
                "Report generated strictly from persisted Cyber Black Sentinel records matching the "
                "selected sources and filters. ML ranking outputs remain separate from final detection "
                "classifications, and Threat Intelligence statuses remain independent."
            ),
        })

        # Apply optional section selection filter while preserving Executive Summary & Conclusion
        if selected_sections:
            sel_low = {s.lower() for s in selected_sections}
            filtered_secs = [
                sec
                for sec in sections
                if any(tok in sec["heading"].lower() for tok in sel_low)
                or sec["heading"].startswith("Executive Summary")
                or sec["heading"] == "Conclusion"
            ]
            if filtered_secs:
                sections = filtered_secs

        return {
            "report_name": report_title,
            "description": report_desc,
            "template": template or (
                "combined_soc_report"
                if len(selected_sources) > 1
                else f"{selected_sources[0]}_report"
            ),
            "selected_sections": selected_sections,
            "selected_sources": selected_sources,
            "readable_sources": readable_sources,
            "selected_logsets": selected_logset_names[:50],
            "selected_incident_ids": [i["id"] for i in matched_incidents],
            "filters": {
                "date_from": date_from or None,
                "date_to": date_to or None,
                "classification": cls_filter or None,
                "severities": sorted(severities),
                "finding_source": finding_source_filter or None,
                "incident_statuses": sorted(inc_statuses),
                "event_type": event_type_filter or None,
                "source_ip": source_ip_filter or None,
                "destination_ip": dest_ip_filter or None,
                "username": username_filter or None,
                "hostname": hostname_filter or None,
                "ti_status": ti_status_filter or None,
                "logset_ids": logset_ids,
                "incident_ids": incident_ids,
            },
            "matching_counts": {
                "total": total_matching,
                "analysed_logs": len(matched_events),
                "security_findings": len(matched_findings),
                "incident_management": len(matched_incidents),
                "suspicious_events": event_cls_counts["suspicious"],
                "normal_events": event_cls_counts["normal"],
                "unprocessed_events": event_cls_counts["unprocessed"],
            },
            "severity_counts": sev_counts,
            "sections": sections,
            "expected_section_headings": [s["heading"] for s in sections],
            "generated_at": generated_at,
        }

    @staticmethod
    def generate_custom_report(
        user_id: str,
        payload: Dict[str, Any],
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Generate & persist a frozen Documentation PDF report snapshot."""
        data = ReportService.build_custom_report_data(user_id, payload, access_token=access_token)
        if data["matching_counts"]["total"] == 0:
            raise ValueError("No records match the selected sources and filters. Empty reports cannot be generated.")

        src_refs: List[Dict[str, Any]] = []
        for jname in data["selected_logsets"][:50]:
            src_refs.append({
                "source_module": "analysed_logs",
                "source_document_name": jname,
            })
        for iid in data["selected_incident_ids"][:50]:
            src_refs.append({
                "source_module": "incident_management",
                "source_record_id": iid,
                "source_document_name": f"Incident {iid[:8]}",
            })

        primary_source = data["selected_sources"][0] if len(data["selected_sources"]) == 1 else "multi_source"
        report_cat = primary_source if primary_source in SUPPORTED_REPORT_CATEGORIES else "consolidated_summary"
        report = ReportService.generate_and_register(
            user_id=user_id,
            report_name=data["report_name"],
            report_category=report_cat,
            source_module=primary_source,
            sections=data["sections"],
            source_references=src_refs,
            access_token=access_token,
        )

        # Persist frozen snapshot inside existing JSONB metadata/summary columns (zero DB migration)
        updated_meta = {
            **(report.get("metadata") or {}),
            "description": data["description"],
            "template": data["template"],
            "selected_sections": data["selected_sections"],
            "selected_sources": data["selected_sources"],
            "readable_sources": data["readable_sources"],
            "selected_logsets": data["selected_logsets"],
            "filters": data["filters"],
            "matching_counts": data["matching_counts"],
            "severity_counts": data["severity_counts"],
            "sections_snapshot": data["sections"],
            "generated_at_utc": data["generated_at"],
        }
        updated_summary = {
            **(report.get("summary") or {}),
            "matching_counts": data["matching_counts"],
            "template": data["template"],
            "date_range": f"{data['filters']['date_from'] or 'All'} to {data['filters']['date_to'] or 'All'}",
            "sources": data["readable_sources"],
        }
        saved = ReportRepository.update_report(
            report["id"],
            user_id,
            {"metadata": updated_meta, "summary": updated_summary},
            access_token=access_token,
        )
        return saved or {**report, "metadata": updated_meta, "summary": updated_summary}

    @staticmethod
    def list_history(
        user_id: str,
        search: Optional[str] = None,
        activity_type: Optional[str] = None,
        source_module: Optional[str] = None,
        status: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Return truthful document lifecycle activities derived from persisted security_reports."""
        rows = ReportRepository.list_reports(user_id, access_token=access_token)
        q = (search or "").strip().lower()
        act_f = (activity_type or "").strip().lower()
        st_f = (status or "").strip().lower()
        df = (date_from or "").strip()
        dt = (date_to or "").strip()

        activities: List[Dict[str, Any]] = []
        for r in rows:
            meta = r.get("metadata") if isinstance(r.get("metadata"), dict) else {}
            r_status = str(r.get("report_status") or "available").lower()
            is_failed = r_status in ("failed", "error")
            act_type = "generation_failed" if is_failed else "generation_completed"
            display_status = "Failed" if is_failed else "Completed"
            src_mod = str(r.get("source_module") or "custom")
            readable_sources = meta.get("readable_sources") or [src_mod]
            created = str(r.get("created_at") or "")
            d_only = created[:10]

            if q and q not in str(r.get("report_name") or "").lower() and q not in str(r.get("id") or "").lower():
                continue
            if act_f and act_type != act_f:
                continue
            if source_module and source_module not in (meta.get("selected_sources") or [src_mod]):
                continue
            if st_f and display_status.lower() != st_f:
                continue
            if df and d_only and d_only < df:
                continue
            if dt and d_only and d_only > dt:
                continue

            activities.append({
                "activity_id": f"act-{str(r.get('id'))[:8]}",
                "report_id": r.get("id"),
                "document_title": r.get("report_name"),
                "activity_type": act_type,
                "activity_label": "Generation Failed" if is_failed else "Generation Completed",
                "source_modules": readable_sources,
                "selected_logsets": meta.get("selected_logsets") or [],
                "filters": meta.get("filters") or {},
                "initiated_at": created,
                "completed_at": meta.get("generated_at_utc") or created,
                "status": display_status,
                "failure_reason": meta.get("error") if is_failed else None,
            })

        return activities
