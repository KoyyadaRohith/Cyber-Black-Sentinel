import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, Eye, Loader2, Search, ShieldAlert } from 'lucide-react';
import {
  deriveEventClassification,
  fetchJobEventStats,
  generateAndDownloadJobPdf,
} from '../../../../services/logAnalysisService.js';
import AnalysisHistoryTable from '../../AnalysisHistoryTable.jsx';
import EventDetailDrawer from '../../EventDetailDrawer.jsx';

const SEVERITY_PILL = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  informational: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
};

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

export default function ThreatIntelligenceWorkspace({
  activeJob,
  initialSelectedJob = null,
  findings = [],
  refreshToken = 0,
  onSelectJob,
  onJobDeleted,
}) {
  const [selectedJob, setSelectedJob] = useState(initialSelectedJob);
  const [suspiciousEvents, setSuspiciousEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [inspectedEvent, setInspectedEvent] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');

  const handleDownloadPdf = async () => {
    if (!selectedJob?.id || downloading) return;
    setDownloading(true);
    setDownloadMsg('');
    try {
      await generateAndDownloadJobPdf(selectedJob.id, 'Security Findings PDF', {
        classification: 'Suspicious',
      });
      setDownloadMsg('Downloaded Security Findings PDF.');
    } catch (err) {
      setDownloadMsg(err?.response?.data?.message || err?.message || 'PDF download failed.');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (initialSelectedJob && !selectedJob) {
      setSelectedJob(initialSelectedJob);
    }
  }, [initialSelectedJob, selectedJob]);

  useEffect(() => {
    if (!selectedJob?.id) {
      setSuspiciousEvents([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchJobEventStats(selectedJob.id)
      .then((st) => {
        if (!cancelled) setSuspiciousEvents(st.suspiciousEvents || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setSuspiciousEvents([]);
          setError(err?.response?.data?.message || 'Unable to load security findings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedJob?.id, refreshToken]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suspiciousEvents;
    return suspiciousEvents.filter((ev) => {
      const det = deriveEventClassification(ev);
      const hay = [
        ev.source_ip,
        ev.username,
        ev.event_type,
        det.reason,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [suspiciousEvents, search]);

  if (inspectedEvent && selectedJob) {
    return (
      <EventDetailDrawer
        event={inspectedEvent}
        findings={findings}
        job={selectedJob}
        backLabel="Back to Security Findings"
        onClose={() => setInspectedEvent(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {!selectedJob && (
        <AnalysisHistoryTable
          title="All Log Sets"
          showRiskCounts
          activeJobId={activeJob?.id}
          refreshToken={refreshToken}
          onSelectJob={(job) => {
            onSelectJob?.(job);
            setSelectedJob(job);
            setInspectedEvent(null);
            setSearch('');
          }}
          onJobDeleted={(id, rem) => {
            if (selectedJob?.id === id) {
              setSelectedJob(null);
              setInspectedEvent(null);
            }
            onJobDeleted?.(id, rem);
          }}
        />
      )}

      {selectedJob && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedJob(null);
                  setInspectedEvent(null);
                  setSearch('');
                  onSelectJob?.(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to All Log Sets</span>
              </button>
              <div>
                <h3 className="text-base font-extrabold text-[#0b1736] dark:text-white">
                  {selectedJob.original_filename}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {suspiciousEvents.length} suspicious finding(s) matching Analysed Logs.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search IP, user, reason..."
                  className="w-full rounded-xl border border-blue-200/80 bg-white py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EAF2FF]/80 px-4 py-1.5 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
              >
                {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          {downloadMsg && (
            <p className="text-xs font-semibold text-[#0866E9] dark:text-[#43D9F5]">
              {downloadMsg}
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <section className="rounded-2xl border border-blue-200/80 bg-white shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="space-y-2.5 p-5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  <ShieldAlert className="mx-auto mb-2 h-7 w-7 text-[#0866E9]/50" />
                  No suspicious security findings in this logset.
                </div>
              ) : (
                <table className="w-full min-w-[1000px] text-left text-xs">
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
                      <th className="py-3 pr-4">Reason</th>
                      <th className="py-3 pr-5">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filtered.map((ev) => {
                      const det = deriveEventClassification(ev);
                      const destIp =
                        ev.destination_ip ||
                        ev.normalised_event?.destination_ip ||
                        ev.normalised_event?.dest_ip ||
                        '—';
                      return (
                        <tr key={ev.id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                          <td className="py-3.5 pl-5 pr-3 font-medium text-slate-500">
                            {ev.record_index}
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-200">
                            {formatTimestamp(ev.event_timestamp)}
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-slate-700 dark:text-slate-200">
                            {ev.source_ip || ev.normalised_event?.source_ip || '—'}
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-slate-700 dark:text-slate-200">
                            {destIp}
                          </td>
                          <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-200">
                            {ev.username || '—'}
                          </td>
                          <td className="py-3.5 pr-4 font-medium text-[#0b1736] dark:text-white">
                            {ev.event_type || '—'}
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-red-700 dark:bg-red-500/20 dark:text-red-300">
                              Suspicious
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            {(() => {
                              const sevKey = String(det.severity || 'medium').toLowerCase();
                              const sevLabel =
                                sevKey === 'critical'
                                  ? 'Critical'
                                  : sevKey === 'high'
                                    ? 'High'
                                    : sevKey === 'medium'
                                      ? 'Medium'
                                      : 'Low';
                              return (
                                <span
                                  className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                                    SEVERITY_PILL[sevKey] || SEVERITY_PILL.low
                                  }`}
                                >
                                  {sevLabel}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="max-w-[260px] truncate py-3.5 pr-4 text-slate-600 dark:text-slate-300" title={det.reason || ''}>
                            {det.reason || '—'}
                          </td>
                          <td className="py-3.5 pr-5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectedEvent(ev)}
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
          </section>
        </div>
      )}
    </div>
  );
}
