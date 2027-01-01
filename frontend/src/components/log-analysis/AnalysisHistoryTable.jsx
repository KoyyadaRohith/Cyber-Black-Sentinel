import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteAnalysisJob,
  fetchAnalysisJobs,
  fetchJobEventStats,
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

function normalizeDisplayStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'partially_completed' || s === 'completed') return 'completed';
  if (s === 'failed') return 'failed';
  return 'processing';
}

function formatStatusLabel(status) {
  const norm = normalizeDisplayStatus(status);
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
  return Number.isNaN(d.getTime()) ? String(ts) : d.toLocaleString();
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AnalysisHistoryTable({
  activeJobId,
  onSelectJob,
  onJobDeleted,
  compact = false,
  title,
  onViewAll,
  refreshToken = 0,
  summaryModalOnly = false,
  hideActions = false,
  showRiskCounts = false,
}) {
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmJob, setConfirmJob] = useState(null);
  const [detailsJob, setDetailsJob] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [riskCountsMap, setRiskCountsMap] = useState({});
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    sort: 'newest',
  });

  const loadJobs = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const clean = { page, limit: compact ? 5 : 10 };
        if (filters.search.trim()) clean.search = filters.search.trim();
        if (filters.status) clean.status = filters.status;
        const res = await fetchAnalysisJobs(clean);
        setJobs(res.items || []);
        setPagination(res.pagination || { page, limit: 10, total: 0, total_pages: 1 });
      } catch {
        setJobs([]);
      } finally {
        setLoading(false);
      }
    },
    [compact, filters.search, filters.status, refreshToken]
  );

  useEffect(() => {
    loadJobs(1);
  }, [loadJobs]);

  useEffect(() => {
    if (!showRiskCounts || jobs.length === 0) return;
    let cancelled = false;
    (async () => {
      const next = {};
      await Promise.all(
        jobs.map(async (j) => {
          try {
            const st = await fetchJobEventStats(j.id);
            next[j.id] = {
              suspicious: st.suspicious,
              normal: st.normal,
              risk: st.suspicious,
              highestSeverity: st.highestSeverity || (st.suspicious > 0 ? 'medium' : 'low'),
            };
          } catch {
            next[j.id] = { suspicious: 0, normal: 0, risk: 0, highestSeverity: 'low' };
          }
        })
      );
      if (!cancelled) setRiskCountsMap((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
  }, [showRiskCounts, jobs]);

  const sortedJobs = useMemo(() => {
    const arr = [...jobs];
    arr.sort((a, b) => {
      const ta = new Date(a.completed_at || a.created_at || 0).getTime();
      const tb = new Date(b.completed_at || b.created_at || 0).getTime();
      return filters.sort === 'oldest' ? ta - tb : tb - ta;
    });
    return arr;
  }, [jobs, filters.sort]);

  const handleConfirmDelete = async () => {
    if (!confirmJob) return;
    const target = confirmJob;
    setDeletingId(target.id);
    setDeleteError('');
    try {
      await deleteAnalysisJob(target.id);
      const remaining = jobs.filter((j) => j.id !== target.id);
      setJobs(remaining);
      setPagination((prev) => ({ ...prev, total: Math.max(0, (prev.total || 1) - 1) }));
      setConfirmJob(null);
      if (detailsJob?.id === target.id) setDetailsJob(null);
      onJobDeleted?.(target.id, remaining);
    } catch (err) {
      setDeleteError(err?.response?.data?.message || 'Unable to remove log set.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewDetails = (job) => {
    if (summaryModalOnly || !onSelectJob) {
      setDetailsJob(job);
    } else {
      onSelectJob(job);
    }
  };

  return (
    <section className="cbs-dash-panel flex h-full flex-col rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            {title || (compact ? 'Recent Analysis Jobs' : 'Processed Logs')}
          </h3>
        </div>
        {compact && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
          >
            View All Jobs →
          </button>
        )}
      </div>

      {deleteError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
        >
          {deleteError}
        </div>
      )}

      {/* Top Controls: Search, Status Filter, Sort */}
      {!compact && (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search by filename..."
              className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-2 pr-3 pl-9 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            aria-label="Filter by status"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>

          <select
            value={filters.sort}
            onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value }))}
            aria-label="Sort by date"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>
      )}

      {/* Clean 6-Column Processed Logs Table */}
      <div className="mt-4 flex-1 overflow-x-auto">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : sortedJobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No processed logs found yet. Upload a supported <strong>.log</strong> file to begin.
          </div>
        ) : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-3 pr-4">File Name</th>
                {showRiskCounts ? (
                  <>
                    <th className="pb-3 pr-4">Total Suspicious</th>
                    <th className="pb-3 pr-4">Total Normal</th>
                    <th className="pb-3 pr-4">Risk</th>
                  </>
                ) : (
                  <th className="pb-3 pr-4">Records</th>
                )}
                <th className="pb-3 pr-4">Source</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Processed At</th>
                {!hideActions && <th className="pb-3">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {sortedJobs.map((j) => {
                const isSelected = j.id === activeJobId;
                const statusKey = normalizeDisplayStatus(j.processing_status);
                return (
                  <tr
                    key={j.id}
                    className={`transition-colors hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5 ${
                      isSelected ? 'bg-[#EAF2FF]/60 dark:bg-[#087BFF]/15' : ''
                    }`}
                  >
                    <td className="py-3.5 pr-4 font-semibold text-[#0b1736] dark:text-white">
                      {j.original_filename}
                    </td>
                    {showRiskCounts ? (
                      (() => {
                        const rc = riskCountsMap[j.id];
                        return (
                          <>
                            <td className="py-3.5 pr-4 font-bold text-red-600 dark:text-red-400">
                              {rc ? rc.suspicious.toLocaleString() : '—'}
                            </td>
                            <td className="py-3.5 pr-4 font-bold text-emerald-600 dark:text-emerald-400">
                              {rc ? rc.normal.toLocaleString() : '—'}
                            </td>
                            <td className="py-3.5 pr-4">
                              {rc ? (
                                (() => {
                                  const sev = String(rc.highestSeverity || 'low').toLowerCase();
                                  const cls =
                                    sev === 'critical'
                                      ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                      : sev === 'high'
                                        ? 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                                        : sev === 'medium'
                                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                          : 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300';
                                  const lbl =
                                    sev === 'critical'
                                      ? `Critical (${rc.risk})`
                                      : sev === 'high'
                                        ? `High (${rc.risk})`
                                        : sev === 'medium'
                                          ? `Medium (${rc.risk})`
                                          : 'Low';
                                  return (
                                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cls}`}>
                                      {lbl}
                                    </span>
                                  );
                                })()
                              ) : (
                                '—'
                              )}
                            </td>
                          </>
                        );
                      })()
                    ) : (
                      <td className="py-3.5 pr-4 font-medium text-slate-700 dark:text-slate-200">
                        {Number(j.total_events ?? 0).toLocaleString()}
                      </td>
                    )}
                    <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-300">
                      {formatSourceLabel(j.detected_format)}
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[statusKey] || STATUS_BADGE.processing
                        }`}
                      >
                        {formatStatusLabel(j.processing_status)}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {formatTimestamp(j.completed_at || j.created_at)}
                    </td>
                    {!hideActions && (
                      <td className="py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {onSelectJob && (
                            <button
                              type="button"
                              onClick={() => handleViewDetails(j)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Inspect</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={deletingId === j.id}
                            onClick={() => setConfirmJob(j)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!compact && (
        <div className="mt-4 flex items-center justify-between border-t border-blue-100/80 pt-3 text-xs dark:border-white/10">
          <span className="text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.total_pages || 1} ({pagination.total || 0} log sets)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => loadJobs(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= (pagination.total_pages || 1) || loading}
              onClick={() => loadJobs(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Remove */}
      {confirmJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
              Remove Processed Log Set?
            </h4>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              This will permanently remove <strong>{confirmJob.original_filename}</strong> and its associated analysis records. This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmJob(null)}
                className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-[#087BFF]/30 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deletingId && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logset Summary Details Modal (no individual log inspection) */}
      {detailsJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-start justify-between gap-2 border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
              <div>
                <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
                  Logset Processing Summary
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {detailsJob.original_filename}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsJob(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <div>
                  <dt className="text-slate-500">Analysis Job ID</dt>
                  <dd className="font-mono text-[11px] font-semibold text-[#0b1736] dark:text-white">
                    {detailsJob.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Source Format</dt>
                  <dd className="font-semibold text-[#0b1736] dark:text-white">
                    {formatSourceLabel(detailsJob.detected_format)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Processing Status</dt>
                  <dd className="font-semibold text-[#0b1736] dark:text-white">
                    {formatStatusLabel(detailsJob.processing_status)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">File Size</dt>
                  <dd className="font-semibold text-[#0b1736] dark:text-white">
                    {formatBytes(detailsJob.file_size)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Total Records</dt>
                  <dd className="font-bold text-[#0b1736] dark:text-white">
                    {Number(detailsJob.total_events ?? 0).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Rule Findings</dt>
                  <dd className="font-bold text-[#0866E9] dark:text-[#43D9F5]">
                    {Number(detailsJob.rule_finding_count ?? 0).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">ML Anomalies</dt>
                  <dd className="font-bold text-red-600 dark:text-red-400">
                    {Number(detailsJob.anomaly_count ?? 0).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Processed At</dt>
                  <dd className="font-semibold text-[#0b1736] dark:text-white">
                    {formatTimestamp(detailsJob.completed_at || detailsJob.created_at)}
                  </dd>
                </div>
              </dl>

              {detailsJob.summary?.limitation && (
                <p className="rounded-xl border border-blue-200/80 bg-[#EAF2FF]/65 px-3.5 py-2.5 text-[11px] text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300">
                  {detailsJob.summary.limitation}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailsJob(null)}
                  className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-[#0866E9] dark:border-[#087BFF]/35 dark:text-[#43D9F5]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

