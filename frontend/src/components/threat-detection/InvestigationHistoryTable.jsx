import React from 'react';
import { Eye, History, Search } from 'lucide-react';

const STATUS_STYLE = {
  completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  partial: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  pending: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  failed: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
};

export default function InvestigationHistoryTable({
  items = [],
  pagination = { page: 1, limit: 20, total: 0, total_pages: 1 },
  filters,
  onFiltersChange,
  onPageChange,
  onOpenInvestigation,
  loading,
}) {
  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
          <History className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>Recent Indicator Investigations</span>
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {pagination.total} total investigations
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder="Search indicator or title..."
            aria-label="Search investigations"
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-2 pr-3 pl-8 text-xs text-[#0b1736] placeholder-slate-400 outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
          />
        </div>

        <select
          value={filters.indicator_type}
          onChange={(e) => onFiltersChange({ ...filters, indicator_type: e.target.value })}
          aria-label="Filter by indicator type"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Types</option>
          <option value="ip">IP Address</option>
          <option value="domain">Domain</option>
          <option value="url">URL</option>
          <option value="hash">File Hash</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => onFiltersChange({ ...filters, status: e.target.value })}
          aria-label="Filter by investigation status"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="partial">Partial</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>

        <input
          type="date"
          value={filters.date_from}
          onChange={(e) => onFiltersChange({ ...filters, date_from: e.target.value })}
          aria-label="Filter from date"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        />
      </div>

      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-6 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No investigations found for the current filters.
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">Date and Time</th>
                <th className="pb-2.5 pr-3">Indicator</th>
                <th className="pb-2.5 pr-3">Type</th>
                <th className="pb-2.5 pr-3">Investigation Title</th>
                <th className="pb-2.5 pr-3">Result Summary</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {items.map((inv) => {
                const st = (inv.investigation_status || 'pending').toLowerCase();
                return (
                  <tr key={inv.id} className="hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {inv.created_at ? new Date(inv.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#0b1736] dark:text-white">
                      {inv.primary_indicator || '—'}
                      {inv.indicator_count > 1 && (
                        <span className="ml-1 text-[10px] text-slate-400">
                          +{inv.indicator_count - 1}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 uppercase font-semibold text-[#0866E9] dark:text-[#43D9F5]">
                      {inv.primary_type || '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#0b1736] dark:text-slate-200">
                      {inv.title}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {inv.result_summary || '—'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_STYLE[st] || STATUS_STYLE.pending
                        }`}
                      >
                        {st}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(inv.id)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {pagination.total_pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
            className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
          >
            Previous
          </button>
          <span className="text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.total_pages}
            onClick={() => onPageChange(pagination.page + 1)}
            className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
