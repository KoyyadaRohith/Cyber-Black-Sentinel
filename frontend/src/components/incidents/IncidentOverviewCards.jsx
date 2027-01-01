import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  ShieldAlert,
} from 'lucide-react';

const SEVERITY_BARS = [
  { key: 'critical', label: 'Critical', barClass: 'bg-red-500', textClass: 'text-red-600 dark:text-red-400' },
  { key: 'high', label: 'High', barClass: 'bg-orange-500', textClass: 'text-orange-600 dark:text-orange-400' },
  { key: 'medium', label: 'Medium', barClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400' },
  { key: 'low', label: 'Low', barClass: 'bg-blue-500', textClass: 'text-blue-600 dark:text-blue-400' },
];

export default function IncidentOverviewCards({ overview, loading }) {
  const total = overview?.total ?? 0;
  const bySev = overview?.by_severity ?? { critical: 0, high: 0, medium: 0, low: 0 };

  const cards = [
    { label: 'Total Incidents', value: total, icon: ShieldAlert, tone: 'text-[#0866E9] dark:text-[#43D9F5]' },
    { label: 'Open Incidents', value: overview?.open ?? 0, icon: AlertTriangle, tone: 'text-red-600 dark:text-red-400' },
    { label: 'Investigating Incidents', value: overview?.investigating ?? 0, icon: Clock, tone: 'text-blue-600 dark:text-blue-400' },
    { label: 'Resolved Incidents', value: overview?.resolved ?? 0, icon: CheckCircle2, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Critical Incidents', value: overview?.critical ?? 0, icon: Flame, tone: 'text-red-600 dark:text-red-400' },
  ];

  return (
    <div className="space-y-4">
      <section aria-label="Incident overview metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</span>
                <Icon className={`h-4 w-4 ${c.tone}`} />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#0b1736] dark:text-white">
                {loading ? '—' : c.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Severity Distribution
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {total} total incident{total === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SEVERITY_BARS.map((s) => {
            const count = bySev[s.key] ?? 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-semibold ${s.textClass}`}>{s.label}</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1932]">
                  <div className={`h-full rounded-full ${s.barClass}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
