import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Copy,
  Download,
  FileCode2,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ENCODE_FORMATS, transformData } from '../../services/decode/encodeDecodeService.js';
import AddToWatchlistModal from './AddToWatchlistModal.jsx';

export default function EncodeDecodeWorkspace({ onRecordOperation, onPrepareEvidence, onAddToWatchlist, onOutputChange }) {
  const [format, setFormat] = useState('base64');
  const [mode, setMode] = useState('encode');
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [wlModalOpen, setWlModalOpen] = useState(false);

  const formatMeta = ENCODE_FORMATS.find((f) => f.id === format) || ENCODE_FORMATS[0];

  useEffect(() => {
    if (result?.output) {
      onOutputChange?.({
        tool: 'Encode & Decode',
        operation: `${formatMeta.label} ${mode}`,
        label: `${formatMeta.label} ${mode === 'encode' ? 'Encoded' : 'Decoded'} Output`,
        value: result.output,
        allowWatchlist: true,
        downloadName: `cbs-${format}-${mode}.txt`,
      });
    } else {
      onOutputChange?.(null);
    }
  }, [result, format, formatMeta.label, mode, onOutputChange]);

  const handleRun = () => {
    setError('');
    try {
      const res = transformData({ format, mode, input });
      setResult(res);
      onRecordOperation?.({ utility: 'Encode & Decode', operation: `${formatMeta.label} (${mode})` });
    } catch (err) {
      setResult(null);
      setError(err.message || 'Transformation failed.');
    }
  };

  const handleSwap = () => {
    if (!result?.output) return;
    setInput(result.output);
    setMode((prev) => (prev === 'decode' ? 'encode' : 'decode'));
    setResult(null);
    setError('');
  };

  const handleSample = () => {
    setInput(mode === 'decode' ? formatMeta.sampleEncoded : formatMeta.samplePlain);
    setResult(null);
    setError('');
  };

  const handleCopy = async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    if (!result?.output) return;
    const blob = new Blob([result.output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `decode_${format}_${mode}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <section className="cbs-dash-panel flex h-full min-h-0 flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
              <FileCode2 className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Encode &amp; Decode</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Local browser-only encoding and decoding for Base64, URL components, Hexadecimal, HTML Entities, and Unicode.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setInput('');
              setResult(null);
              setError('');
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-300 hover:text-red-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* Format & Mode Controls */}
        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="decode-format" className="mr-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              Format:
            </label>
            <select
              id="decode-format"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setResult(null);
                setError('');
              }}
              className="rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-xs font-medium text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            >
              {ENCODE_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-0.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
            {['encode', 'decode'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setResult(null);
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  mode === m
                    ? 'bg-[#0866E9] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0866E9] dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Input Editor */}
        <div className="mt-3.5 flex min-h-0 flex-1 flex-col">
          <div className="mb-1.5">
            <label htmlFor="decode-input" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Input ({input.length} characters)
            </label>
          </div>
          <textarea
            id="decode-input"
            rows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Paste ${formatMeta.label} text to ${mode}...`}
            className="min-h-[120px] w-full flex-1 resize-none rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 font-mono text-xs text-[#0b1736] placeholder-slate-400 outline-none transition focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-auto flex justify-end pt-3">
          <button
            type="button"
            onClick={handleRun}
            className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{mode === 'decode' ? 'Decode' : 'Encode'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
