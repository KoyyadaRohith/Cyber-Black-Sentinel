import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from 'lucide-react';

const STATUS_STYLES = {
  loading: {
    ring: 'border-blue-400/35 bg-[#061329]/80 text-blue-200',
    iconBox: 'bg-[#087BFF]/20 text-[#43D9F5]',
    badge: 'text-[#43D9F5]',
    Icon: Loader2,
  },
  operational: {
    ring: 'border-emerald-400/40 bg-[#061329]/85 text-white',
    iconBox: 'bg-emerald-500/20 text-emerald-400',
    badge: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  degraded: {
    ring: 'border-amber-400/45 bg-[#061329]/85 text-white',
    iconBox: 'bg-amber-500/20 text-amber-300',
    badge: 'text-amber-300',
    Icon: AlertTriangle,
  },
  unavailable: {
    ring: 'border-red-400/45 bg-[#061329]/85 text-white',
    iconBox: 'bg-red-500/20 text-red-400',
    badge: 'text-red-400',
    Icon: XCircle,
  },
};

export default function SecurityStatus({ health, loading = false }) {
  const key = loading ? 'loading' : health?.state || 'unavailable';
  const style = STATUS_STYLES[key] || STATUS_STYLES.unavailable;
  const Icon = style.Icon;

  return (
    <div className="flex items-center gap-3.5 text-white">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconBox}`}>
        <Icon className={`h-6 w-6 ${key === 'loading' ? 'animate-spin' : ''}`} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-wide text-blue-200/80 uppercase">
          Security Status
        </p>
        <p className={`text-base font-extrabold leading-tight ${style.badge}`}>
          {loading ? 'Checking...' : health?.label || 'Unavailable'}
        </p>
        <p className="truncate text-[11px] text-slate-300">
          {loading ? 'Verifying API & database health' : health?.detail || 'Service check unavailable'}
        </p>
      </div>
    </div>
  );
}
