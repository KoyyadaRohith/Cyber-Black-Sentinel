"""Stage 3B tests for integrated LogX Threat Intelligence backend (100% mocked, no live calls)."""

from datetime import datetime, timedelta, timezone
import threading
import time
from unittest.mock import MagicMock

import pytest

from app.services.logx_threat_intelligence.abuseipdb_service import AbuseIPDBService
from app.services.logx_threat_intelligence.intelligence_cache_service import IntelligenceCacheService
from app.services.logx_threat_intelligence.intelligence_normalizer import build_combined_assessment
from app.services.logx_threat_intelligence.ip_validation_service import classify_ip
from app.services.logx_threat_intelligence.service import (
    BULK_LOOKUP_MAX_IPS,
    INTERNAL_EVIDENCE_NOTICE,
    RATE_LIMIT_MAX_REQUESTS,
    LogXThreatIntelligenceService,
    RateLimitExceededError,
)
from app.services.logx_threat_intelligence.virustotal_service import VirusTotalService
from tests.conftest import make_jwt


def _auth(app, uid: str):
    return {"Authorization": f"Bearer {make_jwt(app, uid)}"}


def _mock_resp(status_code: int, payload=None, headers=None):
    r = MagicMock()
    r.status_code = status_code
    r.json.return_value = payload if payload is not None else {}
    r.headers = headers or {}
    return r


def test_all_10_ip_classifications_and_ipv4_mapped_v6():
    cases = [
        ("8.8.8.8", "PUBLIC", True),
        ("2606:4700:4700::1111", "PUBLIC", True),
        ("::ffff:8.8.8.8", "PUBLIC", True),
        ("10.0.0.5", "PRIVATE_INTERNAL", False),
        ("fc00::1", "PRIVATE_INTERNAL", False),
        ("::ffff:10.20.30.40", "PRIVATE_INTERNAL", False),
        ("127.0.0.1", "LOOPBACK", False),
        ("[::1]:443", "LOOPBACK", False),
        ("169.254.1.1", "LINK_LOCAL", False),
        ("0.0.0.0", "UNSPECIFIED", False),
        ("224.0.0.1", "MULTICAST", False),
        ("198.51.100.10", "DOCUMENTATION", False),
        ("2001:db8::1", "DOCUMENTATION", False),
        ("100.64.0.1", "SPECIAL_PURPOSE", False),
        ("198.18.0.1", "SPECIAL_PURPOSE", False),
        ("240.0.0.1", "RESERVED", False),
        ("not-an-ip", "INVALID", False),
        ("", "INVALID", False),
        ("1.1.1.1:443", "PUBLIC", True),
    ]
    for raw, expected_cat, expected_elig in cases:
        res = classify_ip(raw)
        assert res.ip_category == expected_cat, f"{raw}: expected {expected_cat}, got {res.ip_category}"
        assert res.is_eligible is expected_elig, f"{raw}: expected eligible={expected_elig}"


