"""IPv4 and IPv6 validation and privacy filtering before external TI lookups (LogX exact port)."""

from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from urllib.parse import urlparse

_DOCUMENTATION_V4_NETWORKS = (
    ipaddress.ip_network("192.0.2.0/24"),     # TEST-NET-1 (RFC 5737)
    ipaddress.ip_network("198.51.100.0/24"),  # TEST-NET-2 (RFC 5737)
    ipaddress.ip_network("203.0.113.0/24"),   # TEST-NET-3 (RFC 5737)
)
_DOCUMENTATION_V6_NETWORKS = (
    ipaddress.ip_network("2001:db8::/32"),    # Documentation (RFC 3849)
)
_SPECIAL_PURPOSE_V4_NETWORKS = (
    ipaddress.ip_network("100.64.0.0/10"),    # CGNAT (RFC 6598)
    ipaddress.ip_network("192.0.0.0/24"),     # IETF Protocol Assignments (RFC 6890)
    ipaddress.ip_network("198.18.0.0/15"),    # Benchmarking (RFC 2544)
)
_PRIVATE_INTERNAL_V6_NETWORKS = (
    ipaddress.ip_network("fc00::/7"),         # Unique Local Addresses (RFC 4193)
)

_IPV4_EXTRACT_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")

IP_CATEGORY_LABELS: dict[str, str] = {
    "PUBLIC": "PUBLIC",
    "PRIVATE_INTERNAL": "PRIVATE / INTERNAL",
    "LOOPBACK": "LOOPBACK",
    "LINK_LOCAL": "LINK-LOCAL",
    "RESERVED": "RESERVED",
    "DOCUMENTATION": "DOCUMENTATION",
    "MULTICAST": "MULTICAST",
    "UNSPECIFIED": "UNSPECIFIED",
    "SPECIAL_PURPOSE": "SPECIAL PURPOSE",
    "INVALID": "INVALID",
}


@dataclass(frozen=True)
class IPValidationResult:
    raw_input: str
    normalized_ip: str | None
    ip_version: int | None
    is_eligible: bool
    status: str  # ELIGIBLE | INVALID_IP | SKIPPED_PRIVATE_IP | SKIPPED_RESERVED_IP
    reason: str
    ip_category: str = "INVALID"
    category_label: str = "INVALID"


def classify_ip(raw_ip: str | None) -> IPValidationResult:
    """Classify an IPv4/IPv6 address into 10 exact categories (handles IPv4-mapped IPv6)."""
    raw = str(raw_ip or "").strip()
    if not raw:
        return IPValidationResult(
            raw_input=raw,
            normalized_ip=None,
            ip_version=None,
            is_eligible=False,
            status="INVALID_IP",
            reason="IP address is empty.",
            ip_category="INVALID",
            category_label=IP_CATEGORY_LABELS["INVALID"],
        )

    candidate = raw
    if candidate.startswith("[") and "]" in candidate:
        candidate = candidate[1:candidate.index("]")]
    elif candidate.count(":") == 1 and "." in candidate:
        candidate = candidate.split(":", 1)[0]

    try:
        ip_obj = ipaddress.ip_address(candidate)
    except ValueError:
        return IPValidationResult(
            raw_input=raw,
            normalized_ip=None,
            ip_version=None,
            is_eligible=False,
            status="INVALID_IP",
            reason="Invalid IPv4 or IPv6 address format.",
            ip_category="INVALID",
            category_label=IP_CATEGORY_LABELS["INVALID"],
        )

    effective_ip = (
        ip_obj.ipv4_mapped
        if (isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None)
        else ip_obj
    )
    normalized = str(ip_obj)
    version = effective_ip.version

    if effective_ip.is_unspecified:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Unspecified addresses (0.0.0.0 / ::) are not routable and excluded from external Threat Intelligence queries.",
            ip_category="UNSPECIFIED", category_label=IP_CATEGORY_LABELS["UNSPECIFIED"],
        )

    if effective_ip.is_loopback:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_PRIVATE_IP",
            reason="Loopback addresses are excluded from external Threat Intelligence queries.",
            ip_category="LOOPBACK", category_label=IP_CATEGORY_LABELS["LOOPBACK"],
        )

    if effective_ip.is_link_local:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_PRIVATE_IP",
            reason="Link-local addresses are excluded from external Threat Intelligence queries.",
            ip_category="LINK_LOCAL", category_label=IP_CATEGORY_LABELS["LINK_LOCAL"],
        )

    if effective_ip.is_multicast:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Multicast addresses are excluded from external Threat Intelligence queries.",
            ip_category="MULTICAST", category_label=IP_CATEGORY_LABELS["MULTICAST"],
        )

    doc_nets = _DOCUMENTATION_V4_NETWORKS if version == 4 else _DOCUMENTATION_V6_NETWORKS
    if any(effective_ip in net for net in doc_nets):
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Documentation/TEST-NET IP addresses (RFC 5737 / RFC 3849) are excluded from external Threat Intelligence queries.",
            ip_category="DOCUMENTATION", category_label=IP_CATEGORY_LABELS["DOCUMENTATION"],
        )

    if version == 4 and any(effective_ip in net for net in _SPECIAL_PURPOSE_V4_NETWORKS):
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Special-purpose IP range (CGNAT / IETF protocol / benchmarking) is excluded from external Threat Intelligence queries.",
            ip_category="SPECIAL_PURPOSE", category_label=IP_CATEGORY_LABELS["SPECIAL_PURPOSE"],
        )

    if version == 6 and any(effective_ip in net for net in _PRIVATE_INTERNAL_V6_NETWORKS):
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_PRIVATE_IP",
            reason="Private/internal IPv6 Unique Local Address (RFC 4193) is excluded from external Threat Intelligence queries.",
            ip_category="PRIVATE_INTERNAL", category_label=IP_CATEGORY_LABELS["PRIVATE_INTERNAL"],
        )

    if effective_ip.is_reserved:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Reserved IP addresses are not globally routable and excluded from external Threat Intelligence queries.",
            ip_category="RESERVED", category_label=IP_CATEGORY_LABELS["RESERVED"],
        )

    if effective_ip.is_private:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_PRIVATE_IP",
            reason="Private/internal network addresses are excluded to protect internal privacy.",
            ip_category="PRIVATE_INTERNAL", category_label=IP_CATEGORY_LABELS["PRIVATE_INTERNAL"],
        )

    if not effective_ip.is_global:
        return IPValidationResult(
            raw_input=raw, normalized_ip=normalized, ip_version=version,
            is_eligible=False, status="SKIPPED_RESERVED_IP",
            reason="Non-globally-routable IP addresses are excluded from external Threat Intelligence queries.",
            ip_category="SPECIAL_PURPOSE", category_label=IP_CATEGORY_LABELS["SPECIAL_PURPOSE"],
        )

    return IPValidationResult(
        raw_input=raw, normalized_ip=normalized, ip_version=version,
        is_eligible=True, status="ELIGIBLE",
        reason="Valid globally routable public IP address.",
        ip_category="PUBLIC", category_label=IP_CATEGORY_LABELS["PUBLIC"],
    )


def validate_public_ip(raw_ip: str | None) -> IPValidationResult:
    return classify_ip(raw_ip)


def extract_unique_ips_from_text(text: str | None) -> list[str]:
    if not text:
        return []
    seen: list[str] = []
    seen_set: set[str] = set()
    for match in _IPV4_EXTRACT_RE.findall(str(text)):
        try:
            normalized = str(ipaddress.ip_address(match))
        except ValueError:
            continue
        if normalized not in seen_set:
            seen_set.add(normalized)
            seen.append(normalized)
    return seen
