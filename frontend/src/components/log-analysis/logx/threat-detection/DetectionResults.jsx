import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { fetchLogXDetectionResults } from '../../../../services/logxThreatDetectionService.js';

const RISK_BADGE = {
  CRITICAL: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
  HIGH: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/35',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35',
  LOW: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/35',
};

const STATUS_BADGE = {
  SUSPICIOUS: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  BASELINE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  INDETERMINATE: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
};

function fmtScore(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  return Number(val).toFixed(4);
}

export default function DetectionResults({
  logset,
  onInspect,
  onResultsLoaded,
  defaultStatusFilter = '',
}) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(defaultStatusFilter);
  const [sortBy, setSortBy] = useState('score');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const abortRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [search]);

  const loadResults = useCallback(async () => {
    if (!logset?.id) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params = { analysis_job_id: logset.id, page, limit: 15 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (riskFilter) params.risk_level = riskFilter;
      if (statusFilter) params.detection_status = statusFilter;

      const res = await fetchLogXDetectionResults(params, { signal: controller.signal });
      const items = res.items || [];
      setRows(items);
      setPagination(res.pagination || { page, limit: 15, total: items.length, total_pages: 1 });
      onResultsLoaded?.(items);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      setError(err?.response?.data?.message || 'Unable to load detection results.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [logset?.id, page, debouncedSearch, riskFilter, statusFilter, onResultsLoaded]);

  useEffect(() => {
    loadResults();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadResults]);

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let va = 0;
      let vb = 0;
      if (sortBy === 'score') {
        va = Number(a.random_forest_suspicion_score ?? -1);
        vb = Number(b.random_forest_suspicion_score ?? -1);
      } else {
        va = new Date(a.created_at || 0).getTime();
        vb = new Date(b.created_at || 0).getTime();
      }
      return sortDir === 'asc' ? va - vb : vb - va;
    });
    return copy;
  }, [rows, sortBy, sortDir]);

  const summary = useMemo(() => {
    const s = { suspicious: 0, baseline: 0, indeterminate: 0, critical: 0, high: 0, medium: 0, low: 0 };
    for (const r of rows) {
      const st = String(r.detection_status || '').toUpperCase();
      const rl = String(r.risk_level || '').toUpperCase();
      if (st === 'SUSPICIOUS') s.suspicious += 1;
      else if (st === 'BASELINE') s.baseline += 1;
      else s.indeterminate += 1;

      if (rl === 'CRITICAL') s.critical += 1;
      else if (rl === 'HIGH') s.high += 1;
      else if (rl === 'MEDIUM') s.medium += 1;
      else s.low += 1;
    }
    return s;
  }, [rows]);

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          ['Evaluated (Page)', rows.length, 'text-[#0b1736] dark:text-white'],
          ['Suspicious', summary.suspicious, 'text-red-600 dark:text-red-400'],
          ['Baseline', summary.baseline, 'text-emerald-700 dark:text-emerald-300'],
          ['Indeterminate', summary.indeterminate, 'text-slate-600 dark:text-slate-300'],
        ].map(([label, val, color]) => (
          <div key={label} className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 px-3.5 py-2.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
            <p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p>
            <p className={`mt-0.5 text-lg font-extrabold ${color}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Risk Distribution Strip */}
      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          Critical: {summary.critical}
        </span>
        <span className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 font-semibold text-orange-700 dark:border-orange-500/35 dark:bg-orange-950/40 dark:text-orange-300">
          High: {summary.high}
        </span>
        <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-300">
          Medium: {summary.medium}
        </span>
        <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700 dark:border-sky-500/35 dark:bg-sky-950/40 dark:text-sky-300">
          Low: {summary.low}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alert ID, pattern, title..."
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          aria-label="Filter by detection status"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="SUSPICIOUS">Suspicious</option>
          <option value="BASELINE">Baseline</option>
          <option value="INDETERMINATE">Indeterminate</option>
        </select>
        <select
          value={riskFilter}
          onChange={(e) => { setRiskFilter(e.target.value); setPage(1); }}
          aria-label="Filter by risk level"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Risk Levels</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <div className="flex gap-1.5">
          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(':');
              setSortBy(sb);
              setSortDir(sd);
            }}
            aria-label="Sort results"
            className="flex-1 rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-2.5 py-1.5 text-xs dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            <option value="score:desc">RF Score ↓</option>
            <option value="score:asc">RF Score ↑</option>
            <option value="time:desc">Newest ↓</option>
            <option value="time:asc">Oldest ↑</option>
          </select>
          <button
            type="button"
            onClick={loadResults}
            disabled={loading}
            aria-label="Refresh detection results"
            className="rounded-xl border border-blue-200/80 bg-white px-2.5 py-1.5 text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : sortedRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            <ShieldAlert className="mx-auto mb-2 h-7 w-7 text-[#0866E9]/50" />
            No LogX detection alerts stored for this logset. Threat Detection runs automatically when a log file is analysed in Upload Logs.
          </div>
        ) : (
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">Detection ID</th>
                <th className="pb-2.5 pr-3">Pattern / Alert</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5 pr-3">Risk Level</th>
                <th className="pb-2.5 pr-3">RF Score</th>
                <th className="pb-2.5 pr-3">IF Score</th>
                <th className="pb-2.5 pr-3">Evidence Strength</th>
                <th className="pb-2.5">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {sortedRows.map((row) => {
                const st = String(row.detection_status || 'INDETERMINATE').toUpperCase();
                const rl = String(row.risk_level || 'LOW').toUpperCase();
                return (
                  <tr key={row.id || row.alert_id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                    <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[#0866E9] dark:text-[#43D9F5]">
                      {row.alert_id || String(row.id).slice(0, 10)}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#0b1736] dark:text-white">
                      {row.all_detected_patterns?.[0] || row.title}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${STATUS_BADGE[st] || STATUS_BADGE.INDETERMINATE}`}>
                        {st}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${RISK_BADGE[rl] || RISK_BADGE.LOW}`}>
                        {rl}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{fmtScore(row.random_forest_suspicion_score)}</td>
                    <td className="py-2.5 pr-3 font-mono">{fmtScore(row.isolation_forest_anomaly_score)}</td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {row.evidence_strength || '—'}
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => onInspect(row)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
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
      <div className="flex items-center justify-between border-t border-blue-100/80 pt-3 text-xs dark:border-white/10">
        <span className="text-slate-500 dark:text-slate-400">
          Page {pagination.page} of {pagination.total_pages || 1} ({pagination.total || 0} alerts)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={pagination.page >= (pagination.total_pages || 1) || loading}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
