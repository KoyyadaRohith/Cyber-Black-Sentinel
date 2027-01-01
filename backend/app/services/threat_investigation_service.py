"""Threat Detection backend service aligned with 3-table design (whois, virustotal, abuseipdb)."""

from typing import Any, Dict, List, Optional
import uuid

from app.integrations.abuseipdb_client import AbuseIPDBClient
from app.integrations.virustotal_client import VirusTotalClient
from app.integrations.whois_rdap_client import WhoisRdapClient
from app.repositories.base import utc_now_iso
from app.repositories.threat_repository import ThreatRepository
from app.services.pdf_service import PDFService
from app.services.report_service import ReportService
from app.utils.validators import APPROVED_THREAT_TOOLS, extract_iocs_from_text, validate_ioc


class ThreatInvestigationService:
    """Manages Threat Detection investigations for whois, virustotal, and abuseipdb only."""

    @staticmethod
    def create_investigation(
        user_id: str,
        indicators: List[Dict[str, Any]],
        source_module: str = "manual",
        title: str = "Threat Investigation",
        source_analysis_job_id: Optional[str] = None,
        provider_results: Optional[Dict[str, Dict[str, Any]]] = None,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not indicators:
            raise ValueError("At least one indicator is required.")

        src_mod = source_module.lower().replace(" ", "_")
        if src_mod not in ("log_analysis", "decode", "manual", "pdf_import"):
            src_mod = "manual"

        validated: List[Dict[str, str]] = []
        seen = set()
        for item in indicators:
            val = item.get("value", "") if isinstance(item, dict) else str(item)
            declared = item.get("type") if isinstance(item, dict) else None
            ok, detected_type, err = validate_ioc(val, declared)
            if not ok or detected_type is None:
                raise ValueError(err)
            norm = val.strip().lower() if detected_type in ("domain", "hash") else val.strip()
            if (detected_type, norm) in seen:
                continue
            seen.add((detected_type, norm))
            validated.append({"type": detected_type, "value": val.strip(), "normalized": norm})

        investigation_id = str(uuid.uuid4())
        now = utc_now_iso()

        investigation = ThreatRepository.create_investigation(
            {
                "id": investigation_id,
                "user_id": user_id,
                "title": title,
                "source_module": src_mod,
                "source_analysis_job_id": source_analysis_job_id,
                "investigation_status": "pending",
            },
            access_token=access_token,
        )

        indicator_rows = [
            {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "investigation_id": investigation_id,
                "indicator_type": ioc["type"],
                "indicator_value": ioc["value"],
                "normalized_value": ioc["normalized"],
                "validation_status": "valid",
            }
            for ioc in validated
        ]
        saved_indicators = ThreatRepository.insert_indicators(indicator_rows, access_token=access_token)

        lookup_rows: List[Dict[str, Any]] = []
        for ind in saved_indicators:
            for tool in APPROVED_THREAT_TOOLS:
                if tool == "abuseipdb" and ind["indicator_type"] != "ip":
                    lookup_rows.append(
                        {
                            "user_id": user_id,
                            "investigation_id": investigation_id,
                            "indicator_id": ind["id"],
                            "tool_name": tool,
                            "lookup_status": "not_queried",
                            "result_data": {"note": "AbuseIPDB supports IP addresses only."},
                            "source_timestamp": None,
                            "lookup_timestamp": now,
                            "error_message": None,
                        }
                    )
                    continue

                injected = (provider_results or {}).get(tool, {})
                status = str(injected.get("status", "pending")).lower()
                if status not in ("pending", "completed", "partial", "failed", "not_queried"):
                    status = "pending"

                lookup_rows.append(
                    {
                        "user_id": user_id,
                        "investigation_id": investigation_id,
                        "indicator_id": ind["id"],
                        "tool_name": tool,
                        "lookup_status": status,
                        "result_data": injected.get("data", {"note": "Live external lookup deferred to Phase 6."}),
                        "source_timestamp": injected.get("source_timestamp"),
                        "lookup_timestamp": now,
                        "error_message": injected.get("error"),
                    }
                )

        saved_lookups = ThreatRepository.insert_lookups(lookup_rows, access_token=access_token)
        return {
            "investigation_id": investigation_id,
            "investigation": investigation,
            "indicators": saved_indicators,
            "tools": list(APPROVED_THREAT_TOOLS),
            "lookups": saved_lookups,
        }

    @staticmethod
    def get_separate_results(
        investigation_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        inv = ThreatRepository.get_investigation(investigation_id, user_id, access_token=access_token)
        if not inv:
            return None
        rows = ThreatRepository.list_by_investigation(
            investigation_id, user_id, access_token=access_token
        )
        indicators = ThreatRepository.list_indicators(
            investigation_id, user_id, access_token=access_token
        )
        by_tool = {tool: [r for r in rows if r["tool_name"] == tool] for tool in APPROVED_THREAT_TOOLS}
        return {
            "investigation_id": investigation_id,
            "investigation": inv,
            "indicators": indicators,
            "whois": by_tool["whois"],
            "virustotal": by_tool["virustotal"],
            "abuseipdb": by_tool["abuseipdb"],
        }

    @staticmethod
    def get_consolidated_summary(
        investigation_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """Build consolidated summary strictly from saved lookup records without extra API calls."""
        inv = ThreatRepository.get_investigation(investigation_id, user_id, access_token=access_token)
        if not inv:
            return None
        rows = ThreatRepository.list_by_investigation(
            investigation_id, user_id, access_token=access_token
        )
        indicators = ThreatRepository.list_indicators(
            investigation_id, user_id, access_token=access_token
        )

        statuses = {tool: set() for tool in APPROVED_THREAT_TOOLS}
        failures = []
        for r in rows:
            statuses[r["tool_name"]].add(r["lookup_status"])
            if r["lookup_status"] == "failed":
                failures.append(f"{r['tool_name']} ({r['indicator_id']}): {r.get('error_message') or 'failed'}")

        return {
            "investigation_id": investigation_id,
            "submitted_indicators": [
                {"id": i["id"], "type": i["indicator_type"], "value": i["indicator_value"]}
                for i in indicators
            ],
            "tool_statuses": {k: sorted(v) for k, v in statuses.items()},
            "unavailable_or_failed": failures,
            "reused_saved_lookups": True,
            "results_by_tool": {
                tool: [r for r in rows if r["tool_name"] == tool]
                for tool in APPROVED_THREAT_TOOLS
            },
        }

    @staticmethod
    def list_investigations_enriched(
        user_id: str,
        filters: Optional[Dict[str, str]] = None,
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        f = filters or {}
        search = (f.get("search") or "").strip().lower()
        ind_type_filter = (f.get("indicator_type") or "").strip().lower()
        status_filter = (f.get("status") or "").strip().lower()
        date_from = (f.get("date_from") or "").strip()
        date_to = (f.get("date_to") or "").strip()

        invs = ThreatRepository.list_investigations(user_id, access_token=access_token)
        all_inds = ThreatRepository.list_all_user_indicators(user_id, access_token=access_token)
        all_lookups = ThreatRepository.list_all_user_lookups(user_id, access_token=access_token)

        inds_by_inv: Dict[str, List[Dict[str, Any]]] = {}
        for ind in all_inds:
            inds_by_inv.setdefault(ind["investigation_id"], []).append(ind)

        lookups_by_inv: Dict[str, List[Dict[str, Any]]] = {}
        for lk in all_lookups:
            lookups_by_inv.setdefault(lk["investigation_id"], []).append(lk)

        enriched: List[Dict[str, Any]] = []
        for inv in invs:
            inv_id = inv["id"]
            inds = inds_by_inv.get(inv_id, [])
            lks = lookups_by_inv.get(inv_id, [])

            if ind_type_filter and not any(
                (i.get("indicator_type") or "").lower() == ind_type_filter for i in inds
            ):
                continue

            if status_filter and (inv.get("investigation_status") or "").lower() != status_filter:
                continue

            created = (inv.get("created_at") or "")[:10]
            if date_from and created and created < date_from:
                continue
            if date_to and created and created > date_to:
                continue

            if search:
                haystack = " ".join(
                    [inv.get("title") or "", inv.get("source_module") or ""]
                    + [i.get("indicator_value") or "" for i in inds]
                ).lower()
                if search not in haystack:
                    continue

            completed_cnt = sum(1 for l in lks if l.get("lookup_status") == "completed")
            pending_cnt = sum(1 for l in lks if l.get("lookup_status") == "pending")
            failed_cnt = sum(1 for l in lks if l.get("lookup_status") == "failed")
            not_queried_cnt = sum(1 for l in lks if l.get("lookup_status") == "not_queried")

            summary_text = (
                f"{completed_cnt} completed, {pending_cnt} pending, {failed_cnt} failed, {not_queried_cnt} N/A"
                if lks
                else "No lookups recorded"
            )

            enriched.append(
                {
                    **inv,
                    "indicators": inds,
                    "indicator_count": len(inds),
                    "primary_indicator": inds[0]["indicator_value"] if inds else "—",
                    "primary_type": inds[0]["indicator_type"] if inds else "—",
                    "result_summary": summary_text,
                }
            )

        return enriched

    @staticmethod
    def _recompute_investigation_status(lookups: List[Dict[str, Any]]) -> str:
        applicable = [l for l in lookups if l.get("lookup_status") != "not_queried"]
        if not applicable:
            return "pending"
        statuses = {l.get("lookup_status") for l in applicable}
        if statuses == {"completed"}:
            return "completed"
        if statuses == {"failed"}:
            return "failed"
        if "completed" in statuses:
            return "partial"
        if "failed" in statuses and "pending" in statuses:
            return "partial"
        return "pending"

    @staticmethod
    def _execute_tool_on_lookups(
        investigation_id: str,
        tool_name: str,
        user_id: str,
        indicators: List[Dict[str, Any]],
        lookups: List[Dict[str, Any]],
        access_token: Optional[str] = None,
    ) -> None:
        now = utc_now_iso()
        ind_by_id = {i["id"]: i for i in indicators}

        for lk in lookups:
            if lk.get("tool_name") != tool_name:
                continue
            ind = ind_by_id.get(lk.get("indicator_id"), {})
            ind_type = (ind.get("indicator_type") or "").lower()
            ind_value = ind.get("indicator_value") or ""

            if tool_name == "abuseipdb" and ind_type != "ip":
                ThreatRepository.update_lookup(
                    lk["id"],
                    user_id,
                    {
                        "lookup_status": "not_queried",
                        "result_data": {
                            "source": "AbuseIPDB API v2",
                            "note": "AbuseIPDB supports IPv4 and IPv6 addresses only.",
                        },
                        "lookup_timestamp": now,
                        "error_message": None,
                    },
                    access_token=access_token,
                )
                continue

            if lk.get("lookup_status") == "completed":
                continue

            try:
                if tool_name == "virustotal":
                    res = VirusTotalClient.lookup(ind_type, ind_value)
                elif tool_name == "abuseipdb":
                    res = AbuseIPDBClient.lookup(ind_type, ind_value)
                elif tool_name == "whois":
                    res = WhoisRdapClient.lookup(ind_type, ind_value)
                else:
                    res = {
                        "status": "failed",
                        "data": {},
                        "source_timestamp": None,
                        "error": f"Unsupported provider '{tool_name}'.",
                    }
            except Exception as exc:
                res = {
                    "status": "failed",
                    "data": {"provider": tool_name},
                    "source_timestamp": None,
                    "error": f"Unexpected {tool_name} lookup error: {type(exc).__name__}.",
                }

            status = str(res.get("status", "failed")).lower()
            if status not in ("pending", "completed", "partial", "failed", "not_queried"):
                status = "failed"

            ThreatRepository.update_lookup(
                lk["id"],
                user_id,
                {
                    "lookup_status": status,
                    "result_data": res.get("data") or {},
                    "source_timestamp": res.get("source_timestamp"),
                    "lookup_timestamp": utc_now_iso(),
                    "error_message": res.get("error"),
                },
                access_token=access_token,
            )

    @staticmethod
    def run_tool(
        investigation_id: str,
        tool_name: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        tool = (tool_name or "").strip().lower()
        if tool not in APPROVED_THREAT_TOOLS:
            raise ValueError(f"Unsupported tool '{tool_name}'. Allowed: {', '.join(APPROVED_THREAT_TOOLS)}.")

        inv = ThreatRepository.get_investigation(investigation_id, user_id, access_token=access_token)
        if not inv:
            return None

        indicators = ThreatRepository.list_indicators(investigation_id, user_id, access_token=access_token)
        lookups = ThreatRepository.list_by_investigation(investigation_id, user_id, access_token=access_token)
        ThreatInvestigationService._execute_tool_on_lookups(
            investigation_id, tool, user_id, indicators, lookups, access_token=access_token
        )
        updated_lookups = ThreatRepository.list_by_investigation(investigation_id, user_id, access_token=access_token)
        new_status = ThreatInvestigationService._recompute_investigation_status(updated_lookups)
        ThreatRepository.update_investigation(
            investigation_id,
            user_id,
            {"investigation_status": new_status, "updated_at": utc_now_iso()},
            access_token=access_token,
        )
        return ThreatInvestigationService.get_separate_results(
            investigation_id, user_id, access_token=access_token
        )

    @staticmethod
    def run_overall(
        investigation_id: str,
        user_id: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        inv = ThreatRepository.get_investigation(investigation_id, user_id, access_token=access_token)
        if not inv:
            return None

        indicators = ThreatRepository.list_indicators(investigation_id, user_id, access_token=access_token)
        lookups = ThreatRepository.list_by_investigation(investigation_id, user_id, access_token=access_token)
        for tool in APPROVED_THREAT_TOOLS:
            ThreatInvestigationService._execute_tool_on_lookups(
                investigation_id, tool, user_id, indicators, lookups, access_token=access_token
            )
        updated_lookups = ThreatRepository.list_by_investigation(investigation_id, user_id, access_token=access_token)
        new_status = ThreatInvestigationService._recompute_investigation_status(updated_lookups)
        now = utc_now_iso()
        summary_obj = {
            "status": new_status,
            "total_lookups": len(updated_lookups),
            "completed_lookups": sum(1 for l in updated_lookups if l.get("lookup_status") == "completed"),
            "pending_lookups": sum(1 for l in updated_lookups if l.get("lookup_status") == "pending"),
            "failed_lookups": sum(1 for l in updated_lookups if l.get("lookup_status") == "failed"),
            "not_queried_lookups": sum(1 for l in updated_lookups if l.get("lookup_status") == "not_queried"),
            "evaluated_at": now,
        }
        ThreatRepository.update_investigation(
            investigation_id,
            user_id,
            {
                "investigation_status": new_status,
                "overall_summary": summary_obj,
                "updated_at": now,
                "completed_at": now if new_status == "completed" else None,
            },
            access_token=access_token,
        )
        return ThreatInvestigationService.get_consolidated_summary(
            investigation_id, user_id, access_token=access_token
        )

    @staticmethod
    def import_pdf_indicators(pdf_bytes: bytes, filename: str) -> Dict[str, Any]:
        extracted = PDFService.extract_text_from_pdf(pdf_bytes, filename=filename)
        if not extracted.get("readable"):
            return {
                "filename": filename,
                "readable": False,
                "page_count": extracted.get("page_count", 0),
                "warning": extracted.get("warning"),
                "summary": {
                    "documents_processed": 1,
                    "indicators_discovered": 0,
                    "valid_indicators": 0,
                    "invalid_values": 0,
                    "duplicate_indicators": 0,
                },
                "indicators": [],
            }

        raw_iocs = extract_iocs_from_text(extracted.get("text", ""))
        candidates: List[tuple] = []
        for ip in raw_iocs.get("ips", []):
            candidates.append(("ip", ip))
        for dom in raw_iocs.get("domains", []):
            candidates.append(("domain", dom))
        for url in raw_iocs.get("urls", []):
            candidates.append(("url", url))
        for h in raw_iocs.get("hashes", []):
            candidates.append(("hash", h))

        seen = set()
        valid_list: List[Dict[str, str]] = []
        invalid_count = 0
        duplicate_count = 0

        for declared_type, val in candidates:
            ok, detected_type, _ = validate_ioc(val, declared_type)
            if not ok or not detected_type:
                invalid_count += 1
                continue
            norm = val.strip().lower() if detected_type in ("domain", "hash") else val.strip()
            key = (detected_type, norm)
            if key in seen:
                duplicate_count += 1
                continue
            seen.add(key)
            valid_list.append({"type": detected_type, "value": val.strip(), "normalized": norm})

        return {
            "filename": filename,
            "readable": True,
            "page_count": extracted.get("page_count", 0),
            "warning": extracted.get("warning"),
            "summary": {
                "documents_processed": 1,
                "indicators_discovered": len(candidates),
                "valid_indicators": len(valid_list),
                "invalid_values": invalid_count,
                "duplicate_indicators": duplicate_count,
            },
            "indicators": valid_list,
        }

    @staticmethod
    def generate_investigation_pdf(
        investigation_id: str,
        user_id: str,
        report_type: str,
        access_token: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        sep = ThreatInvestigationService.get_separate_results(
            investigation_id, user_id, access_token=access_token
        )
        if not sep:
            return None

        inv = sep["investigation"]
        indicators = sep["indicators"]
        ind_map = {i["id"]: i for i in indicators}

        def format_tool_lines(tool_key: str) -> List[str]:
            rows = sep.get(tool_key, [])
            if not rows:
                return ["No lookup records stored for this provider."]
            lines = []
            for r in rows:
                ind = ind_map.get(r.get("indicator_id"), {})
                val = ind.get("indicator_value", r.get("indicator_id"))
                status = r.get("lookup_status", "pending")
                ts = r.get("lookup_timestamp") or "—"
                data_preview = str(r.get("result_data") or {})[:240]
                err = f" | Error: {r['error_message']}" if r.get("error_message") else ""
                lines.append(f"{val} [{status}] (At: {ts}) -> {data_preview}{err}")
            return lines

        rt = (report_type or "Overall Investigation PDF").strip()
        overview_lines = [
            f"Investigation ID: {inv['id']}",
            f"Title: {inv.get('title', 'Threat Investigation')}",
            f"Source Module: {inv.get('source_module', 'manual')}",
            f"Status: {inv.get('investigation_status', 'pending')}",
            f"Created At: {inv.get('created_at', '—')}",
            f"Indicators ({len(indicators)}): "
            + (", ".join(f"{i['indicator_value']} ({i['indicator_type']})" for i in indicators) or "None"),
        ]

        sections: List[Dict[str, Any]] = [{"heading": "Investigation Overview", "body": overview_lines}]
        if rt == "WHOIS PDF":
            sections.append({"heading": "WHOIS Provider Results", "body": format_tool_lines("whois")})
        elif rt == "VirusTotal PDF":
            sections.append({"heading": "VirusTotal Provider Results", "body": format_tool_lines("virustotal")})
        elif rt == "AbuseIPDB PDF":
            sections.append({"heading": "AbuseIPDB Provider Results", "body": format_tool_lines("abuseipdb")})
        elif rt == "Combined Three-Tool PDF":
            sections.append({"heading": "WHOIS Provider Results", "body": format_tool_lines("whois")})
            sections.append({"heading": "VirusTotal Provider Results", "body": format_tool_lines("virustotal")})
            sections.append({"heading": "AbuseIPDB Provider Results", "body": format_tool_lines("abuseipdb")})
        else:
            rt = "Overall Investigation PDF"
            sections.append({"heading": "WHOIS Provider Results", "body": format_tool_lines("whois")})
            sections.append({"heading": "VirusTotal Provider Results", "body": format_tool_lines("virustotal")})
            sections.append({"heading": "AbuseIPDB Provider Results", "body": format_tool_lines("abuseipdb")})
            summary = ThreatInvestigationService.get_consolidated_summary(
                investigation_id, user_id, access_token=access_token
            )
            sections.append(
                {
                    "heading": "Evidence-Based Summary",
                    "body": [
                        f"Tool Statuses: {summary.get('tool_statuses', {})}",
                        f"Unavailable or Failed: {', '.join(summary.get('unavailable_or_failed') or []) or 'None'}",
                        f"Reused Saved Lookups: {summary.get('reused_saved_lookups', True)}",
                    ],
                }
            )

        report_name = f"{rt} - {inv.get('title', 'Threat Investigation')}"
        return ReportService.generate_and_register(
            user_id=user_id,
            report_name=report_name,
            report_category="threat_detection",
            source_module="threat_detection",
            sections=sections,
            source_references=[investigation_id],
            access_token=access_token,
        )
