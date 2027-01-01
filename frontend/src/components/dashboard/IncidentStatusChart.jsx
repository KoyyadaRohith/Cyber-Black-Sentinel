import React, { useState } from 'react';
import { PieChart } from 'lucide-react';

export default function IncidentStatusChart({
  open = 0,
  investigating = 0,
  resolved = 0,
  loading = false,
  onSelectStatus,
}) {
  const [selected, setSelected] = useState(null);
  const total = open + investigating + resolved;

  const segments = [
    { key: 'open', label: 'Open', count: open, color: '#EF4444', dot: 'bg-red-500' },
    { key: 'investigating', label: 'Investigating', count: investigating, color: '#087BFF', dot: 'bg-[#087BFF]' },
    { key: 'resolved', label: 'Resolved', count: resolved, color: '#10B981', dot: 'bg-emerald-500' },
  ];

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const handleToggle = (seg) => {
    const next = selected === seg.key ? null : seg.key;
    setSelected(next);
    if (onSelectStatus && next) {
      onSelectStatus(seg);
    }
  };

  const activeSegment = segments.find((s) => s.key === selected);

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center gap-2">
        <PieChart className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
        <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
          Incident Status
        </h3>
      </div>

      <div className="mt-4 flex flex-1 flex-col items-center justify-between gap-4 sm:flex-row">
        {/* Donut SVG */}
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="14"
              className="text-slate-100 dark:text-slate-800"
            />
            {total > 0 &&
              segments.map((seg) => {
                if (seg.count <= 0) return null;
                const dash = (seg.count / total) * circumference;
                const offset = -cumulative;
                cumulative += dash;
                const isSelected = selected === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? '17' : '14'}
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    className="cursor-pointer transition-all duration-300"
                    onClick={() => handleToggle(seg)}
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
                  {activeSegment ? activeSegment.count : total}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {activeSegment ? activeSegment.label : 'Total'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Interactive Legend */}
        <div className="w-full space-y-2">
          {segments.map((seg) => {
            const isSelected = selected === seg.key;
            return (
              <button
                key={seg.key}
                type="button"
                onClick={() => handleToggle(seg)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? 'border-[#087BFF] bg-[#EAF2FF]/75 dark:border-[#43D9F5] dark:bg-[#087BFF]/20'
                    : 'border-slate-100 bg-[#F5F8FF]/60 hover:border-blue-200 dark:border-white/10 dark:bg-[#071329]/70'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                  {seg.label}
                </span>
                <span className="text-sm font-bold text-[#0b1736] dark:text-white">
                  {loading ? '—' : seg.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
