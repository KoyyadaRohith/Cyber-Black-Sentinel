import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSearch,
  FileText,
  Loader2,
  Search,
} from 'lucide-react';
import {
  deriveEventClassification,
  fetchJobEvents,
  fetchJobEventStats,
  generateAndDownloadJobPdf,
  isSuspiciousEvent,
} from '../../services/logAnalysisService.js';

const STATUS_BADGE = {
  completed:
    'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35',
  processing:
    'bg-blue-100 text-[#0866E9] border-blue-200 dark:bg-[#087BFF]/20 dark:text-[#43D9F5] dark:border-[#087BFF]/35',
  failed:
    'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
};

const FORMAT_LABEL = {
  windows_event_jsonl: 'Windows Event',
  windows_event: 'Windows Event',
  zeek_jsonl: 'Zeek',
  zeek: 'Zeek',
  linux_auditd: 'Linux auditd',
  csv_log: 'CSV Log',
};

const DETECTION_PILL = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  informational: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  unassessed: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
};

function normalizeStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'partially_completed' || s === 'completed') return 'completed';
  if (s === 'failed') return 'failed';
  return 'processing';
}

function formatStatusLabel(status) {
  const norm = normalizeStatus(status);
  if (norm === 'completed') return 'Completed';
  if (norm === 'failed') return 'Failed';
  return 'Processing';
}

function formatSourceLabel(fmt) {
  if (!fmt) return '—';
  const key = String(fmt).toLowerCase();
  return FORMAT_LABEL[key] || fmt;
}

