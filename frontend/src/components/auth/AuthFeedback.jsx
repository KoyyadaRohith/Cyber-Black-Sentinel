import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const VARIANTS = {
  error: {
    container:
      'border-red-300/90 bg-red-50/90 text-red-800 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200',
    Icon: AlertCircle,
  },
  success: {
    container:
      'border-emerald-300/90 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/45 dark:text-emerald-200',
    Icon: CheckCircle2,
  },
  info: {
    container:
      'border-blue-200/90 bg-blue-50/90 text-[#0b1736] dark:border-[#087BFF]/40 dark:bg-[#0B1932]/85 dark:text-slate-100',
    Icon: Info,
  },
};

export default function AuthFeedback({ type = 'error', message }) {
  if (!message) return null;
  const style = VARIANTS[type] || VARIANTS.info;
  const Icon = style.Icon;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed font-medium sm:text-[13px] ${style.container}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
