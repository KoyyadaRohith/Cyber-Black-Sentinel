"""WHOIS / RDAP connector (no paid API key required).

Primary lookup: IANA RDAP bootstrap registry (https://data.iana.org/rdap/dns.json).
Fallback lookup: Traditional port-43 WHOIS query when RDAP server is unavailable.
"""

import ipaddress
import re
import socket
import threading
import time
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse
import httpx

from app.integrations.threat_cache import get_cached, set_cached

IANA_RDAP_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json"
RDAP_IP_BASE_URL = "https://rdap.org/ip/"
RDAP_TIMEOUT_SECONDS = 12.0
WHOIS_TIMEOUT_SECONDS = 8.0
BOOTSTRAP_TTL_SECONDS = 86400  # 24 hours

_BOOTSTRAP_LOCK = threading.Lock()
_BOOTSTRAP_CACHE: Dict[str, Any] = {"expires_at": 0.0, "tld_map": {}}


def _load_rdap_bootstrap() -> Dict[str, str]:
    now = time.monotonic()
    with _BOOTSTRAP_LOCK:
        if _BOOTSTRAP_CACHE["tld_map"] and now < _BOOTSTRAP_CACHE["expires_at"]:
            return dict(_BOOTSTRAP_CACHE["tld_map"])

    try:
        resp = httpx.get(IANA_RDAP_BOOTSTRAP_URL, timeout=RDAP_TIMEOUT_SECONDS, follow_redirects=True)
        resp.raise_for_status()
        payload = resp.json() or {}
        tld_map: Dict[str, str] = {}
        for entry in payload.get("services") or []:
            if not isinstance(entry, list) or len(entry) < 2:
                continue
            tlds, urls = entry[0], entry[1]
            https_urls = [u for u in urls if isinstance(u, str) and u.startswith("https://")]
            if not https_urls:
                continue
            base = https_urls[0] if https_urls[0].endswith("/") else f"{https_urls[0]}/"
            for tld in tlds:
                if isinstance(tld, str):
                    tld_map[tld.lower().lstrip(".")] = base
        with _BOOTSTRAP_LOCK:
            _BOOTSTRAP_CACHE["tld_map"] = tld_map
            _BOOTSTRAP_CACHE["expires_at"] = time.monotonic() + BOOTSTRAP_TTL_SECONDS
        return dict(tld_map)
    except Exception:
        return {}


def _extract_vcard_fn(entity: Dict[str, Any]) -> Optional[str]:
    vcard = entity.get("vcardArray")
    if not isinstance(vcard, list) or len(vcard) < 2 or not isinstance(vcard[1], list):
        return None
    for item in vcard[1]:
        if isinstance(item, list) and len(item) >= 4 and item[0] == "fn" and item[3]:
            return str(item[3]).strip()
    return None


def _parse_rdap_domain(data: Dict[str, Any], rdap_server: str) -> Dict[str, Any]:
    events = data.get("events") or []
    creation_date = None
    expiration_date = None
    last_updated = None
    for ev in events:
        if not isinstance(ev, dict):
            continue
        action = str(ev.get("eventAction") or "").lower()
        date_val = ev.get("eventDate")
        if not date_val:
            continue
        if action == "registration":
            creation_date = date_val
        elif action == "expiration":
            expiration_date = date_val
        elif action in ("last changed", "last update of rdap database"):
            if action == "last changed" or not last_updated:
                last_updated = date_val

    registrar = None
    registrant = None
    for ent in data.get("entities") or []:
        if not isinstance(ent, dict):
            continue
        roles = [str(r).lower() for r in (ent.get("roles") or [])]
        fn = _extract_vcard_fn(ent)
        if "registrar" in roles and fn and not registrar:
            registrar = fn
        if "registrant" in roles and fn and not registrant:
            registrant = fn

    nameservers = sorted({
        str(ns.get("ldhName")).lower()
        for ns in (data.get("nameservers") or [])
        if isinstance(ns, dict) and ns.get("ldhName")
    })

    statuses = [str(s) for s in (data.get("status") or []) if s]

    return {
        "source": "RDAP (IANA Bootstrap)",
        "rdap_server": rdap_server,
        "domain_name": data.get("ldhName") or data.get("unicodeName"),
        "registrar": registrar or "Unavailable / Redacted",
        "registrant": registrant or "Redacted / Unavailable",
        "creation_date": creation_date,
        "expiration_date": expiration_date,
        "last_updated": last_updated,
        "name_servers": nameservers,
        "status": statuses,
        "cached": False,
    }


