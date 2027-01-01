import React from 'react';
import { Globe, ShieldAlert } from 'lucide-react';

export default function ThreatActivity({ activity, loading = false }) {
  const data = activity || {};
  const rows = [
    { label: 'Detected Threats', value: data.detected_threats ?? 0, dot: 'bg-red-500' },
    { label: 'High Severity', value: data.high_severity ?? 0, dot: 'bg-orange-500' },
    { label: 'Medium Severity', value: data.medium_severity ?? 0, dot: 'bg-amber-400' },
    { label: 'Low Severity', value: data.low_severity ?? 0, dot: 'bg-[#087BFF]' },
  ];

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

      <div className="mt-4 grid flex-1 items-center gap-4 sm:grid-cols-12">
        {/* World Map Backdrop with Honest Geolocation Notice */}
        <div className="relative flex h-44 flex-col items-center justify-center overflow-hidden rounded-xl border border-blue-200/80 bg-gradient-to-br from-[#F5F8FF] via-[#EAF2FF] to-white p-4 text-center sm:col-span-7 dark:border-[#087BFF]/20 dark:from-[#061329] dark:via-[#091B35] dark:to-[#0D2545]">
          <svg
            aria-hidden="true"
            viewBox="0 0 360 160"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45 dark:opacity-35"
          >
            <g fill="none" stroke="currentColor" strokeWidth="0.9" className="text-[#087BFF] dark:text-[#43D9F5]">
              <ellipse cx="180" cy="80" rx="145" ry="62" strokeOpacity="0.45" />
              <ellipse cx="180" cy="80" rx="90" ry="62" strokeOpacity="0.35" />
              <line x1="35" y1="80" x2="325" y2="80" strokeOpacity="0.35" />
              <line x1="180" y1="18" x2="180" y2="142" strokeOpacity="0.35" />
              <path d="M55 62 Q125 40 175 68 T295 58" strokeDasharray="4 4" strokeOpacity="0.7" />
            </g>
          </svg>
          <div className="relative z-10 flex flex-col items-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#087BFF]/15 text-[#0866E9] dark:bg-[#087BFF]/25 dark:text-[#43D9F5]">
              <Globe className="h-5 w-5" />
            </div>
            <p className="mt-2 text-xs font-semibold text-[#0b1736] dark:text-white">
              {data.geolocation_available
                ? 'Active Threat Telemetry'
                : 'IP Geolocation Unavailable'}
            </p>
            <p className="mt-1 max-w-[210px] text-[11px] leading-snug text-slate-600 dark:text-blue-100/75">
              {data.geolocation_available
                ? 'Showing verified source locations'
                : 'Showing verified 24h finding severity totals without synthetic coordinates.'}
            </p>
          </div>
        </div>

        {/* 24h Severity Summary */}
        <div className="space-y-3 sm:col-span-5">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F5F8FF]/70 px-3 py-2 dark:border-white/10 dark:bg-[#071329]/70"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {row.label}
                </span>
              </div>
              {loading ? (
                <span className="h-4 w-7 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              ) : (
                <span className="text-sm font-bold text-[#0b1736] dark:text-white">
                  {row.value}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