def test_combined_assessment_thresholds_and_precedence():
    ok_vt_clean = {"status": "COMPLETED", "malicious": 0, "suspicious": 0}
    ok_ab_clean = {"status": "COMPLETED", "abuse_confidence_score": 0, "total_reports": 0}
    fail_p = {"status": "FAILED", "error": "timeout"}

    # Both unavailable -> FAILED / INSUFFICIENT DATA
    st, a = build_combined_assessment(fail_p, fail_p)
    assert st == "FAILED" and a["verdict"] == "INSUFFICIENT DATA" and a["risk_level"] == "Unknown"

    # Both clean -> NO KNOWN MALICIOUS INDICATORS
    st, a = build_combined_assessment(ok_vt_clean, ok_ab_clean)
    assert st == "COMPLETED" and a["verdict"] == "NO KNOWN MALICIOUS INDICATORS" and a["risk_level"] == "Low"

    # One provider clean, one failed -> PARTIAL INTELLIGENCE
    st, a = build_combined_assessment(ok_vt_clean, fail_p)
    assert st == "PARTIAL" and a["verdict"] == "PARTIAL INTELLIGENCE" and a["risk_level"] == "Unknown"

    # Low risk indicators
    st, a = build_combined_assessment({"status": "COMPLETED", "malicious": 0, "suspicious": 1}, ok_ab_clean)
    assert a["verdict"] == "LOW RISK INDICATORS" and a["risk_level"] == "Low"

    # Suspicious (VT mal >= 1)
    st, a = build_combined_assessment({"status": "COMPLETED", "malicious": 1, "suspicious": 0}, ok_ab_clean)
    assert a["verdict"] == "SUSPICIOUS" and a["risk_level"] == "Medium"

    # Suspicious (Abuse reports >= 5)
    st, a = build_combined_assessment(ok_vt_clean, {"status": "COMPLETED", "abuse_confidence_score": 10, "total_reports": 5})
    assert a["verdict"] == "SUSPICIOUS" and a["risk_level"] == "Medium"

    # Highly suspicious (VT mal >= 3)
    st, a = build_combined_assessment({"status": "COMPLETED", "malicious": 3, "suspicious": 0}, ok_ab_clean)
    assert a["verdict"] == "HIGHLY SUSPICIOUS" and a["risk_level"] == "High"

    # Highly suspicious (VT mal >= 1 AND Abuse conf >= 25)
    st, a = build_combined_assessment(
        {"status": "COMPLETED", "malicious": 1, "suspicious": 0},
        {"status": "COMPLETED", "abuse_confidence_score": 25, "total_reports": 2},
    )
    assert a["verdict"] == "HIGHLY SUSPICIOUS" and a["risk_level"] == "High"

    # Highly suspicious (Abuse conf >= 75)
    st, a = build_combined_assessment(ok_vt_clean, {"status": "COMPLETED", "abuse_confidence_score": 75, "total_reports": 10})
    assert a["verdict"] == "HIGHLY SUSPICIOUS" and a["risk_level"] == "High"


def test_provider_normalization_cooldown_and_circuit_breaker():
    # VT normalization success
    vt_client = MagicMock()
    vt_client.get.return_value = _mock_resp(
        200,
        {
            "data": {
                "attributes": {
                    "last_analysis_stats": {"malicious": 4, "suspicious": 1, "harmless": 50, "undetected": 10},
                    "reputation": -15,
                    "country": "DE",
                    "asn": 12345,
                    "as_owner": "Example AS",
                    "last_analysis_date": 1700000000,
                }
            }
        },
    )
    vt = VirusTotalService(api_key="fake-vt", http_client=vt_client, max_retries=0)
    res = vt.lookup_ip("8.8.8.8")
    assert res["status"] == "COMPLETED"
    assert res["malicious"] == 4 and res["asn"] == 12345

    # AbuseIPDB normalization success
    ab_client = MagicMock()
    ab_client.get.return_value = _mock_resp(
        200,
        {"data": {"abuseConfidenceScore": 80, "totalReports": 12, "numDistinctUsers": 5, "countryCode": "US", "isp": "TestISP"}},
    )
    ab = AbuseIPDBService(api_key="fake-ab", http_client=ab_client, max_retries=0)
    ab_res = ab.lookup_ip("8.8.8.8")
    assert ab_res["status"] == "COMPLETED"
    assert ab_res["abuse_confidence_score"] == 80 and ab_res["total_reports"] == 12

    # 401 triggers 60s cooldown without retry
    auth_client = MagicMock()
    auth_client.get.return_value = _mock_resp(401)
    vt_auth = VirusTotalService(api_key="bad-key", http_client=auth_client, max_retries=2)
    err1 = vt_auth.lookup_ip("1.1.1.1")
    assert err1["status"] == "FAILED"
    assert auth_client.get.call_count == 1
    assert vt_auth._in_cooldown() is True

    # 429 triggers cooldown
    rl_client = MagicMock()
    rl_client.get.return_value = _mock_resp(429, headers={"Retry-After": "10"})
    ab_rl = AbuseIPDBService(api_key="key", http_client=rl_client, max_retries=2)
    rl_res = ab_rl.lookup_ip("1.1.1.1")
    assert rl_res["status"] == "RATE_LIMITED"
    assert ab_rl._in_cooldown() is True


