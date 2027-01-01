"""Unit tests for Sentinel Threat Intelligence Status aggregation policy (mocked)."""

from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.logx_threat_intelligence.intelligence_normalizer import (
    compute_threat_intel_status,
)


def _fresh_ts() -> str:
    return (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()


def _stale_ts() -> str:
    return (datetime.now(timezone.utc) - timedelta(days=120)).isoformat()


def _vt(mal=0, susp=0, harm=60, undet=30, timeout=0, status="COMPLETED", ts=None):
    return {
        "status": status,
        "malicious": mal,
        "suspicious": susp,
        "harmless": harm,
        "undetected": undet,
        "timeout": timeout,
        "last_analysis_date": ts if ts is not None else _fresh_ts(),
    }


def _ab(score=0, reports=0, status="COMPLETED"):
    return {
        "status": status,
        "abuse_confidence_score": score,
        "total_reports": reports,
        "last_reported_at": _fresh_ts(),
    }


def test_high_via_abuseipdb_threshold():
    res = compute_threat_intel_status(_vt(), _ab(score=75, reports=12))
    assert res["threat_intelligence_status"] == "HIGH"


def test_high_via_vt_ratio_excludes_timeouts():
    # 10 malicious / (10 + 0 + 50 + 40 = 100, excluding 50 timeouts) = 10.0% -> HIGH
    res = compute_threat_intel_status(_vt(mal=10, harm=50, undet=40, timeout=50), _ab(score=0))
    assert res["vt_total_engines"] == 100
    assert res["vt_malicious_ratio"] == 0.10
    assert res["threat_intelligence_status"] == "HIGH"


def test_medium_via_abuseipdb_and_vt():
    assert compute_threat_intel_status(_vt(), _ab(score=30))["threat_intelligence_status"] == "MEDIUM"
    assert compute_threat_intel_status(_vt(mal=1, harm=60, undet=39), _ab(score=0))["threat_intelligence_status"] == "MEDIUM"
    assert compute_threat_intel_status(_vt(susp=2), _ab(score=0))["threat_intelligence_status"] == "MEDIUM"


def test_low_requires_both_providers_valid_and_fresh():
    res = compute_threat_intel_status(_vt(), _ab(score=0))
    assert res["threat_intelligence_status"] == "LOW"
    assert "not proof" in res["reason"].lower()


def test_one_provider_unavailable_never_low():
    res = compute_threat_intel_status(_vt(), _ab(status="FAILED"))
    assert res["threat_intelligence_status"] == "UNKNOWN"
    res2 = compute_threat_intel_status(_vt(status="RATE_LIMITED"), _ab(score=0))
    assert res2["threat_intelligence_status"] == "UNKNOWN"


def test_both_providers_unavailable():
    res = compute_threat_intel_status(_vt(status="FAILED"), _ab(status="FAILED"))
    assert res["threat_intelligence_status"] == "UNKNOWN"


def test_stale_virustotal_analysis_is_unknown():
    res = compute_threat_intel_status(_vt(ts=_stale_ts()), _ab(score=0))
    assert res["vt_stale"] is True
    assert res["threat_intelligence_status"] == "UNKNOWN"
