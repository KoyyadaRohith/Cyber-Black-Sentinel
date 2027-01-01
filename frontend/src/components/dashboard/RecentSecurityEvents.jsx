import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';

const SEVERITY_BADGE = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-blue-100 text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]',
  informational: 'bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300',
};

function formatTime(ts) {
  if (!ts) return '—';
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return String(ts);
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RecentSecurityEvents({
  events = [],
  loading = false,
  searchQuery = '',
  onViewAll,
}) {
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? events.filter((ev) =>
        [ev.event, ev.source, ev.severity, ev.status]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(query))
      )
    : events;

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            Recent Security Events
          </h3>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866E9] transition hover:underline dark:text-[#43D9F5]"
        >
          <span>View All Events</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 flex-1 overflow-x-auto">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-9 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-blue-200/80 bg-[#F5F8FF]/60 p-4 text-center dark:border-[#087BFF]/25 dark:bg-[#071329]/50">
            <p className="text-xs font-semibold text-[#0b1736] dark:text-slate-200">
              {query ? 'No matching security events found' : 'No security findings recorded yet'}
            </p>
            <p className="mt-1 max-w-sm text-[11px] text-slate-500 dark:text-slate-400">
              {query
                ? 'Try clearing your search filter to inspect all recent detections.'
                : 'Upload security logs in Log Analysis to generate verified detections and events.'}
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-3">Time</th>
                <th className="pb-2.5 pr-3">Event / Detection</th>
                <th className="pb-2.5 pr-3">Source</th>
                <th className="pb-2.5 pr-3">Severity</th>
                <th className="pb-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filtered.map((ev, index) => {
                const sevKey = String(ev.severity || 'informational').toLowerCase();
                const sevClass = SEVERITY_BADGE[sevKey] || SEVERITY_BADGE.informational;
                return (
                  <tr
                    key={ev.id || `${ev.event}-${index}`}
                    className="transition-colors hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5"
                  >
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {formatTime(ev.timestamp)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#0b1736] dark:text-slate-100">
                      {ev.event}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {ev.source || '—'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${sevClass}`}>
                        {ev.severity || 'Informational'}
                      </span>
                    </td>
                    <td className="py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {ev.status ? (
                        <span className="inline-block rounded-md bg-[#EAF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#0866E9] capitalize dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                          {ev.status}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Unassigned</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