def test_cache_expiry_inflight_dedupe_rate_limit_and_bulk_limit():
    vt_client = MagicMock()
    ab_client = MagicMock()
    vt_client.get.side_effect = lambda *a, **k: (time.sleep(0.05), _mock_resp(200, {"data": {"attributes": {"last_analysis_stats": {"malicious": 0, "suspicious": 0}}}}))[1]
    ab_client.get.side_effect = lambda *a, **k: (time.sleep(0.05), _mock_resp(200, {"data": {"abuseConfidenceScore": 0, "totalReports": 0}}))[1]

    svc = LogXThreatIntelligenceService(
        vt_service=VirusTotalService(api_key="vt", http_client=vt_client, max_retries=0),
        abuse_service=AbuseIPDBService(api_key="ab", http_client=ab_client, max_retries=0),
        cache_service=IntelligenceCacheService(ttl_hours=24),
    )

    # Private IP skips external calls completely
    priv = svc.lookup_ip("10.0.0.1", "u1", persist=False)
    assert priv["external_reputation"] == "NOT ASSESSED"
    assert INTERNAL_EVIDENCE_NOTICE in priv["internal_evidence"]["notice"]
    assert vt_client.get.call_count == 0 and ab_client.get.call_count == 0

    # Concurrent calls for the same (user, IP) deduplicate via threading.Event
    results = []
    threads = [
        threading.Thread(target=lambda: results.append(svc.lookup_ip("8.8.8.8", "u1", persist=False)))
        for _ in range(3)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(results) == 3
    assert vt_client.get.call_count == 1
    assert ab_client.get.call_count == 1

    # Cache hit does NOT leak to another user
    other_user_res = svc.lookup_ip("8.8.8.8", "u2", persist=False)
    assert other_user_res["cached"] is False
    assert vt_client.get.call_count == 2

    # Force expiry clears cache
    svc.cache._store[("u1", "8.8.8.8")]["expires_at"] = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    assert svc.cache.get_valid_cached("u1", "8.8.8.8") is None

    # Bulk lookup max 10 unique IPs
    with pytest.raises(ValueError):
        svc.bulk_lookup([f"8.8.4.{i}" for i in range(BULK_LOOKUP_MAX_IPS + 1)], "u1")

    # Rate limit enforcement (30 requests / 60s)
    for _ in range(RATE_LIMIT_MAX_REQUESTS):
        svc._check_and_record_rate_limit("u-rate")
    with pytest.raises(RateLimitExceededError):
        svc._check_and_record_rate_limit("u-rate")


def test_ti_routes_require_auth_and_handle_invalid_and_private_ip(client, app):
    assert client.get("/api/v1/threat-intelligence/summary").status_code == 401
    assert client.get("/api/v1/threat-intelligence/history").status_code == 401
    assert client.post("/api/v1/threat-intelligence/lookup", json={"ip": "8.8.8.8"}).status_code == 401
    assert client.post("/api/v1/threat-intelligence/bulk-lookup", json={"ips": ["8.8.8.8"]}).status_code == 401

    headers = _auth(app, "analyst-ti-stage3b")
    assert client.get("/api/v1/threat-intelligence/summary", headers=headers).status_code == 200
    assert client.post("/api/v1/threat-intelligence/lookup", json={"ip": "bad-ip"}, headers=headers).status_code == 400

    priv = client.post("/api/v1/threat-intelligence/lookup", json={"ip": "192.168.1.5"}, headers=headers)
    assert priv.status_code == 200
    pdata = priv.get_json()["data"]
    assert pdata["ip_category"] == "PRIVATE_INTERNAL"
    assert pdata["external_reputation"] == "NOT ASSESSED"
    assert pdata["virustotal"]["status"] == "SKIPPED"
    assert pdata["abuseipdb"]["status"] == "SKIPPED"
