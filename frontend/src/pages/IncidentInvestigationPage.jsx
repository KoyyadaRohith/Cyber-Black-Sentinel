import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  Flame,
  Globe,
  Loader2,
  MessageSquarePlus,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchUserProfile } from '../services/dashboardService.js';
import {
  INCIDENT_STATUSES,
  addIncidentActivity,
  addIncidentNote,
  downloadNotesTxt,
  fetchIncidentInvestigation,
  formatIncidentStatusLabel,
  generateAndDownloadIncidentPdf,
  generateAndDownloadNotesPdf,
  updateIncident,
} from '../services/incidentService.js';
import { lookupLogXIP } from '../services/logxThreatIntelligenceService.js';

const SEV_BADGE = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
};

const DET_BADGE = {
  Suspicious: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-500/30',
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
};

const INC_STATUS_BADGE = {
  open: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-500/30',
  investigating: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500/30',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
};

const PAGE_SIZE = 10;

export default function IncidentInvestigationPage() {
  const { incidentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [profile, setProfile] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Status & completion modal
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [resolutionModalOpen, setResolutionModalOpen] = useState(false);
  const [resolutionText, setResolutionText] = useState('');
  const [resolutionError, setResolutionError] = useState('');

  // Exports
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [downloadingNotesPdf, setDownloadingNotesPdf] = useState(false);

  // Notes state
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  // Threat Intelligence side panel state
  const [selectedTiIp, setSelectedTiIp] = useState('');
  const [lookingUpIp, setLookingUpIp] = useState('');
  const [tiLiveResults, setTiLiveResults] = useState({});
  const [tiPanelError, setTiPanelError] = useState('');

  // Log records table state (with debounced search)
  const [logSearch, setLogSearch] = useState('');
  const [debouncedLogSearch, setDebouncedLogSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [sortField, setSortField] = useState('record_number');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [inspectedLog, setInspectedLog] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedLogSearch(logSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [logSearch]);

  const analystName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'SOC Analyst';

  const loadInvestigation = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchIncidentInvestigation(incidentId, { signal });
      if (signal?.aborted) return;
      setData(res);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.name === 'AbortError' || signal?.aborted) {
        return;
      }
      setError(err?.response?.data?.message || 'Unable to load incident investigation.');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [incidentId]);

  useEffect(() => {
    fetchUserProfile().then(setProfile).catch(() => {});
  }, []);

  useEffect(() => {
    // Prevent stale data flash when switching incidents
    setData(null);
    setInspectedLog(null);
    setSelectedTiIp('');
    setPage(1);
    const controller = new AbortController();
    loadInvestigation(controller.signal);
    return () => controller.abort();
  }, [loadInvestigation]);

  const applyStatusUpdate = async (newStatus, extra = {}) => {
    setUpdatingStatus(true);
    setError('');
    setStatusMessage('');
    try {
      await updateIncident(incidentId, {
        status: newStatus,
        analyst_name: analystName,
        analyst_email: user?.email || '',
        ...extra,
      });
      await loadInvestigation();
      setStatusMessage(`Incident status updated to ${formatIncidentStatusLabel(newStatus)}.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update incident status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStatusSelect = (newStatus) => {
    if (!data?.incident || updatingStatus || newStatus === data.incident.status) return;
    if (newStatus === 'resolved') {
      setResolutionText('');
      setResolutionError('');
      setResolutionModalOpen(true);
      return;
    }
    applyStatusUpdate(newStatus);
  };

  const handleConfirmComplete = async (e) => {
    e.preventDefault();
    const trimmed = resolutionText.trim();
    if (!trimmed) {
      setResolutionError('Please enter a final investigation summary or resolution note.');
      return;
    }
    setResolutionModalOpen(false);
    await applyStatusUpdate('resolved', { resolution_note: trimmed });
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    setNoteError('');
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setNoteError('Please enter an investigation note before saving.');
      return;
    }
    setSavingNote(true);
    try {
      await addIncidentNote(incidentId, {
        content: trimmed,
        analyst_name: analystName,
        analyst_email: user?.email || '',
      });
      setNoteInput('');
      await loadInvestigation();
      setStatusMessage('Investigation note saved.');
    } catch (err) {
      setNoteError(err?.response?.data?.message || 'Failed to save investigation note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleInvestigateIp = async (ip) => {
    if (!ip || lookingUpIp) return;
    setLookingUpIp(ip);
    setTiPanelError('');
    try {
      const result = await lookupLogXIP(ip);
      setTiLiveResults((prev) => ({ ...prev, [ip]: result }));
      await addIncidentActivity(incidentId, {
        activity_type: 'ti_lookup',
        title: `Threat Intelligence lookup performed`,
        detail: `Investigated IP ${ip} (${result?.ip_classification || 'checked'}).`,
      }).catch(() => {});
      await loadInvestigation();
      setStatusMessage(`Threat Intelligence lookup completed for ${ip}.`);
    } catch (err) {
      setTiPanelError(
        err?.response?.data?.message || `Unable to complete Threat Intelligence lookup for ${ip}.`
      );
    } finally {
      setLookingUpIp('');
    }
  };

  const handleDownloadCompleteReport = async () => {
    setDownloadingReport(true);
    setError('');
    try {
      await generateAndDownloadIncidentPdf(incidentId);
      setStatusMessage('Complete incident report PDF downloaded.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to download complete incident report.');
    } finally {
      setDownloadingReport(false);
    }
  };

  const handleDownloadNotesPdf = async () => {
    setDownloadingNotesPdf(true);
    setError('');
    try {
      await generateAndDownloadNotesPdf(incidentId);
      setStatusMessage('Investigation notes PDF downloaded.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to download notes PDF.');
    } finally {
      setDownloadingNotesPdf(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const raw = data?.logs || [];
    const q = debouncedLogSearch.trim().toLowerCase();
    const list = raw.filter((row) => {
      if (statusFilter && row.detection_status !== statusFilter) return false;
      if (severityFilter && String(row.severity || '').toLowerCase() !== severityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(row.record_number || '').includes(q) ||
        String(row.event_id || '').toLowerCase().includes(q) ||
        String(row.event_name || '').toLowerCase().includes(q) ||
        String(row.source_ip || '').toLowerCase().includes(q) ||
        String(row.destination_ip || '').toLowerCase().includes(q) ||
        String(row.username || '').toLowerCase().includes(q) ||
        String(row.hostname || '').toLowerCase().includes(q)
      );
    });

    const dir = sortDir === 'desc' ? -1 : 1;
    const sevOrder = { critical: 4, high: 3, medium: 2, low: 1, 'n/a': 0 };
    return [...list].sort((a, b) => {
      if (sortField === 'record_number') {
        return (Number(a.record_number || 0) - Number(b.record_number || 0)) * dir;
      }
      if (sortField === 'risk_score') {
        return (Number(a.risk_score ?? -1) - Number(b.risk_score ?? -1)) * dir;
      }
      if (sortField === 'severity') {
        const ra = sevOrder[String(a.severity || 'n/a').toLowerCase()] ?? 0;
        const rb = sevOrder[String(b.severity || 'n/a').toLowerCase()] ?? 0;
        return (ra - rb) * dir;
      }
      return String(a[sortField] || '').localeCompare(String(b[sortField] || '')) * dir;
    });
  }, [data?.logs, debouncedLogSearch, statusFilter, severityFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const pagedLogs = useMemo(
    () => filteredLogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredLogs, page]
  );

  const incident = data?.incident;
  const logset = data?.logset;
  const summary = data?.summary;
  const tiIndicators = data?.threat_indicators || [];
  const activeTiIndicator =
    tiIndicators.find((ind) => ind.ip === selectedTiIp) || tiIndicators[0] || null;
  const notes = data?.notes || [];
  const resolutionSummary = data?.resolution_summary;

  const totalLogs = summary?.total_logs ?? 0;
  const distItems = [
    { label: 'Normal', count: summary?.normal_logs ?? 0, color: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Suspicious', count: summary?.suspicious_logs ?? 0, color: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
  ];

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  return (
    <DashboardLayout activeModuleId="incident-management" profile={profile}>
      <div className="space-y-5">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => navigate('/incidents')}
            className="hover:text-[#0866E9] dark:hover:text-[#43D9F5]"
          >
            Incident Management
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">
            {incident?.incident_number || 'Logset Investigation'}
          </span>
        </nav>

        {/* Dedicated Separate Log Record Inspect View */}
        {inspectedLog ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInspectedLog(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Investigation</span>
              </button>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                Record #{inspectedLog.record_number} &bull; {incident?.incident_number || ''}
              </span>
            </div>

            <section className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#071530] via-[#0B224B] to-[#083B7A] p-5 text-white shadow-md dark:border-[#087BFF]/35">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-blue-200">
                    Log Record Inspection
                  </p>
                  <h1 className="mt-1 text-xl font-bold sm:text-2xl">
                    {inspectedLog.event_name || 'N/A'}
                  </h1>
                  <p className="mt-1 font-mono text-xs text-blue-200/90">
                    {inspectedLog.event_timestamp
                      ? new Date(inspectedLog.event_timestamp).toLocaleString()
                      : 'N/A'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${DET_BADGE[inspectedLog.detection_status] || DET_BADGE.Normal}`}>
                    {inspectedLog.detection_status || 'Normal'}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                    {inspectedLog.severity || 'N/A'}
                  </span>
                </div>
              </div>
            </section>

            <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
              <h2 className="text-sm font-semibold text-[#0b1736] dark:text-white">
                Event &amp; Detection Details
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Event ID</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">{inspectedLog.event_id || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Source IP</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">{inspectedLog.source_ip || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Destination IP</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">{inspectedLog.destination_ip || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">User</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">{inspectedLog.username || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Host</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">{inspectedLog.hostname || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Protocol / Ports</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">
                    {inspectedLog.protocol || 'N/A'} ({inspectedLog.source_port ?? 'N/A'} → {inspectedLog.destination_port ?? 'N/A'})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Risk / TI Score</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">
                    {inspectedLog.risk_score ?? 'N/A'} / {inspectedLog.threat_intel_score || 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">ML Prediction</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">{inspectedLog.ml_prediction || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">RF / DT / IF / Freq</p>
                  <p className="mt-0.5 font-mono text-[#0b1736] dark:text-white">
                    {inspectedLog.ml_details?.rf_score ?? 'N/A'} / {inspectedLog.ml_details?.dt_score ?? 'N/A'} / {inspectedLog.ml_details?.if_score ?? 'N/A'} / {inspectedLog.ml_details?.freq_score ?? 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Evidence Strength</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">{inspectedLog.ml_details?.evidence_strength || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Auth / Event Type</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">
                    {inspectedLog.auth_type || inspectedLog.event_type || 'N/A'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold text-slate-500">Matched Patterns</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">
                    {inspectedLog.ml_details?.matched_patterns?.length
                      ? inspectedLog.ml_details.matched_patterns.join(', ')
                      : 'N/A'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold text-slate-500">Detection Reason</p>
                  <p className="mt-0.5 text-[#0b1736] dark:text-white">
                    {inspectedLog.detection_reason || inspectedLog.ml_details?.detection_reason || 'N/A'}
                  </p>
                </div>
              </div>
            </section>

            {inspectedLog.findings?.length > 0 && (
              <section className="cbs-dash-panel rounded-2xl border border-red-200/80 bg-white/95 p-5 shadow-xs dark:border-red-500/30 dark:bg-[#071329]/95">
                <h2 className="text-sm font-semibold text-red-700 dark:text-red-300">
                  Detection Findings ({inspectedLog.findings.length})
                </h2>
                <ul className="mt-3 space-y-2 text-xs">
                  {inspectedLog.findings.map((f) => (
                    <li key={f.id} className="rounded-xl bg-red-50/70 p-3 text-slate-700 dark:bg-red-950/30 dark:text-slate-200">
                      <span className="font-semibold uppercase text-red-700 dark:text-red-300">[{f.severity}]</span>{' '}
                      <span className="font-semibold">{f.title}:</span> {f.description}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                <h2 className="mb-2 text-sm font-semibold text-[#0b1736] dark:text-white">
                  Normalised / Parsed Event
                </h2>
                <pre className="max-h-96 overflow-auto rounded-xl border border-blue-100 bg-[#F5F8FF] p-3 font-mono text-[11px] text-[#0b1736] dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-blue-100">
                  {JSON.stringify(inspectedLog.normalised_event || {}, null, 2)}
                </pre>
              </section>
              <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                <h2 className="mb-2 text-sm font-semibold text-[#0b1736] dark:text-white">
                  Raw Log Data
                </h2>
                <pre className="max-h-96 overflow-auto rounded-xl border border-blue-100 bg-[#F5F8FF] p-3 font-mono text-[11px] text-[#0b1736] dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-blue-100">
                  {JSON.stringify(inspectedLog.raw_event || {}, null, 2)}
                </pre>
              </section>
            </div>
          </div>
        ) : (
        <>
        {/* Top Bar: Back + Status + Complete Report */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/incidents')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Incidents</span>
          </button>

          {incident && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-blue-200/90 bg-white px-3 py-1.5 text-xs dark:border-[#087BFF]/30 dark:bg-[#071329]">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Status:</span>
                <select
                  aria-label="Update incident status"
                  disabled={updatingStatus}
                  value={incident.status}
                  onChange={(e) => handleStatusSelect(e.target.value)}
                  className="bg-transparent font-semibold text-[#0b1736] outline-none dark:text-white"
                >
                  {INCIDENT_STATUSES.map((s) => (
                    <option key={s.id} value={s.id} className="dark:bg-[#081730]">
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={downloadingReport}
                onClick={handleDownloadCompleteReport}
                className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {downloadingReport ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download Complete Incident Report</span>
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <div className="rounded-xl border border-blue-200 bg-[#EAF2FF] px-4 py-2.5 text-xs font-semibold text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
            {statusMessage}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/60" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/60" />
              ))}
            </div>
          </div>
        ) : !incident ? null : (
          <>
            {/* 1. Incident Header */}
            <section className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#071530] via-[#0B224B] to-[#083B7A] p-5 text-white shadow-md dark:border-[#087BFF]/35">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono font-semibold text-[#43D9F5]">
                      {incident.incident_number || incident.id?.slice(0, 8)}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 font-semibold capitalize ${SEV_BADGE[(incident.severity || 'medium').toLowerCase()] || SEV_BADGE.medium}`}>
                      {incident.severity || 'medium'}
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 font-semibold ${INC_STATUS_BADGE[(incident.status || 'open').toLowerCase()] || INC_STATUS_BADGE.open}`}>
                      {formatIncidentStatusLabel(incident.status)}
                    </span>
                  </div>
                  <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
                    {incident.title}
                  </h1>
                  <p className="mt-1 max-w-3xl text-xs text-blue-100/90 sm:text-sm">
                    {incident.description}
                  </p>
                  <p className="mt-2.5 text-[11px] text-blue-200/85">
                    Created: {incident.created_at ? new Date(incident.created_at).toLocaleString() : 'N/A'}
                    &nbsp;&bull;&nbsp;
                    Updated: {incident.updated_at ? new Date(incident.updated_at).toLocaleString() : 'N/A'}
                  </p>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs backdrop-blur-md">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-blue-200">
                    Original Logset
                  </p>
                  <p className="mt-0.5 font-semibold text-white">
                    {logset?.original_filename || incident.logset_name || 'N/A'}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-blue-200/90">
                    Job ID: {incident.analysis_job_id || 'N/A'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-blue-200/85">
                    Format: {logset?.detected_format || 'N/A'}
                  </p>
                </div>
              </div>
            </section>

            {/* 2. Logset Overview Cards */}
            <section aria-label="Logset investigation overview" className="space-y-3">
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Total Logs', value: totalLogs, icon: FileText, tone: 'text-[#0866E9] dark:text-[#43D9F5]' },
                  { label: 'Suspicious Logs', value: summary?.suspicious_logs ?? 0, icon: ShieldAlert, tone: 'text-red-600 dark:text-red-400' },
                  { label: 'Normal Logs', value: summary?.normal_logs ?? 0, icon: CheckCircle2, tone: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Highest Severity', value: summary?.highest_severity || 'N/A', icon: Flame, tone: 'text-orange-600 dark:text-orange-400' },
                  {
                    label: 'Overall Assessment',
                    value: summary?.overall_assessment || 'N/A',
                    icon: summary?.overall_assessment === 'Suspicious' ? ShieldAlert : summary?.overall_assessment === 'Normal' ? ShieldCheck : AlertTriangle,
                    tone:
                      summary?.overall_assessment === 'Suspicious'
                        ? 'text-red-600 dark:text-red-400'
                        : summary?.overall_assessment === 'Normal'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {card.label}
                        </span>
                        <Icon className={`h-4 w-4 shrink-0 ${card.tone}`} />
                      </div>
                      <p className="mt-2 text-lg font-bold text-[#0b1736] dark:text-white sm:text-xl">
                        {card.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              {summary?.overall_assessment === 'Normal' &&
                ['Critical', 'High'].includes(summary?.highest_severity) && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Note: Although the majority of records are Normal, this logset contains a{' '}
                      <strong>{summary.highest_severity}</strong> severity finding. Review suspicious rows carefully.
                    </span>
                  </div>
                )}
            </section>

            {/* 3. Detection Distribution */}
            <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0b1736] dark:text-white">
                  Detection Distribution
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {totalLogs} total analysed record{totalLogs === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1932]">
                {totalLogs > 0 &&
                  distItems.map((item) => {
                    const pct = (item.count / totalLogs) * 100;
                    if (pct <= 0) return null;
                    return (
                      <div
                        key={item.label}
                        className={item.color}
                        style={{ width: `${pct}%` }}
                        title={`${item.label}: ${item.count} (${Math.round(pct)}%)`}
                      />
                    );
                  })}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                {distItems.map((item) => {
                  const pct = totalLogs > 0 ? Math.round((item.count / totalLogs) * 100) : 0;
                  return (
                    <div key={item.label} className="flex items-center justify-between rounded-lg bg-[#F5F8FF] px-3 py-2 dark:bg-[#0B1932]">
                      <span className={`font-semibold ${item.text}`}>{item.label}</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 4. Parsed Log Records Table */}
            <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
                  <FileText className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                  <span>Parsed Log Records</span>
                </h2>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={logSearch}
                      onChange={(e) => {
                        setLogSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search IP, user, message..."
                      aria-label="Search log records"
                      className="w-56 rounded-full border border-blue-200/80 bg-white py-1.5 pr-3 pl-8 text-xs text-[#0b1736] placeholder-slate-400 outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by detection status"
                    className="rounded-xl border border-blue-200/80 bg-white px-3 py-1.5 text-xs font-medium text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                  >
                    <option value="">All Records</option>
                    <option value="Suspicious">Suspicious</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                {pagedLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                    {logset
                      ? 'No log records match the current filters.'
                      : 'No analysed logset is linked to this incident.'}
                  </div>
                ) : (
                  <table className="w-full min-w-[900px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                        <th className="cursor-pointer pb-3 pr-3" onClick={() => handleSort('record_number')}>
                          # {sortField === 'record_number' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                        <th className="cursor-pointer pb-3 pr-3" onClick={() => handleSort('event_timestamp')}>
                          TIMESTAMP
                        </th>
                        <th className="pb-3 pr-3">SOURCE IP</th>
                        <th className="pb-3 pr-3">DESTINATION IP</th>
                        <th className="pb-3 pr-3">USER</th>
                        <th className="cursor-pointer pb-3 pr-3" onClick={() => handleSort('event_name')}>
                          EVENT
                        </th>
                        <th className="cursor-pointer pb-3 pr-3" onClick={() => handleSort('detection_status')}>
                          STATUS
                        </th>
                        <th className="cursor-pointer pb-3 pr-3" onClick={() => handleSort('severity')}>
                          DETECTION
                        </th>
                        <th className="pb-3 text-right">INSPECT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {pagedLogs.map((row) => {
                        const sevRaw = String(row.severity || '').toLowerCase();
                        const detectionLabel =
                          sevRaw && sevRaw !== 'n/a' && sevRaw !== 'informational'
                            ? row.severity
                            : row.detection_status === 'Normal'
                            ? 'Info'
                            : 'N/A';
                        const detectionClass =
                          sevRaw === 'critical'
                            ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                            : sevRaw === 'high'
                            ? 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                            : sevRaw === 'medium'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : sevRaw === 'low'
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300';
                        const formattedTime = row.event_timestamp
                          ? new Date(row.event_timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—';
                        return (
                          <tr
                            key={row.id}
                            className="transition hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5"
                          >
                            <td className="py-3 pr-3 font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {row.record_number}
                            </td>
                            <td className="py-3 pr-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {formattedTime}
                            </td>
                            <td className="py-3 pr-3 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {row.source_ip || '—'}
                            </td>
                            <td className="py-3 pr-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {row.destination_ip || '—'}
                            </td>
                            <td className="py-3 pr-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {row.username || '—'}
                            </td>
                            <td className="max-w-[200px] truncate py-3 pr-3 font-semibold text-[#0b1736] dark:text-white">
                              {row.event_name || '—'}
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${DET_BADGE[row.detection_status] || DET_BADGE.Normal}`}>
                                {row.detection_status || 'Normal'}
                              </span>
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${detectionClass}`}>
                                {detectionLabel}
                              </span>
                            </td>
                            <td className="py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setInspectedLog(row)}
                                className="inline-flex items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Inspect</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Page {page} of {totalPages}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Two-Column Workspace: Left (Investigation Notes) + Right (Threat Intelligence Side Panel) */}
            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
              <div className="flex h-full flex-col lg:col-span-8">
                {/* Investigation Notes */}
                <section className="cbs-dash-panel flex h-full flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
                      <MessageSquarePlus className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span>Investigation Notes ({notes.length})</span>
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadNotesTxt(incident, notes)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>TXT</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingNotesPdf}
                        onClick={handleDownloadNotesPdf}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0866E9] hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-[#43D9F5]"
                      >
                        {downloadingNotesPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>

                  {resolutionSummary && (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-500/30 dark:bg-emerald-950/30">
                      <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Final Resolution Summary
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                        {resolutionSummary.content}
                      </p>
                    </div>
                  )}

                  <form onSubmit={handleSaveNote} className="mt-3 space-y-2.5">
                    <textarea
                      rows={5}
                      value={noteInput}
                      onChange={(e) => {
                        setNoteInput(e.target.value);
                        if (noteError) setNoteError('');
                      }}
                      placeholder="Add investigation findings, analyst observations, containment steps..."
                      className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                    />
                    {noteError && (
                      <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{noteError}</p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingNote}
                        className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
                      >
                        {savingNote && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Save Note</span>
                      </button>
                    </div>
                  </form>

                  <div className="mt-4 flex flex-1 flex-col space-y-2.5">
                    {notes.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-blue-200 p-4 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                        No investigation notes recorded yet. Previous notes are always preserved.
                      </p>
                    ) : (
                      notes.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-3 text-xs dark:border-[#087BFF]/20 dark:bg-[#0B1932]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-[#0b1736] dark:text-white">
                              {n.analyst_name}
                              {n.is_resolution && (
                                <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                  Resolution
                                </span>
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3 w-3" />
                              {n.created_at ? new Date(n.created_at).toLocaleString() : 'N/A'}
                            </span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                            {n.content}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* 6. Threat Intelligence Side Panel */}
              <aside className="flex h-full flex-col lg:col-span-4">
                <section className="cbs-dash-panel flex h-full flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
                      <Globe className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span>Threat Intelligence</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/threat-intelligence')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                    >
                      <span>Open Module</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Select an IP from this logset to view details or run a manual lookup.
                  </p>

                  {tiPanelError && (
                    <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
                      {tiPanelError}
                    </p>
                  )}

                  {tiIndicators.length === 0 ? (
                    <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-blue-200 p-5 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                      No source IP indicators found in this logset.
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-1 flex-col gap-3">
                      <div>
                        <label htmlFor="ti-ip-select" className="mb-1.5 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Select IP Address ({tiIndicators.length})
                        </label>
                        <select
                          id="ti-ip-select"
                          value={activeTiIndicator?.ip || ''}
                          onChange={(e) => {
                            setSelectedTiIp(e.target.value);
                            setTiPanelError('');
                          }}
                          className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 font-mono text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                        >
                          {tiIndicators.map((ind) => (
                            <option key={ind.ip} value={ind.ip}>
                              {ind.ip} ({ind.internal_event_count} event{ind.internal_event_count === 1 ? '' : 's'})
                            </option>
                          ))}
                        </select>
                      </div>

                      {activeTiIndicator && (() => {
                        const ind = activeTiIndicator;
                        const live = tiLiveResults[ind.ip];
                        const ipClass = live?.ip_classification || ind.ip_classification || 'Not classified yet';
                        const vtMal = live?.virustotal?.malicious ?? ind.virustotal?.malicious;
                        const abuseScore =
                          live?.abuseipdb?.abuse_confidence_score ??
                          ind.abuseipdb?.abuse_confidence_score;
                        const combined =
                          live?.combined_assessment?.classification ||
                          live?.combined_assessment?.assessment ||
                          ind.combined_assessment ||
                          'Not evaluated';
                        const busy = lookingUpIp === ind.ip;

                        return (
                          <div className="flex flex-1 flex-col rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 text-xs dark:border-[#087BFF]/20 dark:bg-[#0B1932]">
                            <div className="flex items-center justify-between gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
                              <span className="font-mono text-sm font-bold text-[#0b1736] dark:text-white">
                                {ind.ip}
                              </span>
                              <button
                                type="button"
                                disabled={Boolean(lookingUpIp)}
                                onClick={() => handleInvestigateIp(ind.ip)}
                                className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                              >
                                {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                                <span>{busy ? 'Checking...' : 'Investigate'}</span>
                              </button>
                            </div>
                            <dl className="mt-3 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <dt className="font-semibold text-slate-500 dark:text-slate-400">Classification</dt>
                                <dd className="text-right font-medium text-[#0b1736] dark:text-white">{ipClass}</dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="font-semibold text-slate-500 dark:text-slate-400">VirusTotal</dt>
                                <dd className="text-right font-mono text-[#0b1736] dark:text-white">
                                  {vtMal !== null && vtMal !== undefined ? `${vtMal} malicious` : 'N/A'}
                                </dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="font-semibold text-slate-500 dark:text-slate-400">AbuseIPDB</dt>
                                <dd className="text-right font-mono text-[#0b1736] dark:text-white">
                                  {abuseScore !== null && abuseScore !== undefined ? `${abuseScore}% confidence` : 'N/A'}
                                </dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="font-semibold text-slate-500 dark:text-slate-400">Combined Assessment</dt>
                                <dd className="text-right font-medium text-[#0b1736] dark:text-white">{combined}</dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="font-semibold text-slate-500 dark:text-slate-400">Internal Evidence</dt>
                                <dd className="text-right text-[#0b1736] dark:text-white">
                                  {ind.internal_event_count} event{ind.internal_event_count === 1 ? '' : 's'},{' '}
                                  {ind.internal_finding_count} finding{ind.internal_finding_count === 1 ? '' : 's'}
                                </dd>
                              </div>
                            </dl>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </section>
              </aside>
            </div>
          </>
        )}

        {/* Completion Resolution Note Modal */}
        </>
        )}
        {resolutionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="resolution-modal-heading"
              className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]"
            >
              <div className="flex items-start justify-between gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
                <div>
                  <h3 id="resolution-modal-heading" className="text-base font-bold text-[#0b1736] dark:text-white">
                    Complete Incident Investigation
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Provide a final investigation summary or resolution note before marking Completed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResolutionModalOpen(false)}
                  aria-label="Close completion modal"
                  className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleConfirmComplete} className="mt-4 space-y-3 text-xs">
                <textarea
                  rows={4}
                  value={resolutionText}
                  onChange={(e) => {
                    setResolutionText(e.target.value);
                    if (resolutionError) setResolutionError('');
                  }}
                  placeholder="Summarize root cause, findings, containment actions, and final conclusion..."
                  className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                />
                {resolutionError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                    {resolutionError}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResolutionModalOpen(false)}
                    className="rounded-xl border border-blue-200 bg-white px-4 py-2 font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cbs-btn-primary rounded-xl px-4 py-2 font-semibold"
                  >
                    Mark Completed
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