function formatTimestamp(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const RECORD_STATUS_PILL = {
  Suspicious: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  Normal: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
};

const WINDOWS_EVENT_NAMES = {
  4624: 'Successful Logon',
  4625: 'Failed Logon',
  4634: 'Logoff',
  4647: 'User Initiated Logoff',
  4648: 'Explicit Credential Logon',
  4688: 'Process Creation',
};

function formatEventLabel(ev) {
  if (ev?.event_type) return String(ev.event_type);
  const eid = String(ev?.event_id ?? '').trim();
  if (eid && WINDOWS_EVENT_NAMES[eid]) return WINDOWS_EVENT_NAMES[eid];
  return '—';
}

function deriveDisplayStatus(det) {
  return String(det?.classification || '').toLowerCase() === 'suspicious'
    ? 'Suspicious'
    : 'Normal';
}

function deriveDetectionLevel(det) {
  const sev = String(det?.severity || '').toLowerCase();
  if (sev === 'critical') return { key: 'critical', label: 'Critical' };
  if (sev === 'high') return { key: 'high', label: 'High' };
  if (sev === 'medium') return { key: 'medium', label: 'Medium' };
  if (sev === 'low') return { key: 'low', label: 'Low' };
  return deriveDisplayStatus(det) === 'Suspicious'
    ? { key: 'medium', label: 'Medium' }
    : { key: 'informational', label: 'Low' };
}

export default function AnalysedLogsTable({ job, onSelectEvent, onBack }) {
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');
  const [search, setSearch] = useState('');
  const [classification, setClassification] = useState('');
  const [jobCounts, setJobCounts] = useState({
    suspicious: null,
    normal: null,
    unprocessed: null,
  });

  const loadEvents = useCallback(
    async (page = 1) => {
      if (!job?.id) {
        setEvents([]);
        setEventsError('');
        return;
      }
      setLoading(true);
      setEventsError('');
      try {
        const cleanParams = { page, limit: 20 };
        if (search.trim()) cleanParams.search = search.trim();
        if (classification) cleanParams.classification = classification;
        const res = await fetchJobEvents(job.id, cleanParams);
        setEvents(res.items || []);
        setPagination(res.pagination || { page, limit: 20, total: 0, total_pages: 1 });
      } catch (err) {
        setEvents([]);
        const status = err?.response?.status;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'Unable to load parsed log records from the backend API.';
        setEventsError(status ? `API Error (${status}): ${msg}` : msg);
      } finally {
        setLoading(false);
      }
    },
    [job?.id, search, classification]
  );

  useEffect(() => {
    loadEvents(1);
  }, [loadEvents]);

  const loadStats = useCallback(
    (forceRefresh = false) => {
      if (!job?.id) {
        setJobCounts({ suspicious: null, normal: null, unprocessed: null });
        setStatsError('');
        return () => {};
      }
      let cancelled = false;
      setStatsError('');
      fetchJobEventStats(job.id, { forceRefresh })
        .then((st) => {
          if (!cancelled) {
            setJobCounts({
              suspicious: st.suspicious,
              normal: st.normal,
              unprocessed: st.unprocessed ?? 0,
            });
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setJobCounts({ suspicious: null, normal: null, unprocessed: null });
            const msg =
              err?.response?.data?.message ||
              err?.message ||
              'Unable to calculate logset classification counts.';
            setStatsError(msg);
          }
        });
      return () => {
        cancelled = true;
      };
    },
    [job?.id]
  );

  // Exact full-logset counts from shared cached helper (zero duplicate requests)
  useEffect(() => loadStats(false), [loadStats]);

  const handleDownloadOriginal = async () => {
    if (!job?.id || downloading) return;
    setDownloading(true);
    setDownloadMsg('');
    try {
      await generateAndDownloadJobPdf(job.id, 'Complete Analysed Logs PDF');
      setDownloadMsg('Downloaded Complete Analysed Logs PDF.');
    } catch (err) {
      setDownloadMsg(err?.response?.data?.message || err?.message || 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  if (!job) {
    return (
      <section className="cbs-dash-panel flex flex-col items-center justify-center p-10 text-center">
        <FileSearch className="h-9 w-9 text-[#0866E9]/60 dark:text-[#43D9F5]/60" />
        <p className="mt-3 text-sm font-bold text-[#0b1736] dark:text-white">
          Select an Analysis Job First
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Upload a security log or open a job from Analysed Logs to inspect parsed records.
        </p>
      </section>
    );
  }

  const statusKey = normalizeStatus(job.processing_status);
  const totalRecords = Number(job.total_events ?? 0);
  const pageSuspicious = events.filter((ev) => isSuspiciousEvent(ev)).length;
  const pageNormal = events.filter(
    (ev) => String(deriveEventClassification(ev)?.classification || '').toLowerCase() === 'normal'
  ).length;
  const suspiciousCount =
    jobCounts.suspicious !== null ? jobCounts.suspicious : pageSuspicious;
  const normalCount =
    jobCounts.normal !== null ? jobCounts.normal : pageNormal;

  return (
    <div className="space-y-5">
      {/* 1. Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-200 dark:hover:text-[#43D9F5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Log Analysis</span>
            </button>
          )}
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0b1736] sm:text-2xl dark:text-white">
              {job.original_filename}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspect parsed log records, processing metadata, and detection flags.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadOriginal}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EAF2FF]/80 px-4 py-2 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
        >
          {downloading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>Download PDF</span>
        </button>
      </div>

      {downloadMsg && (
        <p className="text-xs font-semibold text-[#0866E9] dark:text-[#43D9F5]">{downloadMsg}</p>
      )}

      {/* 2. Six Summary Cards (Two-Category Classification: Suspicious / Normal) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Status</p>
          <span
            className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              STATUS_BADGE[statusKey] || STATUS_BADGE.processing
            }`}
          >
            {formatStatusLabel(job.processing_status)}
          </span>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Source</p>
          <p className="mt-2 truncate text-sm font-extrabold text-[#0b1736] dark:text-white">
            {formatSourceLabel(job.detected_format)}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Records</p>
          <p className="mt-2 text-lg font-extrabold text-[#0b1736] dark:text-white">
            {totalRecords.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Suspicious</p>
          <p className="mt-2 text-lg font-extrabold text-red-600 dark:text-red-400">
            {eventsError || statsError ? '—' : suspiciousCount.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Normal</p>
          <p className="mt-2 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
            {eventsError || statsError ? '—' : normalCount.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Processed At</p>
          <p className="mt-2 text-xs font-bold leading-snug text-[#0b1736] dark:text-white">
            {formatTimestamp(job.completed_at || job.created_at)}
          </p>
        </div>
      </div>

      {/* 3. Parsed Log Records Table */}
      <section className="rounded-2xl border border-blue-100 bg-white shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100/80 px-5 py-4 dark:border-[#087BFF]/20">
          <div className="flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
              Parsed Log Records
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search IP, user, message..."
                className="w-56 rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
              />
            </div>

            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              aria-label="Filter parsed log records"
              className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            >
              <option value="">All Records</option>
              <option value="Suspicious">Suspicious</option>
              <option value="Normal">Normal</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="space-y-2.5 p-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          ) : eventsError ? (
            <div className="m-5 rounded-xl border border-red-200 bg-red-50/80 p-6 text-center text-xs text-red-800 dark:border-red-500/35 dark:bg-red-950/30 dark:text-red-200">
              <p className="font-bold">Failed to load parsed log records</p>
              <p className="mt-1">{eventsError}</p>
              <p className="mt-1 font-mono text-[10px] text-red-700/80 dark:text-red-300/80">
                Endpoint: GET /api/v1/log-analysis/jobs/{job.id}/events
              </p>
              <button
                type="button"
                onClick={() => {
                  loadEvents(pagination.page || 1);
                  loadStats(true);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:bg-[#0B1932] dark:text-red-300"
              >
                Retry
              </button>
            </div>
          ) : events.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No parsed log records match the current search or filter.
            </div>
          ) : (
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:bg-[#0B1932]/70 dark:text-slate-400">
                  <th className="w-14 py-3 pl-5 pr-3">#</th>
                  <th className="py-3 pr-4">Timestamp</th>
                  <th className="py-3 pr-4">Source IP</th>
                  <th className="py-3 pr-4">Destination IP</th>
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Detection</th>
                  <th className="py-3 pr-5">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {events.map((ev) => {
                  const det = deriveEventClassification(ev);
                  const displayStatus = deriveDisplayStatus(det);
                  const level = deriveDetectionLevel(det);
                  const sourceIp =
                    ev.source_ip || ev.normalised_event?.source_ip || '—';
                  const destIp =
                    ev.destination_ip ||
                    ev.normalised_event?.destination_ip ||
                    ev.normalised_event?.dest_ip ||
                    'Not available';

                  return (
                    <tr
                      key={ev.id}
                      className="transition-colors hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5"
                    >
                      <td className="py-3.5 pl-5 pr-3 font-medium text-slate-500">
                        {ev.record_index}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-200">
                        {formatTimestamp(ev.event_timestamp)}
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-slate-700 dark:text-slate-200">
                        {sourceIp}
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-slate-700 dark:text-slate-200">
                        {destIp}
                      </td>
                      <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-200">
                        {ev.username || '—'}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-[#0b1736] dark:text-white">
                        {formatEventLabel(ev)}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                            RECORD_STATUS_PILL[displayStatus]
                          }`}
                        >
                          {displayStatus}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                            DETECTION_PILL[level.key]
                          }`}
                        >
                          {level.label}
                        </span>
                      </td>
                      <td className="py-3.5 pr-5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectEvent && onSelectEvent(ev)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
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

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs dark:border-white/10">
          <span className="text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.total_pages || 1} ({pagination.total || 0} records)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => loadEvents(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= (pagination.total_pages || 1) || loading}
              onClick={() => loadEvents(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