def _whois_socket_query(server: str, query: str) -> str:
    with socket.create_connection((server, 43), timeout=WHOIS_TIMEOUT_SECONDS) as sock:
        sock.settimeout(WHOIS_TIMEOUT_SECONDS)
        sock.sendall(f"{query}\r\n".encode("ascii", errors="ignore"))
        chunks: List[bytes] = []
        while True:
            chunk = sock.recv(4096)
            if not chunk:
                break
            chunks.append(chunk)
    return b"".join(chunks).decode("utf-8", errors="replace")


def _parse_whois_text(raw: str, domain: str, whois_server: str) -> Dict[str, Any]:
    def _first(pattern: str) -> Optional[str]:
        m = re.search(pattern, raw, re.IGNORECASE | re.MULTILINE)
        return m.group(1).strip() if m else None

    nameservers = sorted({
        m.strip().rstrip(".").lower()
        for m in re.findall(r"^\s*Name Server:\s*(.+)$", raw, re.IGNORECASE | re.MULTILINE)
        if m.strip()
    })
    statuses = [
        m.strip().split()[0]
        for m in re.findall(r"^\s*(?:Domain )?Status:\s*(.+)$", raw, re.IGNORECASE | re.MULTILINE)
        if m.strip()
    ]
    registrar = _first(r"^\s*Registrar:\s*(.+)$")
    creation_date = _first(r"^\s*(?:Creation Date|Created On|Registration Time):\s*(.+)$")
    expiration_date = _first(r"^\s*(?:Registry Expiry Date|Expiration Date|Expiry Date|Paid-till):\s*(.+)$")
    last_updated = _first(r"^\s*(?:Updated Date|Last Updated On|Last Modified):\s*(.+)$")

    return {
        "source": "WHOIS (Port 43 Fallback)",
        "whois_server": whois_server,
        "domain_name": domain,
        "registrar": registrar or "Unavailable / Redacted",
        "registrant": _first(r"^\s*Registrant Organization:\s*(.+)$") or "Redacted / Unavailable",
        "creation_date": creation_date,
        "expiration_date": expiration_date,
        "last_updated": last_updated,
        "name_servers": nameservers,
        "status": sorted(set(statuses)),
        "cached": False,
    }


def _fallback_whois_domain(ascii_domain: str) -> Dict[str, Any]:
    iana_text = _whois_socket_query("whois.iana.org", ascii_domain)
    ref_match = re.search(r"^\s*(?:refer|whois):\s*([A-Za-z0-9.\-]+)", iana_text, re.IGNORECASE | re.MULTILINE)
    target_server = ref_match.group(1).strip() if ref_match else "whois.iana.org"
    raw = _whois_socket_query(target_server, ascii_domain) if target_server != "whois.iana.org" else iana_text
    if not raw.strip():
        raise RuntimeError("WHOIS server returned an empty response.")
    return _parse_whois_text(raw, ascii_domain, target_server)


