import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { evaluatePassword } from '../../utils/passwordValidation.js';

export default function PasswordRequirements({ password = '', variant = 'compact' }) {
  const { rules } = evaluatePassword(password);

  if (variant === 'panel') {
    return (
      <div className="rounded-2xl border border-blue-200/80 bg-[#EAF2FF]/60 p-5 dark:border-[#087BFF]/30 dark:bg-[#071329]/75">
        <h3 className="text-sm font-bold text-[#0b1736] dark:text-white">
          Password Requirements
        </h3>
        <ul className="mt-3.5 space-y-2.5">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className={`flex items-center gap-2.5 text-xs font-medium transition-colors sm:text-[13px] ${
                rule.met
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {rule.met ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-[#087BFF]/55 dark:text-[#43D9F5]/55" />
              )}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-x-3 gap-y-1 pt-0.5 sm:grid-cols-2">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={`flex items-center gap-1.5 text-[11px] font-medium transition-colors ${
            rule.met
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {rule.met ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Circle className="h-3.5 w-3.5 shrink-0 text-[#087BFF]/60 dark:text-[#43D9F5]/60" />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
