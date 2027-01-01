import React from 'react';
import { BarChart2 } from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'Suspicious Login',
  'Malware Activity',
  'Policy Violation',
  'Data Exfiltration',
  'Others',
];

export default function AlertCategoryList({ categories = [], loading = false }) {
  const items =
    categories.length > 0
      ? categories
      : DEFAULT_CATEGORIES.map((category) => ({ category, count: 0, percentage: 0 }));

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center gap-2">
        <BarChart2 className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
        <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
          Top Alert Categories
        </h3>
      </div>

      <div className="mt-4 flex-1 space-y-3.5">
        {items.map((item) => (
          <div key={item.category}>
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-200">{item.category}</span>
              <span className="font-bold text-[#0b1736] dark:text-white">
                {loading ? '—' : `${item.percentage}%`}
                <span className="ml-1 font-normal text-slate-400">({item.count})</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EAF2FF] dark:bg-[#071329]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0866E9] to-[#00B9E8] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, item.percentage || 0))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
