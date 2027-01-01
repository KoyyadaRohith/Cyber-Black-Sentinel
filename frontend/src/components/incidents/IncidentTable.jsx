import React from 'react';
import { RotateCcw, Search, ShieldAlert, Trash2 } from 'lucide-react';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  formatIncidentStatusLabel,
} from '../../services/incidentService.js';

const SEV_BADGE = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
};

const STATUS_BADGE = {
  open: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-500/30',
  investigating: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500/30',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
};

export default function IncidentTable({
  items = [],
  pagination = { page: 1, limit: 15, total: 0, total_pages: 1 },
  filters,
  onFiltersChange,
  onClearFilters,
  onPageChange,
  onInvestigateIncident,
  onRequestDelete,
  loading,
}) {
  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
          <ShieldAlert className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>My Security Incidents</span>
        </h2>
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {pagination.total} matching record{pagination.total === 1 ? '' : 's'}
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

      {/* Filter Toolbar */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder="Search Incident ID, title, logset name..."
            aria-label="Search incidents"
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-2 pr-3 pl-8 text-xs text-[#0b1736] placeholder-slate-400 outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
          />
        </div>

        <select
          value={filters.severity}
          onChange={(e) => onFiltersChange({ ...filters, severity: e.target.value })}
          aria-label="Filter by severity"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="">All Severities</option>
          {INCIDENT_SEVERITIES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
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
          {INCIDENT_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          value={`${filters.sort_by}:${filters.sort_order}`}
          onChange={(e) => {
            const [sort_by, sort_order] = e.target.value.split(':');
            onFiltersChange({ ...filters, sort_by, sort_order });
          }}
          aria-label="Sort incidents"
          className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
        >
          <option value="created_at:desc">Newest Created</option>
          <option value="created_at:asc">Oldest Created</option>
          <option value="updated_at:desc">Recently Updated</option>
          <option value="updated_at:asc">Least Recently Updated</option>
        </select>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No security incidents found. Click &ldquo;Create Incident&rdquo; to start a logset investigation.
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">Incident ID</th>
                <th className="pb-2.5 pr-3">Title</th>
                <th className="pb-2.5 pr-3">Logset Name</th>
                <th className="pb-2.5 pr-3">Severity</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5 pr-3">Created Date</th>
                <th className="pb-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {items.map((inc) => {
                const sev = (inc.severity || 'medium').toLowerCase();
                const st = (inc.status || 'open').toLowerCase();
                return (
                  <tr
                    key={inc.id}
                    className="transition hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5"
                  >
                    <td className="py-3 pr-3 font-mono font-semibold text-[#0866E9] dark:text-[#43D9F5] whitespace-nowrap">
                      {inc.incident_number || inc.id?.slice(0, 8)}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#0b1736] dark:text-white">
                      {inc.title}
                    </td>
                    <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                      {inc.logset_name || 'N/A'}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${SEV_BADGE[sev] || SEV_BADGE.medium}`}>
                        {sev}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[st] || STATUS_BADGE.open}`}>
                        {formatIncidentStatusLabel(st)}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {inc.created_at ? new Date(inc.created_at).toLocaleString() : 'N/A'}
                    </td>
                    <td className="py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onInvestigateIncident(inc.id)}
                          className="cbs-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                        >
                          <Search className="h-3 w-3" />
                          <span>Investigate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(inc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-500/35 dark:bg-[#0B1932] dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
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
            Page {pagination.page} of {pagination.total_pages} (Page size: {pagination.limit})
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
