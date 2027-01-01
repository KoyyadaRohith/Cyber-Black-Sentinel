"""Transparent, explainable combined assessment for VirusTotal + AbuseIPDB (LogX exact port)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class AssessmentThresholds:
    vt_high_malicious: int = 3
    vt_suspicious_malicious: int = 1
    vt_low_suspicious: int = 1
    abuse_high_confidence: int = 75
    abuse_suspicious_confidence: int = 25
    abuse_suspicious_reports: int = 5
    abuse_low_confidence: int = 1
    abuse_low_reports: int = 1


DEFAULT_THRESHOLDS = AssessmentThresholds()

VERDICT_RISK_MAP: dict[str, str] = {
    "HIGHLY SUSPICIOUS": "High",
    "SUSPICIOUS": "Medium",
    "LOW RISK INDICATORS": "Low",
    "NO KNOWN MALICIOUS INDICATORS": "Low",
    "PARTIAL INTELLIGENCE": "Unknown",
    "INSUFFICIENT DATA": "Unknown",
    "NOT ASSESSED": "Unknown",
}


def _is_provider_available(result: dict[str, Any] | None) -> bool:
    if not isinstance(result, dict):
        return False
    return result.get("status") in ("COMPLETED", "NOT_FOUND")


def build_combined_assessment(
    virustotal: dict[str, Any],
    abuseipdb: dict[str, Any],
    thresholds: AssessmentThresholds = DEFAULT_THRESHOLDS,
) -> tuple[str, dict[str, Any]]:
    """Combine VirusTotal and AbuseIPDB findings without averaging scores."""
    vt_ok = _is_provider_available(virustotal)
    ab_ok = _is_provider_available(abuseipdb)

    evidence: list[str] = []
    limitations: list[str] = []

    vt_mal = virustotal.get("malicious") if vt_ok else None
    vt_susp = virustotal.get("suspicious") if vt_ok else None
    ab_conf = abuseipdb.get("abuse_confidence_score") if ab_ok else None
    ab_reports = abuseipdb.get("total_reports") if ab_ok else None

    if vt_ok:
        if virustotal.get("status") == "NOT_FOUND":
            evidence.append("VirusTotal: IP address has no prior record in VirusTotal.")
        else:
            evidence.append(
                f"VirusTotal: {vt_mal if vt_mal is not None else 'N/A'} malicious, "
                f"{vt_susp if vt_susp is not None else 'N/A'} suspicious detections"
                + (f" (ASN {virustotal['asn']})" if virustotal.get("asn") else "")
                + "."
            )
    else:
        limitations.append(
            f"VirusTotal unavailable: {virustotal.get('error') or virustotal.get('status') or 'No response'}."
        )

    if ab_ok:
        if abuseipdb.get("status") == "NOT_FOUND":
            evidence.append("AbuseIPDB: No abuse record found.")
        else:
            evidence.append(
                f"AbuseIPDB: Confidence score {ab_conf if ab_conf is not None else 'N/A'}% "
                f"across {ab_reports if ab_reports is not None else 'N/A'} report(s)"
                + (f" (ISP: {abuseipdb['isp']})" if abuseipdb.get("isp") else "")
                + "."
            )
    else:
        limitations.append(
            f"AbuseIPDB unavailable: {abuseipdb.get('error') or abuseipdb.get('status') or 'No response'}."
        )

    if not vt_ok and not ab_ok:
        limitations.append(
            "Both external Threat Intelligence providers were unavailable; no reputation conclusion can be drawn."
        )
        return "FAILED", {
            "verdict": "INSUFFICIENT DATA",
            "risk_level": "Unknown",
            "evidence": evidence,
            "limitations": limitations,
        }

    vt_mal_n = int(vt_mal) if isinstance(vt_mal, (int, float)) else 0
    vt_susp_n = int(vt_susp) if isinstance(vt_susp, (int, float)) else 0
    ab_conf_n = int(ab_conf) if isinstance(ab_conf, (int, float)) else 0
    ab_rep_n = int(ab_reports) if isinstance(ab_reports, (int, float)) else 0

    lookup_status = "COMPLETED" if (vt_ok and ab_ok) else "PARTIAL"

    if (
        vt_mal_n >= thresholds.vt_high_malicious
        or ab_conf_n >= thresholds.abuse_high_confidence
        or (vt_mal_n >= thresholds.vt_suspicious_malicious and ab_conf_n >= thresholds.abuse_suspicious_confidence)
    ):
        verdict = "HIGHLY SUSPICIOUS"
    elif (
        vt_mal_n >= thresholds.vt_suspicious_malicious
        or vt_susp_n >= 2
        or ab_conf_n >= thresholds.abuse_suspicious_confidence
        or ab_rep_n >= thresholds.abuse_suspicious_reports
    ):
        verdict = "SUSPICIOUS"
    elif (
        vt_susp_n >= thresholds.vt_low_suspicious
        or ab_conf_n >= thresholds.abuse_low_confidence
        or ab_rep_n >= thresholds.abuse_low_reports
    ):
        verdict = "LOW RISK INDICATORS"
    elif vt_ok and ab_ok:
        verdict = "NO KNOWN MALICIOUS INDICATORS"
        limitations.append(
            "Absence of known malicious indicators in VirusTotal and AbuseIPDB does not guarantee the IP is benign."
        )
    else:
        verdict = "PARTIAL INTELLIGENCE"
        limitations.append(
            "Only one Threat Intelligence provider responded; absence of findings in one provider is not conclusive."
        )

    limitations.append(
        "External Threat Intelligence is separate from ML behavioral anomaly scores and does not replace analyst verification."
    )

    return lookup_status, {
        "verdict": verdict,
        "risk_level": VERDICT_RISK_MAP.get(verdict, "Unknown"),
        "evidence": evidence,
        "limitations": limitations,
    }


def _is_stale_iso(iso_ts: str | None, max_age_days: int) -> bool:
    if not iso_ts:
        return False
    from datetime import datetime, timezone

    try:
        dt = datetime.fromisoformat(str(iso_ts).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        age_days = (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0
        return age_days > max_age_days
    except ValueError:
        return False


def compute_threat_intel_status(
    virustotal: dict[str, Any] | None,
    abuseipdb: dict[str, Any] | None,
    *,
    abuse_high_threshold: int = 75,
    abuse_medium_threshold: int = 25,
    vt_high_ratio: float = 0.10,
    vt_max_stale_days: int = 90,
) -> dict[str, Any]:
    """Compute a separate Threat Intelligence Status (HIGH, MEDIUM, LOW, or UNKNOWN).

    - Sentinel aggregation policy, independent of ML detection classification.
    - Excludes VirusTotal timeout counts from engine denominator.
    - Never labels an IP LOW when one provider is unavailable or stale.
    """
    vt = virustotal if isinstance(virustotal, dict) else {}
    ab = abuseipdb if isinstance(abuseipdb, dict) else {}
    vt_ok = _is_provider_available(vt)
    ab_ok = _is_provider_available(ab)

    vt_mal = int(vt["malicious"]) if vt_ok and isinstance(vt.get("malicious"), (int, float)) else 0
    vt_susp = int(vt["suspicious"]) if vt_ok and isinstance(vt.get("suspicious"), (int, float)) else 0
    vt_harm = int(vt["harmless"]) if vt_ok and isinstance(vt.get("harmless"), (int, float)) else 0
    vt_undet = int(vt["undetected"]) if vt_ok and isinstance(vt.get("undetected"), (int, float)) else 0
    vt_total_engines = vt_mal + vt_susp + vt_harm + vt_undet  # timeouts excluded
    vt_ratio = (vt_mal / vt_total_engines) if vt_total_engines > 0 else 0.0
    vt_stale = vt_ok and _is_stale_iso(vt.get("last_analysis_date"), vt_max_stale_days)

    ab_conf = int(ab["abuse_confidence_score"]) if ab_ok and isinstance(ab.get("abuse_confidence_score"), (int, float)) else None
    ab_reports = int(ab["total_reports"]) if ab_ok and isinstance(ab.get("total_reports"), (int, float)) else None

    if ab_conf is not None and ab_conf >= abuse_high_threshold:
        status = "HIGH"
        reason = f"AbuseIPDB confidence score {ab_conf}% meets HIGH threshold (>={abuse_high_threshold}%)."
    elif vt_ok and vt_total_engines > 0 and vt_ratio >= vt_high_ratio:
        status = "HIGH"
        reason = f"VirusTotal malicious ratio {vt_mal}/{vt_total_engines} ({vt_ratio*100:.1f}%) meets HIGH threshold (>={vt_high_ratio*100:.0f}%)."
    elif ab_conf is not None and abuse_medium_threshold <= ab_conf < abuse_high_threshold:
        status = "MEDIUM"
        reason = f"AbuseIPDB confidence score {ab_conf}% is in MEDIUM range ({abuse_medium_threshold}-{abuse_high_threshold-1}%)."
    elif vt_ok and (vt_mal > 0 or vt_susp > 0):
        status = "MEDIUM"
        reason = f"VirusTotal reported {vt_mal} malicious and {vt_susp} suspicious engine detection(s)."
    elif vt_ok and ab_ok and not vt_stale and (ab_conf is None or ab_conf < abuse_medium_threshold) and vt_mal == 0 and vt_susp == 0:
        status = "LOW"
        reason = "Both providers returned recent valid results with no high/medium malicious indicators (not proof that the IP is safe)."
    else:
        status = "UNKNOWN"
        if not vt_ok and not ab_ok:
            reason = "Both VirusTotal and AbuseIPDB are unavailable or failed."
        elif vt_stale:
            reason = f"VirusTotal last analysis is stale (> {vt_max_stale_days} days old)."
        else:
            missing = "VirusTotal" if not vt_ok else "AbuseIPDB"
            reason = f"{missing} is unavailable; missing provider data cannot be treated as LOW risk."

    return {
        "threat_intelligence_status": status,
        "reason": reason,
        "vt_malicious": vt_mal if vt_ok else None,
        "vt_suspicious": vt_susp if vt_ok else None,
        "vt_total_engines": vt_total_engines if vt_ok else None,
        "vt_malicious_ratio": round(vt_ratio, 4) if vt_ok and vt_total_engines > 0 else None,
        "vt_last_analysis_date": vt.get("last_analysis_date") if vt_ok else None,
        "vt_stale": vt_stale,
        "vt_available": vt_ok,
        "abuseipdb_confidence_score": ab_conf,
        "abuseipdb_total_reports": ab_reports,
        "abuseipdb_last_reported_at": ab.get("last_reported_at") if ab_ok else None,
        "abuseipdb_available": ab_ok,
        "policy": "sentinel_ti_status_v1",
    }
