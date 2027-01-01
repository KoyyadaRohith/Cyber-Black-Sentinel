"""Unit & integration tests for VirusTotal v3, AbuseIPDB v2, and WHOIS/RDAP connectors.

All external HTTP/socket calls in this file are mocked for deterministic offline testing.
Live API verification is performed separately and documented in the completion report.
"""

from unittest.mock import MagicMock, patch
from app.integrations.abuseipdb_client import AbuseIPDBClient
from app.integrations.threat_cache import clear_cache
from app.integrations.virustotal_client import VirusTotalClient
from app.integrations.whois_rdap_client import WhoisRdapClient
from tests.conftest import make_jwt


def _mock_response(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    resp.raise_for_status = MagicMock()
    return resp


def test_virustotal_ip_domain_url_hash_and_errors(monkeypatch):
    clear_cache()
    monkeypatch.setenv("VIRUSTOTAL_API_KEY", "dummy-test-key")

    vt_payload = {
        "data": {
            "attributes": {
                "last_analysis_stats": {"malicious": 1, "suspicious": 0, "harmless": 70, "undetected": 15, "timeout": 0},
                "reputation": -5,
                "last_analysis_date": 1735689600,
                "last_analysis_results": {
                    "EngineA": {"category": "malicious", "result": "malware"},
                    "EngineB": {"category": "harmless", "result": "clean"},
                },
                "tags": ["scanner"],
                "country": "US",
            }
        }
    }

    with patch("app.integrations.virustotal_client.httpx.get", return_value=_mock_response(200, vt_payload)) as mock_get:
        # IPv4
        r_ip = VirusTotalClient.lookup("ip", "8.8.8.8")
        assert r_ip["status"] == "completed"
        assert r_ip["data"]["last_analysis_stats"]["malicious"] == 1
        assert r_ip["data"]["flagged_engines"][0]["engine"] == "EngineA"
        assert "/ip_addresses/8.8.8.8" in mock_get.call_args[0][0]

        # IPv6
        r_ip6 = VirusTotalClient.lookup("ip", "2001:4860:4860::8888")
        assert r_ip6["status"] == "completed"

        # Domain
        r_dom = VirusTotalClient.lookup("domain", "example.com")
        assert r_dom["status"] == "completed"
        assert "/domains/example.com" in mock_get.call_args[0][0]

        # URL
        r_url = VirusTotalClient.lookup("url", "https://example.com/login")
        assert r_url["status"] == "completed"
        assert "/urls/" in mock_get.call_args[0][0]

        # File Hash (SHA-256)
        r_hash = VirusTotalClient.lookup("hash", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
        assert r_hash["status"] == "completed"
        assert "/files/" in mock_get.call_args[0][0]

    # 404 Not Found is completed with found=False (NOT malicious)
    with patch("app.integrations.virustotal_client.httpx.get", return_value=_mock_response(404)):
        r_404 = VirusTotalClient.lookup("domain", "unseen-example-test.invalid", use_cache=False)
        assert r_404["status"] == "completed"
        assert r_404["data"]["found"] is False

    # 401 Invalid API key
    with patch("app.integrations.virustotal_client.httpx.get", return_value=_mock_response(401)):
        r_401 = VirusTotalClient.lookup("ip", "1.1.1.1", use_cache=False)
        assert r_401["status"] == "failed"
        assert "invalid" in r_401["error"].lower()

    # 429 Rate limit
    with patch("app.integrations.virustotal_client.httpx.get", return_value=_mock_response(429)):
        r_429 = VirusTotalClient.lookup("ip", "1.0.0.1", use_cache=False)
        assert r_429["status"] == "failed"
        assert "rate limit" in r_429["error"].lower()

    # Missing API key
    monkeypatch.delenv("VIRUSTOTAL_API_KEY", raising=False)
    r_missing = VirusTotalClient.lookup("ip", "9.9.9.9", use_cache=False)
    assert r_missing["status"] == "failed"
    assert "not configured" in r_missing["error"].lower()


def test_abuseipdb_ipv4_ipv6_validation_and_errors(monkeypatch):
    clear_cache()
    monkeypatch.setenv("ABUSEIPDB_API_KEY", "dummy-abuse-key")

    # Unsupported indicator types must return not_queried
    for t, val in [("domain", "example.com"), ("url", "https://example.com"), ("hash", "a" * 32)]:
        res = AbuseIPDBClient.lookup(t, val)
        assert res["status"] == "not_queried"

    # Invalid IP rejected
    bad = AbuseIPDBClient.lookup("ip", "999.999.999.999")
    assert bad["status"] == "failed"
    assert "invalid" in bad["error"].lower()

    abuse_payload = {
        "data": {
            "ipAddress": "185.220.101.1",
            "ipVersion": 4,
            "abuseConfidenceScore": 92,
            "totalReports": 410,
            "numDistinctUsers": 85,
            "lastReportedAt": "2026-12-01T10:00:00+00:00",
            "countryCode": "DE",
            "isp": "Example Host",
        }
    }
    with patch("app.integrations.abuseipdb_client.httpx.get", return_value=_mock_response(200, abuse_payload)):
        r_v4 = AbuseIPDBClient.lookup("ip", "185.220.101.1")
        assert r_v4["status"] == "completed"
        assert r_v4["data"]["abuseConfidenceScore"] == 92
        assert r_v4["data"]["totalReports"] == 410

        r_v6 = AbuseIPDBClient.lookup("ip", "2001:db8::1", use_cache=False)
        assert r_v6["status"] == "completed"

    with patch("app.integrations.abuseipdb_client.httpx.get", return_value=_mock_response(429)):
        r_429 = AbuseIPDBClient.lookup("ip", "1.2.3.4", use_cache=False)
        assert r_429["status"] == "failed"
        assert "rate limit" in r_429["error"].lower()


def test_whois_rdap_bootstrap_and_fallback():
    clear_cache()

    # Hash is not applicable
    assert WhoisRdapClient.lookup("hash", "a" * 32)["status"] == "not_queried"

    # Invalid domain rejected
    assert WhoisRdapClient.lookup("domain", "invalid_no_dot")["status"] == "failed"

    rdap_domain = {
        "ldhName": "example.com",
        "status": ["client transfer prohibited"],
        "events": [
            {"eventAction": "registration", "eventDate": "1995-08-14T04:00:00Z"},
            {"eventAction": "expiration", "eventDate": "2027-08-13T04:00:00Z"},
            {"eventAction": "last changed", "eventDate": "2026-08-14T07:01:44Z"},
        ],
        "entities": [
            {"roles": ["registrar"], "vcardArray": ["vcard", [["fn", {}, "text", "Example Registrar Inc."]]]}
        ],
        "nameservers": [{"ldhName": "a.iana-servers.net"}],
    }

    with patch("app.integrations.whois_rdap_client._load_rdap_bootstrap", return_value={"com": "https://rdap.verisign.com/com/v1/"}), \
         patch("app.integrations.whois_rdap_client.httpx.get", return_value=_mock_response(200, rdap_domain)):
        res = WhoisRdapClient.lookup("domain", "example.com", use_cache=False)
        assert res["status"] == "completed"
        assert res["data"]["registrar"] == "Example Registrar Inc."
        assert res["data"]["source"] == "RDAP (IANA Bootstrap)"
        assert "a.iana-servers.net" in res["data"]["name_servers"]

    # RDAP unavailable -> traditional WHOIS fallback succeeds
    whois_raw = (
        "Registrar: Fallback Registrar LLC\n"
        "Creation Date: 2020-01-01T00:00:00Z\n"
        "Registry Expiry Date: 2028-01-01T00:00:00Z\n"
        "Name Server: ns1.example.net\n"
        "Domain Status: ok\n"
    )
    with patch("app.integrations.whois_rdap_client._load_rdap_bootstrap", return_value={}), \
         patch("app.integrations.whois_rdap_client._whois_socket_query", side_effect=["refer: whois.example.net\n", whois_raw]):
        fb = WhoisRdapClient.lookup("domain", "fallback-test.org", use_cache=False)
        assert fb["status"] == "completed"
        assert fb["data"]["source"] == "WHOIS (Port 43 Fallback)"
        assert fb["data"]["registrar"] == "Fallback Registrar LLC"


def test_combined_investigation_partial_failure_and_isolation(client, app):
    clear_cache()
    headers_a = {"Authorization": f"Bearer {make_jwt(app, 'user-a')}"}
    headers_b = {"Authorization": f"Bearer {make_jwt(app, 'user-b')}"}

    # Unauthenticated blocked
    assert client.post("/api/v1/threat-investigations", json={}).status_code == 401

    # Create investigation for user A with an IP indicator
    created = client.post(
        "/api/v1/threat-investigations",
        json={"title": "Live Test", "indicators": [{"type": "ip", "value": "8.8.8.8"}]},
        headers=headers_a,
    )
    assert created.status_code == 201
    inv_id = created.get_json()["data"]["investigation_id"]

    # User B cannot read User A's investigation
    assert client.get(f"/api/v1/threat-investigations/{inv_id}/results", headers=headers_b).status_code == 404

    # Mock: VirusTotal succeeds, AbuseIPDB fails, WHOIS succeeds -> partial status
    with patch("app.integrations.virustotal_client.VirusTotalClient.lookup", return_value={
        "status": "completed",
        "data": {"source": "VirusTotal API v3", "last_analysis_stats": {"malicious": 0, "harmless": 80}},
        "source_timestamp": "2026-12-01T00:00:00+00:00",
        "error": None,
    }), patch("app.integrations.abuseipdb_client.AbuseIPDBClient.lookup", return_value={
        "status": "failed",
        "data": {"source": "AbuseIPDB API v2"},
        "source_timestamp": None,
        "error": "Simulated rate limit",
    }), patch("app.integrations.whois_rdap_client.WhoisRdapClient.lookup", return_value={
        "status": "completed",
        "data": {"source": "RDAP (IP)", "network_name": "GOGL"},
        "source_timestamp": None,
        "error": None,
    }):
        overall = client.post(f"/api/v1/threat-investigations/{inv_id}/run-overall", headers=headers_a)
        assert overall.status_code == 200
        body = overall.get_json()["data"]
        assert body["tool_statuses"]["virustotal"] == ["completed"]
        assert body["tool_statuses"]["abuseipdb"] == ["failed"]
        assert body["tool_statuses"]["whois"] == ["completed"]
        assert len(body["unavailable_or_failed"]) == 1