class WhoisRdapClient:
    """Performs free RDAP lookups with traditional WHOIS fallback (stored under 'whois')."""

    @staticmethod
    def lookup(indicator_type: str, value: str, use_cache: bool = True) -> Dict[str, Any]:
        t = (indicator_type or "").lower()
        clean_val = (value or "").strip()

        if t == "hash":
            return {
                "status": "not_queried",
                "data": {
                    "source": "WHOIS / RDAP",
                    "note": "WHOIS/RDAP applies to domains, URLs (hostname), and IP addresses only.",
                },
                "source_timestamp": None,
                "error": None,
            }

        # Normalize URLs to their hostname for domain/IP registration lookup
        target = clean_val
        if t == "url":
            parsed = urlparse(clean_val)
            if not parsed.hostname:
                return {
                    "status": "failed",
                    "data": {"source": "WHOIS / RDAP"},
                    "source_timestamp": None,
                    "error": "Unable to extract hostname from URL for RDAP lookup.",
                }
            target = parsed.hostname
            try:
                ipaddress.ip_address(target)
                t = "ip"
            except ValueError:
                t = "domain"

        if use_cache:
            cached = get_cached("whois", t, target)
            if cached is not None:
                cached["cached"] = True
                return {
                    "status": "completed",
                    "data": cached,
                    "source_timestamp": cached.get("last_updated") or cached.get("creation_date"),
                    "error": None,
                }

        # IP lookup via RDAP
        if t == "ip":
            try:
                ip_obj = ipaddress.ip_address(target)
            except ValueError:
                return {
                    "status": "failed",
                    "data": {"source": "RDAP (IP)"},
                    "source_timestamp": None,
                    "error": f"Invalid IP address: '{target}'.",
                }
            try:
                resp = httpx.get(
                    f"{RDAP_IP_BASE_URL}{ip_obj}",
                    headers={"Accept": "application/rdap+json, application/json"},
                    timeout=RDAP_TIMEOUT_SECONDS,
                    follow_redirects=True,
                )
                if resp.status_code == 404:
                    return {
                        "status": "partial",
                        "data": {
                            "source": "RDAP (IP)",
                            "network_name": None,
                            "note": "No RDAP registration record found for this IP address.",
                        },
                        "source_timestamp": None,
                        "error": None,
                    }
                resp.raise_for_status()
                raw = resp.json() or {}
                events = raw.get("events") or []
                created = next((e.get("eventDate") for e in events if str(e.get("eventAction")).lower() == "registration"), None)
                updated = next((e.get("eventDate") for e in events if str(e.get("eventAction")).lower() == "last changed"), None)
                normalized = {
                    "source": "RDAP (IP)",
                    "network_name": raw.get("name") or raw.get("handle"),
                    "country": raw.get("country"),
                    "creation_date": created,
                    "last_updated": updated,
                    "status": [str(s) for s in (raw.get("status") or []) if s],
                    "handle": raw.get("handle"),
                    "cached": False,
                }
                if use_cache:
                    set_cached("whois", "ip", str(ip_obj), normalized)
                return {
                    "status": "completed",
                    "data": normalized,
                    "source_timestamp": updated or created,
                    "error": None,
                }
            except httpx.TimeoutException:
                return {
                    "status": "failed",
                    "data": {"source": "RDAP (IP)"},
                    "source_timestamp": None,
                    "error": "RDAP IP lookup timed out.",
                }
            except httpx.HTTPError:
                return {
                    "status": "failed",
                    "data": {"source": "RDAP (IP)"},
                    "source_timestamp": None,
                    "error": "RDAP IP lookup server unavailable.",
                }

        # Domain lookup (IDN-safe via punycode)
        try:
            ascii_domain = target.strip(".").lower().encode("idna").decode("ascii")
        except UnicodeError:
            return {
                "status": "failed",
                "data": {"source": "WHOIS / RDAP"},
                "source_timestamp": None,
                "error": f"Invalid domain name: '{target}'.",
            }

        if "." not in ascii_domain:
            return {
                "status": "failed",
                "data": {"source": "WHOIS / RDAP"},
                "source_timestamp": None,
                "error": f"Invalid domain name: '{target}'.",
            }

        tld = ascii_domain.rsplit(".", 1)[-1].lower()
        tld_map = _load_rdap_bootstrap()
        base_url = tld_map.get(tld)
        rdap_error: Optional[str] = None

        if base_url:
            try:
                resp = httpx.get(
                    f"{base_url}domain/{ascii_domain}",
                    headers={"Accept": "application/rdap+json, application/json"},
                    timeout=RDAP_TIMEOUT_SECONDS,
                    follow_redirects=True,
                )
                if resp.status_code == 200:
                    normalized = _parse_rdap_domain(resp.json() or {}, base_url)
                    if use_cache:
                        set_cached("whois", "domain", ascii_domain, normalized)
                    return {
                        "status": "completed",
                        "data": normalized,
                        "source_timestamp": normalized.get("last_updated") or normalized.get("creation_date"),
                        "error": None,
                    }
                if resp.status_code == 404:
                    rdap_error = "Domain registration record not found in RDAP server."
                else:
                    rdap_error = f"RDAP server returned HTTP {resp.status_code}."
            except httpx.TimeoutException:
                rdap_error = "RDAP server request timed out."
            except httpx.HTTPError:
                rdap_error = "RDAP server unavailable."
        else:
            rdap_error = f"No RDAP bootstrap server listed for '.{tld}'."

        # Fallback: Traditional port-43 WHOIS
        try:
            fallback = _fallback_whois_domain(ascii_domain)
            if use_cache:
                set_cached("whois", "domain", ascii_domain, fallback)
            has_data = bool(
                fallback.get("creation_date")
                or fallback.get("expiration_date")
                or (fallback.get("registrar") and fallback.get("registrar") != "Unavailable / Redacted")
                or fallback.get("name_servers")
            )
            return {
                "status": "completed" if has_data else "partial",
                "data": fallback,
                "source_timestamp": fallback.get("last_updated") or fallback.get("creation_date"),
                "error": None if has_data else "Registration details are redacted or unavailable.",
            }
        except Exception as exc:
            return {
                "status": "failed",
                "data": {
                    "source": "WHOIS / RDAP",
                    "domain_name": ascii_domain,
                    "rdap_error": rdap_error,
                },
                "source_timestamp": None,
                "error": f"{rdap_error} WHOIS fallback failed: {type(exc).__name__}.",
            }
