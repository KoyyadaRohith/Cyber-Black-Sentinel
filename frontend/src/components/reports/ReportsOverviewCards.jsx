import React from 'react';
import {
  CheckCircle2,
  FileCheck2,
  FileText,
  Layers,
  UploadCloud,
} from 'lucide-react';
import { formatCategoryLabel } from '../../services/reportsService.js';

export default function ReportsOverviewCards({ overview, loading }) {
  const cards = [
    { label: 'Total Reports', value: overview?.total ?? 0, icon: FileText, tone: 'text-[#0866E9] dark:text-[#43D9F5]' },
    { label: 'Generated Reports', value: overview?.generated ?? 0, icon: FileCheck2, tone: 'text-blue-600 dark:text-blue-400' },
    { label: 'Uploaded Reports', value: overview?.uploaded ?? 0, icon: UploadCloud, tone: 'text-cyan-600 dark:text-cyan-400' },
    { label: 'Consolidated Reports', value: overview?.consolidated ?? 0, icon: Layers, tone: 'text-violet-600 dark:text-violet-400' },
    { label: 'Available Reports', value: overview?.available ?? 0, icon: CheckCircle2, tone: 'text-emerald-600 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-4">
      <section aria-label="Reports overview metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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

      <section className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
        <div className="cbs-dash-panel rounded-xl border border-blue-200/80 bg-white/95 p-3.5 dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Recently Generated
          </span>
          <p className="mt-1 truncate font-semibold text-[#0b1736] dark:text-white">
            {overview?.recent_generated?.report_name || 'None yet'}
          </p>
        </div>
        <div className="cbs-dash-panel rounded-xl border border-blue-200/80 bg-white/95 p-3.5 dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Recently Uploaded
          </span>
          <p className="mt-1 truncate font-semibold text-[#0b1736] dark:text-white">
            {overview?.recent_uploaded?.report_name || 'None yet'}
          </p>
        </div>
        <div className="cbs-dash-panel rounded-xl border border-blue-200/80 bg-white/95 p-3.5 dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Most Frequent Category
          </span>
          <p className="mt-1 font-semibold text-[#0866E9] dark:text-[#43D9F5]">
            {overview?.top_category ? formatCategoryLabel(overview.top_category) : '—'}
          </p>
        </div>
      </section>
    </div>
  );
}
