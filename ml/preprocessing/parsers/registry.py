"""Unified log parsing entry points with automatic format detection."""

from typing import Callable, Dict, Iterable

from ml.preprocessing.parsers.csv_parser import parse_csv_lines
from ml.preprocessing.parsers.detector import detect_format_from_lines
from ml.preprocessing.parsers.linux_auditd_parser import parse_linux_auditd_line
from ml.preprocessing.parsers.schema import ParseResult
from ml.preprocessing.parsers.windows_parser import parse_windows_event_line
from ml.preprocessing.parsers.zeek_parser import parse_zeek_line

_PARSERS: Dict[str, Callable] = {
    "windows_event_jsonl": parse_windows_event_line,
    "zeek_jsonl": parse_zeek_line,
    "linux_auditd": parse_linux_auditd_line,
}


def parse_lines(lines: Iterable[str], max_errors: int = 50) -> ParseResult:
    """Auto-detect log format from lines and parse all records safely."""
    line_list = list(lines)
    detected = detect_format_from_lines(line_list)
    if detected is None:
        non_empty = sum(1 for l in line_list if l.strip())
        return ParseResult(
            detected_format="unsupported",
            total_lines=len(line_list),
            empty_lines=len(line_list) - non_empty,
            errors=["Unsupported or empty log format; unable to auto-detect supported format."],
        )

    if detected == "csv_log":
        return parse_csv_lines(line_list, max_errors=max_errors)

    parser_fn = _PARSERS[detected]
    result = ParseResult(detected_format=detected, total_lines=len(line_list))

    for idx, raw_line in enumerate(line_list, start=1):
        stripped = raw_line.strip()
        if not stripped:
            result.empty_lines += 1
            continue
        try:
            rec = parser_fn(stripped, record_index=idx)
            result.records.append(rec)
            result.parsed_count += 1
        except Exception as exc:
            result.malformed_count += 1
            if len(result.errors) < max_errors:
                result.errors.append(f"Line {idx}: {exc}")

    return result


def parse_file(file_path: str) -> ParseResult:
    """Read a text/JSONL log file with UTF-8/latin-1 fallback and parse it."""
    try:
        with open(file_path, "r", encoding="utf-8") as fh:
            return parse_lines(fh)
    except UnicodeDecodeError:
        with open(file_path, "r", encoding="latin-1", errors="replace") as fh:
            return parse_lines(fh)
