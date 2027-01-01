"""Read-only OTRF dataset loader with Windows long-path (\\\\?\\) support."""

import hashlib
import os
import zipfile
from typing import Dict, List, Tuple

from ml.preprocessing.parsers.detector import detect_format_from_lines
from ml.preprocessing.parsers.registry import parse_lines


def _long_path(path: str) -> str:
    abs_p = os.path.abspath(path)
    if os.name == "nt" and not abs_p.startswith("\\\\?\\"):
        return "\\\\?\\" + abs_p
    return abs_p


def compute_dataset_fingerprint(file_paths: List[str]) -> str:
    """Compute deterministic SHA-256 fingerprint over sorted relative paths & sizes."""
    hasher = hashlib.sha256()
    for fp in sorted(file_paths):
        sz = os.path.getsize(_long_path(fp))
        hasher.update(f"{os.path.basename(fp)}:{sz}\n".encode("utf-8"))
    return hasher.hexdigest()[:16]


def load_otrf_windows_sample(
    raw_datasets_dir: str,
    max_files: int = 45,
    max_lines_per_file: int = 800,
) -> Tuple[List[Dict], List[str]]:
    """Load bounded samples from Windows atomic/compound ZIPs without modifying raw files."""
    win_root = _long_path(os.path.join(raw_datasets_dir, "atomic", "windows"))
    zip_files: List[str] = []
    for root, _, files in os.walk(win_root):
        for fn in sorted(files):
            if fn.lower().endswith(".zip"):
                zip_files.append(os.path.join(root, fn))
    zip_files.sort()
    selected = zip_files[:max_files]

    all_records: List[Dict] = []
    used_files: List[str] = []

    for zp in selected:
        try:
            with zipfile.ZipFile(zp, "r") as zf:
                json_members = [m for m in zf.namelist() if m.lower().endswith(".json")]
                if not json_members:
                    continue
                with zf.open(json_members[0]) as mf:
                    lines: List[str] = []
                    for _ in range(max_lines_per_file):
                        raw_line = mf.readline()
                        if not raw_line:
                            break
                        lines.append(raw_line.decode("utf-8", errors="replace"))
                if detect_format_from_lines(lines) == "windows_event_jsonl":
                    res = parse_lines(lines)
                    rel_name = os.path.basename(zp)
                    for rec in res.records:
                        rec.setdefault("extra", {})["source_archive"] = rel_name
                    all_records.extend(res.records)
                    used_files.append(zp)
        except Exception:
            continue

    return all_records, used_files


def load_otrf_zeek_sample(
    raw_datasets_dir: str,
    max_lines_per_file: int = 10000,
) -> Tuple[List[Dict], List[str]]:
    """Load Zeek JSONL records from compound .log and zipped Zeek logs."""
    comp_root = _long_path(os.path.join(raw_datasets_dir, "compound"))
    zeek_sources: List[str] = []
    for root, _, files in os.walk(comp_root):
        for fn in sorted(files):
            low = fn.lower()
            if low.endswith(".log") or ("zeek" in low and low.endswith(".zip")):
                zeek_sources.append(os.path.join(root, fn))
    zeek_sources.sort()

    all_records: List[Dict] = []
    used_files: List[str] = []

    for src in zeek_sources:
        try:
            lines: List[str] = []
            if src.lower().endswith(".zip"):
                with zipfile.ZipFile(src, "r") as zf:
                    members = [m for m in zf.namelist() if m.lower().endswith((".log", ".json"))]
                    if not members:
                        continue
                    with zf.open(members[0]) as mf:
                        for _ in range(max_lines_per_file):
                            raw_line = mf.readline()
                            if not raw_line:
                                break
                            lines.append(raw_line.decode("utf-8", errors="replace"))
            else:
                with open(src, "r", encoding="utf-8", errors="replace") as fh:
                    for _ in range(max_lines_per_file):
                        line = fh.readline()
                        if not line:
                            break
                        lines.append(line)

            if detect_format_from_lines(lines) == "zeek_jsonl":
                res = parse_lines(lines)
                rel_name = os.path.relpath(src, comp_root)
                for rec in res.records:
                    rec.setdefault("extra", {})["source_archive"] = rel_name
                all_records.extend(res.records)
                used_files.append(src)
        except Exception:
            continue

    return all_records, used_files
