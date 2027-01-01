import React from 'react';
import { ShieldAlert } from 'lucide-react';

export default function ThreatActivity({ activity, loading = false }) {
  const data = activity || {};
  const critical = Number(data.critical_severity ?? 0);
  const high = Number(data.high_severity ?? 0);
  const medium = Number(data.medium_severity ?? 0);
  const low = Number(data.low_severity ?? 0);
  const unclassified = Number(data.unclassified_severity ?? 0);
  const chartTotal = critical + high + medium + low;

  const segments = [
    { key: 'critical', label: 'Critical', count: critical, color: '#EF4444', dot: 'bg-red-500' },
    { key: 'high', label: 'High', count: high, color: '#F97316', dot: 'bg-orange-500' },
    { key: 'medium', label: 'Medium', count: medium, color: '#FBBF24', dot: 'bg-amber-400' },
    { key: 'low', label: 'Low', count: low, color: '#087BFF', dot: 'bg-[#087BFF]' },
  ];

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            Threat Activity <span className="text-xs font-medium text-slate-500 dark:text-slate-400">(Last 24 Hours)</span>
          </h3>
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col items-center justify-between gap-4 sm:flex-row">
        {/* Donut Circle Chart (Critical, High, Medium, Low) */}
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" aria-label="Threat activity severity distribution">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="14"
              className="text-slate-100 dark:text-slate-800"
            />
            {chartTotal > 0 &&
              segments.map((seg) => {
                if (seg.count <= 0) return null;
                const dash = (seg.count / chartTotal) * circumference;
                const offset = -cumulative;
                cumulative += dash;
                return (
                  <circle
                    key={seg.key}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    className="transition-all duration-300"
                  />
                );
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {loading ? (
              <span className="h-6 w-10 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            ) : (
              <>
                <span className="text-2xl font-extrabold text-[#0b1736] dark:text-white">
                  {chartTotal}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {chartTotal === 0 ? 'No Threats' : 'Detected'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* 24h Four-Severity Legend */}
        <div className="w-full space-y-2">
          {segments.map((seg) => (
            <div
              key={seg.key}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F5F8FF]/70 px-3 py-1.5 dark:border-white/10 dark:bg-[#071329]/70"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {seg.label} Severity
                </span>
              </div>
              {loading ? (
                <span className="h-4 w-7 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              ) : (
                <span className="text-sm font-bold text-[#0b1736] dark:text-white">
                  {seg.count}
                </span>
              )}
            </div>
          ))}
          {unclassified > 0 && (
            <p className="px-1 text-[10px] text-slate-500 dark:text-slate-400">
              {unclassified} unclassified/informational record(s) excluded from severity totals.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
