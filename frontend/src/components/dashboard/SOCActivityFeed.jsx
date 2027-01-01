import React from 'react';
import { Activity, AlertTriangle, FileSearch, FileText, Search, ShieldAlert } from 'lucide-react';

const TYPE_ICON = {
  analysis_job: { Icon: FileSearch, color: 'bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]' },
  finding: { Icon: ShieldAlert, color: 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400' },
  investigation: { Icon: Search, color: 'bg-cyan-100 text-[#00B9E8] dark:bg-[#00B9E8]/20 dark:text-[#43D9F5]' },
  incident: { Icon: AlertTriangle, color: 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300' },
  report: { Icon: FileText, color: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400' },
};

function formatTime(ts) {
  if (!ts) return '—';
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return String(ts);
  return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export default function SOCActivityFeed({ activities = [], loading = false, searchQuery = '' }) {
  const query = searchQuery.trim().toLowerCase();
  const filtered = (query
    ? activities.filter((act) =>
        [act.title, act.module, act.reference]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(query))
      )
    : activities
  ).slice(0, 5);

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            SOC Activity Feed
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-400">Recent Records</span>
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-blue-200/80 bg-[#F5F8FF]/60 p-4 text-center dark:border-[#087BFF]/25 dark:bg-[#071329]/50">
            <p className="text-xs font-semibold text-[#0b1736] dark:text-slate-200">
              No recent SOC activity
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Actions across logs, threats, incidents, and reports will appear chronologically here.
            </p>
          </div>
        ) : (
          <ul className="flex flex-1 flex-col justify-between gap-3">
            {filtered.map((item, idx) => {
              const cfg = TYPE_ICON[item.type] || TYPE_ICON.analysis_job;
              const Icon = cfg.Icon;
              return (
                <li
                  key={`${item.reference || item.title}-${idx}`}
                  className="flex items-center gap-3 rounded-xl border border-blue-100/70 bg-[#F5F8FF]/55 px-3 py-2.5 transition hover:border-blue-200 dark:border-[#087BFF]/15 dark:bg-[#071329]/55"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cfg.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#0b1736] dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {formatTime(item.timestamp)} · {item.module}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
