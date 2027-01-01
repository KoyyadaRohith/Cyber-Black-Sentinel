import React from 'react';
import {
  Download,
  Eye,
  FileText,
  Info,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  GENERATION_TYPES,
  REPORT_CATEGORIES,
  formatCategoryLabel,
  formatFileSize,
} from '../../services/reportsService.js';

const STATUS_BADGE = {
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
  readable: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
  unreadable_scanned: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-500/30',
};

export default function ReportRepositoryTable({
  items = [],
  pagination = { page: 1, limit: 15, total: 0, total_pages: 1 },
  filters,
  onFiltersChange,
  onClearFilters,
  onPageChange,
  onPreview,
  onDownload,
  onInspectSources,
  onRequestDelete,
  loading,
}) {
  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
          <FileText className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>All Security Reports</span>
        </h2>
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {pagination.total} report{pagination.total === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 font-medium text-[#0866E9] hover:underline dark:text-[#43D9F5]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear Filters</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder="Search report name..."
            aria-label="Search reports"
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-2 pr-3 pl-8 text-xs text-[#0b1736] placeholder-slate-400 outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
          aria-label="Filter by category"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Categories</option>
          {REPORT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filters.generation_type}
          onChange={(e) => onFiltersChange({ ...filters, generation_type: e.target.value })}
          aria-label="Filter by generation type"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Types</option>
          {GENERATION_TYPES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => onFiltersChange({ ...filters, status: e.target.value })}
          aria-label="Filter by status"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="readable">Readable</option>
          <option value="unreadable_scanned">Unreadable / Scanned</option>
        </select>

        <select
          value={filters.sort_order}
          onChange={(e) => onFiltersChange({ ...filters, sort_order: e.target.value })}
          aria-label="Sort reports"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="desc">Newest First</option>
          <option value="asc">Oldest First</option>
        </select>
      </div>

      {/* Repository Table */}
      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No security reports found. Generate a new report or upload existing PDFs to populate the repository.
          </div>
        ) : (
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">Report Name</th>
                <th className="pb-2.5 pr-3">Category</th>
                <th className="pb-2.5 pr-3">Source Module</th>
                <th className="pb-2.5 pr-3">Type</th>
                <th className="pb-2.5 pr-3">File Size</th>
                <th className="pb-2.5 pr-3">Created Date</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {items.map((rep) => {
                const st = (rep.report_status || 'available').toLowerCase();
                return (
                  <tr key={rep.id} className="hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5">
                    <td className="py-2.5 pr-3 font-semibold text-[#0b1736] dark:text-white">
                      {rep.report_name}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="rounded-md bg-[#EAF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                        {formatCategoryLabel(rep.report_category)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {rep.source_module || '—'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap capitalize text-slate-600 dark:text-slate-300">
                      {rep.generation_type || 'generated'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {formatFileSize(rep.file_size)}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {rep.created_at ? new Date(rep.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_BADGE[st] || STATUS_BADGE.available
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onPreview(rep)}
                          title="Preview PDF"
                          className="inline-flex items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownload(rep)}
                          title="Download PDF"
                          className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0866E9] dark:text-slate-300"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectSources(rep)}
                          title="View details & sources"
                          className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0866E9] dark:text-slate-300"
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(rep)}
                          title="Delete report"
                          className="inline-flex items-center gap-1 font-semibold text-red-600 hover:text-red-700 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {pagination.total_pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.total_pages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="rounded-lg border border-blue-200 px-2.5 py-1 font-semibold disabled:opacity-40 dark:border-[#087BFF]/30"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
