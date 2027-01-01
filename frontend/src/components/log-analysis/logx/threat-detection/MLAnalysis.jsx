import React, { useEffect, useMemo, useState } from 'react';
import { Cpu, Info, Loader2 } from 'lucide-react';
import { fetchLogXModelAnalysis } from '../../../../services/logxThreatDetectionService.js';

const BUCKETS = [
  { label: '0.0–0.2', min: 0.0, max: 0.2 },
  { label: '0.2–0.4', min: 0.2, max: 0.4 },
  { label: '0.4–0.6', min: 0.4, max: 0.6 },
  { label: '0.6–0.8', min: 0.6, max: 0.8 },
  { label: '0.8–1.0', min: 0.8, max: 1.01 },
];

export default function MLAnalysis({ loadedResults = [] }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchLogXModelAnalysis({ signal: controller.signal })
      .then(setAnalysis)
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        setError(err?.response?.data?.message || 'Unable to load ML model metadata.');
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const histogram = useMemo(() => {
    const counts = BUCKETS.map((b) => ({ ...b, count: 0 }));
    for (const r of loadedResults) {
      const sc = Number(r.random_forest_suspicion_score);
      if (!Number.isFinite(sc)) continue;
      for (const b of counts) {
        if (sc >= b.min && sc < b.max) {
          b.count += 1;
          break;
        }
      }
    }
    const maxCount = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, pct: (c.count / maxCount) * 100 }));
  }, [loadedResults]);

  const hasScores = histogram.some((b) => b.count > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
        <Loader2 className="h-4.5 w-4.5 animate-spin text-[#0866E9]" />
        <span>Loading production model analysis...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </div>
    );
  }

  const models = analysis?.models ? Object.entries(analysis.models) : [];

  return (
    <div className="space-y-5 text-xs">
      {/* Header Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-[#F5F8FF]/70 px-4 py-3 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
        <div className="flex items-center gap-2 font-semibold text-[#0b1736] dark:text-white">
          <Cpu className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>Registry v{analysis?.registry_version} · Risk Methodology {analysis?.methodology_version}</span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Default model: <strong className="font-mono">{analysis?.default_model}</strong>
        </span>
      </div>

      {/* PU Evaluation Note */}
      {analysis?.pu_metrics_note && (
        <div className="flex items-start gap-2 rounded-xl border border-blue-200/80 bg-[#EAF2FF]/60 p-3.5 text-[11px] text-slate-700 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>{analysis.pu_metrics_note}</span>
        </div>
      )}

      {/* 4 Production Model Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {models.map(([key, meta]) => {
          const ev = meta.evaluation_summary || {};
          const th = meta.suspicion_thresholds || {};
          return (
            <div key={key} className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#0b1736] dark:text-white">{meta.model_name}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.algorithm}</p>
                </div>
                <span className="rounded-md bg-[#EAF2FF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                  v{meta.model_version}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
                <div><dt className="text-slate-500">Features</dt><dd className="font-bold">{meta.feature_count}</dd></div>
                <div><dt className="text-slate-500">Thresholds (Med / High)</dt><dd className="font-mono font-semibold">{th.medium ?? '—'} / {th.high ?? '—'}</dd></div>
                <div><dt className="text-slate-500">val_recall_5pct</dt><dd className="font-mono font-bold">{ev.val_recall_5pct ?? 'Not Available'}</dd></div>
                <div><dt className="text-slate-500">test_recall_5pct</dt><dd className="font-mono font-bold">{ev.test_recall_5pct ?? 'Not Available'}</dd></div>
                <div><dt className="text-slate-500">test_pu_ap_retrieval</dt><dd className="font-mono font-bold">{ev.test_pu_ap_retrieval ?? 'Not Available'}</dd></div>
                <div><dt className="text-slate-500">Accuracy / Precision / F1</dt><dd className="text-slate-500">Not Available (PU)</dd></div>
              </dl>
            </div>
          );
        })}
      </div>

      {/* 5-Bucket RF Suspicion Score Histogram */}
      <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
        <h4 className="text-sm font-bold text-[#0b1736] dark:text-white">
          Random Forest Suspicion Score Distribution
        </h4>
        {!hasScores ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            No detection scores loaded for this logset yet. Run Detection in the <strong>Results</strong> tab to populate the 5-bucket histogram.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {histogram.map((b) => (
              <div key={b.label} className="flex items-center gap-3 text-[11px]">
                <span className="w-14 font-mono font-semibold text-slate-600 dark:text-slate-300">{b.label}</span>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0866E9] to-[#43D9F5] transition-all"
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right font-bold text-[#0b1736] dark:text-white">{b.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feature Importance Note (honest unavailable state) */}
      <div className="rounded-xl border border-dashed border-blue-200 p-4 text-[11px] text-slate-600 dark:border-[#087BFF]/25 dark:text-slate-400">
        <strong>Top 8 Mean Feature Importances:</strong> Not exposed by the current <code>/api/v1/threat-detection/analysis</code> metadata endpoint — displayed as unavailable rather than fabricated.
      </div>
    </div>
  );
}
