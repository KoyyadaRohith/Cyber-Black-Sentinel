import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderOpen, Layers, Loader2, Search, Trash2 } from 'lucide-react';
import {
  deleteAnalysisJob,
  fetchAnalysisJobs,
  fetchJobEventStats,
} from '../../../../services/logAnalysisService.js';

const FORMAT_LABEL = {
  windows_event_jsonl: 'Windows Event',
  windows_event: 'Windows Event',
  zeek_jsonl: 'Zeek',
  zeek: 'Zeek',
  linux_auditd: 'Linux auditd',
  csv_log: 'CSV Log',
};

function formatStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'completed' || s === 'partially_completed') return 'Completed';
  if (s === 'failed') return 'Failed';
  return 'Processing';
}

function statusBadgeClass(status) {
  const norm = formatStatus(status);
  if (norm === 'Completed') {
    return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35';
  }
  if (norm === 'Failed') {
    return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35';
  }
  return 'bg-blue-100 text-[#0866E9] border-blue-200 dark:bg-[#087BFF]/20 dark:text-[#43D9F5] dark:border-[#087BFF]/35';
}

export default function AnalysedLogsets({ onOpenLogset, onJobDeleted, refreshToken = 0 }) {
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [confirmJob, setConfirmJob] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [findingCounts, setFindingCounts] = useState({});

  useEffect(() => {
    if (jobs.length === 0) return;
    let cancelled = false;
    Promise.all(
      jobs.map(async (j) => {
        try {
          const st = await fetchJobEventStats(j.id);
          return [j.id, st.suspicious];
        } catch {
          return [j.id, null];
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const next = {};
      for (const [id, count] of pairs) {
        if (count !== null) next[id] = count;
      }
      setFindingCounts((prev) => ({ ...prev, ...next }));
    });
    return () => {
      cancelled = true;
    };
  }, [jobs]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const loadJobs = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: 10 };
        if (debouncedSearch) params.search = debouncedSearch;
        if (statusFilter) params.status = statusFilter;
        const res = await fetchAnalysisJobs(params);
        setJobs(res.items || []);
        setPagination(res.pagination || { page, limit: 10, total: 0, total_pages: 1 });
      } catch (err) {
        setError(err?.response?.data?.message || 'Unable to load analysed logsets.');
        setJobs([]);
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, statusFilter, refreshToken]
  );

  useEffect(() => {
    loadJobs(1);
  }, [loadJobs]);

  const handleConfirmDelete = async () => {
    if (!confirmJob) return;
    const target = confirmJob;
    setDeletingId(target.id);
    setDeleteError('');
    try {
      await deleteAnalysisJob(target.id);
      const remaining = jobs.filter((j) => j.id !== target.id);
      setJobs(remaining);
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, (prev.total || 1) - 1),
      }));
      setConfirmJob(null);
      onJobDeleted?.(target.id, remaining);
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message || 'Unable to delete log set.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
            <Layers className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Analysed Logsets</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Select a processed logset to run multi-model Threat Detection, inspect results, and review ML Analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search logset name..."
              className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter logsets by status"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {deleteError && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          {deleteError}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No analysed logsets found. Upload a <strong>.log</strong> file in <strong>Upload Logs</strong> to begin.
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-4">Logset / File Name</th>
                <th className="pb-2.5 pr-4">Format</th>
                <th className="pb-2.5 pr-4">Records</th>
                <th className="pb-2.5 pr-4">Findings</th>
                <th className="pb-2.5 pr-4">Status</th>
                <th className="pb-2.5 pr-4">Processed At</th>
                <th className="pb-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {jobs.map((j) => (
                <tr key={j.id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                  <td className="py-3 pr-4 font-semibold text-[#0b1736] dark:text-white">
                    {j.original_filename}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                    {FORMAT_LABEL[String(j.detected_format || '').toLowerCase()] || j.detected_format || '—'}
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {Number(j.total_events ?? 0).toLocaleString()}
                  </td>
                  <td className="py-3 pr-4 font-medium text-red-600 dark:text-red-400">
                    {findingCounts[j.id] !== undefined ? findingCounts[j.id] : '—'}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(j.processing_status)}`}>
                      {formatStatus(j.processing_status)}
                    </span>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {j.completed_at || j.created_at
                      ? new Date(j.completed_at || j.created_at).toLocaleString()
                      : '—'}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenLogset(j)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === j.id}
                        onClick={() => {
                          setDeleteError('');
                          setConfirmJob(j);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-blue-100/80 pt-3 text-xs dark:border-white/10">
        <span className="text-slate-500 dark:text-slate-400">
          Page {pagination.page} of {pagination.total_pages || 1} ({pagination.total || 0} logsets)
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
      {confirmJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
              Delete Analysed Log Set?
            </h4>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              This will permanently delete <strong>{confirmJob.original_filename}</strong> and its associated log events, security findings, and rule matches everywhere in Log Analysis. This action cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {deleteError}
              </p>
            )}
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
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
