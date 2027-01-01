import React from 'react';
import {
  BarChart3,
  ChevronRight,
  Code2,
  Globe,
  PlusSquare,
  UploadCloud,
  Zap,
} from 'lucide-react';

const ACTIONS = [
  { id: 'log-analysis', label: 'Upload Security Logs', icon: UploadCloud },
  { id: 'threat-intelligence', label: 'Investigate an Indicator', icon: Globe },
  { id: 'decode', label: 'Open Decode Workspace', icon: Code2 },
  { id: 'incident-management', label: 'Create Incident', icon: PlusSquare },
  { id: 'automation-reports', label: 'View Reports', icon: BarChart3 },
];

export default function QuickActions({ onAction }) {
  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center gap-2">
        <Zap className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
        <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
          Quick Actions
        </h3>
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between gap-2.5">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onAction(action.label)}
              className="group flex w-full items-center justify-between rounded-xl border border-blue-100/90 bg-[#F5F8FF]/75 px-3.5 py-2.5 text-left text-xs font-semibold text-[#0b1736] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] dark:border-[#087BFF]/25 dark:bg-[#071329]/75 dark:text-slate-100 dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF2FF] text-[#0866E9] transition group-hover:bg-[#0866E9] group-hover:text-white dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{action.label}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0866E9] dark:group-hover:text-[#43D9F5]" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
