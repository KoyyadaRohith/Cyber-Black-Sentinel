"""Automatic log format detector (no manual log-source selection required)."""

import json
import re
from typing import Iterable, Optional

from ml.preprocessing.parsers.csv_parser import looks_like_csv_log

_AUDITD_RE = re.compile(r"^type=[A-Z0-9_]+\s+msg=audit\(\d+(?:\.\d+)?:\d+\):")


def detect_format_from_lines(lines: Iterable[str], max_probe: int = 20) -> Optional[str]:
    """Inspect non-empty sample lines to identify a supported log format."""
    line_list = list(lines)
    probed = 0
    for raw_line in line_list:
        line = raw_line.strip()
        if not line:
            continue
        probed += 1

        if line.startswith("{") and line.endswith("}"):
            try:
                obj = json.loads(line)
                if isinstance(obj, dict):
                    if "@stream" in obj and ("ts" in obj or "uid" in obj):
                        return "zeek_jsonl"
                    if any(
                        k in obj
                        for k in (
                            "EventID",
                            "Channel",
                            "EventTime",
                            "SourceName",
                            "TimeCreated",
                        )
                    ):
                        return "windows_event_jsonl"
            except json.JSONDecodeError:
                pass

        if _AUDITD_RE.match(line):
            return "linux_auditd"

        if probed >= max_probe:
            break

    if looks_like_csv_log(line_list):
        return "csv_log"

    return None
