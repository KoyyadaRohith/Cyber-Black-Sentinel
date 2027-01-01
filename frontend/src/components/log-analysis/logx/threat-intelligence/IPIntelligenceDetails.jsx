import React from 'react';
import { ChevronLeft, ChevronRight, Globe, Loader2, RefreshCw, X } from 'lucide-react';
import AbuseIPDBResults from './AbuseIPDBResults.jsx';
import CombinedAssessment from './CombinedAssessment.jsx';
import InternalEvidence from './InternalEvidence.jsx';
import VirusTotalResults from './VirusTotalResults.jsx';

export default function IPIntelligenceDetails({
  result,
  loading = false,
  error = '',
  ipList = [],
  currentIndex = -1,
  onNavigateIndex,
  onRefresh,
  onClose,
}) {
  if (!result && !loading && !error) return null;

  const canPrev = currentIndex > 0;
  const canNext = currentIndex >= 0 && currentIndex < ipList.length - 1;
  const category = result?.ip_category || 'INVALID';
  const eligible = Boolean(result?.is_eligible);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
              <Globe className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
              <span className="font-mono">{result?.ip_address || ipList[currentIndex] || 'IP Details'}</span>
            </h3>
            {result && (
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Classification: <strong>{result.category_label || category}</strong> ·{' '}
                {eligible ? 'Eligible for external lookup' : 'External lookup skipped for privacy/safety'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {ipList.length > 1 && currentIndex >= 0 && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-blue-100 bg-[#F5F8FF] px-2 py-1 text-[11px] dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <button
                  type="button"
                  disabled={!canPrev || loading}
                  onClick={() => onNavigateIndex?.(currentIndex - 1)}
                  aria-label="Previous IP"
                  className="rounded p-0.5 hover:bg-blue-100 disabled:opacity-35 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1 font-semibold">
                  {currentIndex + 1} / {ipList.length}
                </span>
                <button
                  type="button"
                  disabled={!canNext || loading}
                  onClick={() => onNavigateIndex?.(currentIndex + 1)}
                  aria-label="Next IP"
                  className="rounded p-0.5 hover:bg-blue-100 disabled:opacity-35 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {result && eligible && onRefresh && (
              <button
                type="button"
                disabled={loading}
                onClick={() => onRefresh(result.ip_address)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0866E9] hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close IP intelligence details"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {loading && !result && (
            <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#0866E9]" />
              <span>Querying Threat Intelligence providers...</span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {result && (
            <>
              {/* Combined Assessment */}
              <CombinedAssessment
                assessment={result.assessment}
                lookupStatus={result.lookup_status}
                cached={result.cached}
                queriedAt={result.queried_at}
              />

              {/* IP Classification Reason for Skipped/Invalid */}
              {!eligible && result.reason && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>External Lookup Skipped ({category}):</strong> {result.reason}
                </div>
              )}

              {/* Provider Cards Side by Side */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <VirusTotalResults data={result.virustotal} />
                <AbuseIPDBResults data={result.abuseipdb} />
              </div>

              {/* Internal Sentinel Evidence */}
              <InternalEvidence data={result.internal_evidence} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
