import React from 'react';
import {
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

      <div className="mt-4 grid flex-1 grid-cols-2 grid-rows-2 gap-3">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onAction(action.label)}
              title={action.label}
              aria-label={action.label}
              className="group flex min-h-[72px] w-full items-center justify-center rounded-xl border border-blue-100/90 bg-[#F5F8FF]/75 transition hover:border-[#087BFF] hover:bg-[#EAF2FF] dark:border-[#087BFF]/25 dark:bg-[#071329]/75 dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#0866E9] transition group-hover:scale-105 group-hover:bg-[#0866E9] group-hover:text-white dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                <Icon className="h-5 w-5" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
