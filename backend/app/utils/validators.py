"""Input validation, filename sanitization, and IOC extraction helpers."""

import ipaddress
import os
import re
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

_DOMAIN_RE = re.compile(
    r"^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[A-Za-z]{2,63}$"
)
_MD5_RE = re.compile(r"^[a-fA-F0-9]{32}$")
_SHA1_RE = re.compile(r"^[a-fA-F0-9]{40}$")
_SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")

_EXTRACT_IP_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
_EXTRACT_URL_RE = re.compile(r"https?://[^\s\"'<>)\]]+")
_EXTRACT_HASH_RE = re.compile(r"\b(?:[a-fA-F0-9]{64}|[a-fA-F0-9]{40}|[a-fA-F0-9]{32})\b")
_EXTRACT_DOMAIN_RE = re.compile(
    r"\b(?:[a-zA-Z0-9-]{1,63}\.)+(?:com|net|org|io|gov|edu|info|biz|co|uk|de|ru|cn|local)\b",
    re.IGNORECASE,
)

VALID_INCIDENT_STATUSES = {"open", "investigating", "resolved"}
VALID_SEVERITIES = {"low", "medium", "high", "critical"}
VALID_SOURCE_MODULES = {"log_analysis", "threat_detection", "decode", "manual"}
APPROVED_THREAT_TOOLS = ("whois", "virustotal", "abuseipdb")


def sanitize_filename(filename: str) -> str:
    """Strip directory components and unsafe characters to prevent path traversal."""
    base = os.path.basename(filename or "").strip()
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or "unnamed_file"


def validate_file_extension(filename: str, allowed_extensions: set) -> Tuple[bool, str]:
    """Validate file extension against an allowlist."""
    ext = os.path.splitext(filename or "")[1].lower()
    if ext not in allowed_extensions:
        return False, f"Unsupported file extension '{ext or 'none'}'."
    return True, ext


def validate_ioc(value: str, declared_type: Optional[str] = None) -> Tuple[bool, Optional[str], str]:
    """Validate an IOC as ip, domain, url, or hash."""
    if not isinstance(value, str) or not value.strip():
        return False, None, "Indicator value must be a non-empty string."
    val = value.strip()

    detected: Optional[str] = None
    try:
        ipaddress.ip_address(val)
        detected = "ip"
    except ValueError:
        pass

    if detected is None and val.lower().startswith(("http://", "https://")):
        parsed = urlparse(val)
        if parsed.netloc:
            detected = "url"

    if detected is None and (_MD5_RE.match(val) or _SHA1_RE.match(val) or _SHA256_RE.match(val)):
        detected = "hash"

    if detected is None and _DOMAIN_RE.match(val):
        detected = "domain"

    if detected is None:
        return False, None, f"Invalid or unsupported indicator format: '{val}'."

    if declared_type and declared_type != detected:
        return False, None, f"Indicator '{val}' is '{detected}', not '{declared_type}'."

    return True, detected, ""


def extract_iocs_from_text(text: str) -> Dict[str, List[str]]:
    """Extract deduplicated, syntax-validated IOCs from untrusted text/logs/PDFs."""
    if not text:
        return {"ips": [], "domains": [], "urls": [], "hashes": []}

    ips = []
    for candidate in _EXTRACT_IP_RE.findall(text):
        try:
            ips.append(str(ipaddress.ip_address(candidate)))
        except ValueError:
            continue

    urls = [u.rstrip(".,;:") for u in _EXTRACT_URL_RE.findall(text)]
    hashes = _EXTRACT_HASH_RE.findall(text)
    domains = [d.lower() for d in _EXTRACT_DOMAIN_RE.findall(text) if _DOMAIN_RE.match(d)]

    return {
        "ips": sorted(set(ips)),
        "domains": sorted(set(domains)),
        "urls": sorted(set(urls)),
        "hashes": sorted(set(hashes)),
    }
