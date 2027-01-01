import React, { useState } from 'react';
import { Download, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from 'lucide-react';

export default function PdfPreviewModal({
  open,
  report,
  blobUrl,
  onClose,
  onDownload,
}) {
  const [zoom, setZoom] = useState(100);
  const [fullscreen, setFullscreen] = useState(false);

  if (!open || !report) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className={`flex flex-col rounded-2xl border border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329] ${
          fullscreen ? 'h-[95vh] w-[96vw]' : 'h-[82vh] w-full max-w-4xl'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 px-4 py-3 dark:border-[#087BFF]/20">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#0b1736] dark:text-white">
              {report.report_name}
            </h3>
            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              ID: {report.id}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 15))}
              title="Zoom out"
              className="rounded-lg border border-blue-200 p-1.5 text-slate-600 dark:border-[#087BFF]/30 dark:text-slate-300"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 15))}
              title="Zoom in"
              className="rounded-lg border border-blue-200 p-1.5 text-slate-600 dark:border-[#087BFF]/30 dark:text-slate-300"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              title="Toggle fullscreen"
              className="rounded-lg border border-blue-200 p-1.5 text-slate-600 dark:border-[#087BFF]/30 dark:text-slate-300"
            >
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onDownload(report)}
              className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-3 dark:bg-[#030817]">
          {blobUrl ? (
            <iframe
              title={`PDF Preview - ${report.report_name}`}
              src={`${blobUrl}#zoom=${zoom}`}
              className="h-full w-full rounded-xl border border-blue-100 bg-white dark:border-[#087BFF]/20"
            />
          ) : (
            <p className="p-8 text-center text-xs text-slate-500">Loading PDF preview...</p>
          )}
        </div>
      </div>
    </div>
  );
}
