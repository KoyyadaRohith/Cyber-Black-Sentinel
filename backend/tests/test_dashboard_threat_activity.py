"""Focused tests for Dashboard Threat Activity (Last 24 Hours) severity aggregation."""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from app.services.dashboard_service import DashboardService


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat()


def _run(findings, jobs=None):
    jobs = jobs if jobs is not None else [{"id": "job-1", "total_events": 100, "processing_status": "completed"}]
    with (
        patch("app.services.dashboard_service.LogRepository.list_jobs", return_value=jobs),
        patch("app.services.dashboard_service.LogRepository.list_all_user_findings", return_value=findings),
        patch("app.services.dashboard_service.ThreatRepository.list_investigations", return_value=[]),
        patch("app.services.dashboard_service.IncidentRepository.list_incidents", return_value=[]),
        patch("app.services.dashboard_service.ReportRepository.list_reports", return_value=[]),
    ):
        return DashboardService.get_summary("user-1")["threat_activity_24h"]


def test_only_high_findings():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "HIGH", "created_at": _iso(now - timedelta(hours=1))},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e2", "severity": "high", "created_at": _iso(now - timedelta(hours=2))},
    ])
    assert ta["critical_severity"] == 0
    assert ta["high_severity"] == 2
    assert ta["medium_severity"] == 0
    assert ta["low_severity"] == 0
    assert ta["detected_threats"] == 2


def test_high_and_medium_findings():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "high", "created_at": _iso(now)},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e2", "severity": "Medium", "created_at": _iso(now)},
    ])
    assert ta["high_severity"] == 1
    assert ta["medium_severity"] == 1
    assert ta["detected_threats"] == 2


def test_all_four_severity_categories_kept_separate():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "CRITICAL", "created_at": _iso(now)},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e2", "severity": "High", "created_at": _iso(now)},
        {"id": "f3", "analysis_job_id": "job-1", "log_event_id": "e3", "severity": "medium", "created_at": _iso(now)},
        {"id": "f4", "analysis_job_id": "job-1", "log_event_id": "e4", "severity": "LOW", "created_at": _iso(now)},
    ])
    assert ta["critical_severity"] == 1
    assert ta["high_severity"] == 1
    assert ta["medium_severity"] == 1
    assert ta["low_severity"] == 1
    assert ta["unclassified_severity"] == 0
    assert ta["detected_threats"] == 4


def test_low_only_findings():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "low", "created_at": _iso(now)},
    ])
    assert ta["low_severity"] == 1
    assert ta["detected_threats"] == 1


def test_zero_findings():
    ta = _run([])
    assert ta["detected_threats"] == 0
    assert ta["critical_severity"] == 0
    assert ta["high_severity"] == 0
    assert ta["medium_severity"] == 0
    assert ta["low_severity"] == 0
    assert ta["unclassified_severity"] == 0


def test_findings_outside_24h_excluded():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "high", "created_at": _iso(now - timedelta(hours=25))},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e2", "severity": "low", "created_at": _iso(now - timedelta(minutes=10))},
    ])
    assert ta["high_severity"] == 0
    assert ta["low_severity"] == 1
    assert ta["detected_threats"] == 1


def test_duplicate_findings_on_same_event_counted_once_highest_severity():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "medium", "created_at": _iso(now)},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": "critical", "created_at": _iso(now)},
    ])
    assert ta["critical_severity"] == 1
    assert ta["medium_severity"] == 0
    assert ta["detected_threats"] == 1


def test_unknown_and_null_severity_excluded_from_low():
    now = datetime.now(timezone.utc)
    ta = _run([
        {"id": "f1", "analysis_job_id": "job-1", "log_event_id": "e1", "severity": None, "created_at": _iso(now)},
        {"id": "f2", "analysis_job_id": "job-1", "log_event_id": "e2", "severity": "informational", "created_at": _iso(now)},
        {"id": "f3", "analysis_job_id": "job-1", "log_event_id": "e3", "severity": "weird", "created_at": _iso(now)},
        {"id": "f4", "analysis_job_id": "job-1", "log_event_id": "e4", "severity": "low", "created_at": _iso(now)},
    ])
    assert ta["low_severity"] == 1
    assert ta["unclassified_severity"] == 3
    assert ta["detected_threats"] == 1
