import React from 'react';

const TONE_MAP = {
  blue: {
    card: 'border-blue-200/90 bg-blue-50/75 hover:border-[#087BFF] hover:shadow-[0_12px_28px_rgba(8,123,255,0.22)] dark:border-[#087BFF]/40 dark:bg-[#0B1F3F]/90 dark:hover:border-[#43D9F5] dark:hover:shadow-[0_0_26px_rgba(8,123,255,0.32)]',
    icon: 'bg-blue-100 text-[#0866E9] dark:bg-[#087BFF]/25 dark:text-[#43D9F5]',
  },
  cyan: {
    card: 'border-cyan-200/90 bg-cyan-50/75 hover:border-[#00B9E8] hover:shadow-[0_12px_28px_rgba(0,185,232,0.22)] dark:border-[#00B9E8]/40 dark:bg-[#082438]/90 dark:hover:border-[#43D9F5] dark:hover:shadow-[0_0_26px_rgba(0,185,232,0.32)]',
    icon: 'bg-cyan-100 text-[#0099C2] dark:bg-[#00B9E8]/25 dark:text-[#43D9F5]',
  },
  red: {
    card: 'border-red-200/90 bg-red-50/80 hover:border-red-400 hover:shadow-[0_12px_28px_rgba(239,68,68,0.2)] dark:border-red-500/40 dark:bg-[#2A121C]/90 dark:hover:border-red-400 dark:hover:shadow-[0_0_26px_rgba(239,68,68,0.3)]',
    icon: 'bg-red-100 text-red-600 dark:bg-red-500/25 dark:text-red-400',
  },
  violet: {
    card: 'border-indigo-200/90 bg-indigo-50/80 hover:border-indigo-400 hover:shadow-[0_12px_28px_rgba(99,102,241,0.2)] dark:border-indigo-500/40 dark:bg-[#19163B]/90 dark:hover:border-indigo-400 dark:hover:shadow-[0_0_26px_rgba(99,102,241,0.3)]',
    icon: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/25 dark:text-indigo-300',
  },
  emerald: {
    card: 'border-emerald-200/90 bg-emerald-50/80 hover:border-emerald-400 hover:shadow-[0_12px_28px_rgba(16,185,129,0.2)] dark:border-emerald-500/40 dark:bg-[#0B2923]/90 dark:hover:border-emerald-400 dark:hover:shadow-[0_0_26px_rgba(16,185,129,0.3)]',
    icon: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/25 dark:text-emerald-400',
  },
};

export default function KPICard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
  loading = false,
}) {
  const style = TONE_MAP[tone] || TONE_MAP.blue;

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-2xl border p-4 shadow-[0_6px_20px_rgba(11,23,54,0.04)] transition duration-200 hover:-translate-y-0.5 sm:p-5 dark:shadow-[0_10px_24px_rgba(2,8,23,0.4)] ${style.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.icon}`}>
          {Icon && <Icon className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1 text-right">
          <p className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
            {label}
          </p>
          {loading ? (
            <div className="mt-1.5 ml-auto h-7 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700/60" />
          ) : (
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0b1736] sm:text-[1.65rem] dark:text-white">
              {typeof value === 'number' ? value.toLocaleString() : value ?? '0'}
            </p>
          )}
        </div>
      </div>
      <p className="mt-3 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
        {subtitle}
      </p>
    </div>
  );
}
