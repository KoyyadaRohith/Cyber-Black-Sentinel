import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, History, Loader2 } from 'lucide-react';
import { fetchLogXTIHistory } from '../../../../services/logxThreatIntelligenceService.js';

export default function ThreatIntelligenceHistory({ onLookupIP, refreshToken = 0 }) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchLogXTIHistory({ page, limit: 15 });
      setRows(res.items || []);
      setPagination(res.pagination || { page, limit: 15, total: 0, total_pages: 1 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load Threat Intelligence lookup history.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [refreshToken]);

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  return (
    <section className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-bold text-[#0b1736] dark:text-white">
          <History className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>Threat Intelligence Lookup History</span>
        </h4>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Scoped to your account
        </span>
      </div>

      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0866E9]" />
            <span>Loading lookup history...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No Threat Intelligence lookups recorded yet.
          </div>
        ) : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">IP Address</th>
                <th className="pb-2.5 pr-3">Classification</th>
                <th className="pb-2.5 pr-3">Verdict</th>
                <th className="pb-2.5 pr-3">Risk</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5 pr-3">Timestamp</th>
                <th className="pb-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {rows.map((r) => (
                <tr key={r.lookup_id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[#0b1736] dark:text-white">
                    {r.ip_address || '—'}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{r.ip_category || '—'}</td>
                  <td className="py-2.5 pr-3 font-semibold">{r.verdict || '—'}</td>
                  <td className="py-2.5 pr-3">{r.risk_level || 'Unknown'}</td>
                  <td className="py-2.5 pr-3 text-[11px]">{r.lookup_status || r.status || '—'}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                  </td>
                  <td className="py-2.5">
                    {r.ip_address && (
                      <button
                        type="button"
                        onClick={() => onLookupIP?.(r.ip_address)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-blue-100/80 pt-3 text-xs dark:border-white/10">
        <span className="text-slate-500 dark:text-slate-400">
          Page {pagination.page} of {pagination.total_pages || 1} ({pagination.total || 0} lookups)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1 || loading}
            onClick={() => loadHistory(pagination.page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={pagination.page >= (pagination.total_pages || 1) || loading}
            onClick={() => loadHistory(pagination.page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-45 dark:border-[#087BFF]/30"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
