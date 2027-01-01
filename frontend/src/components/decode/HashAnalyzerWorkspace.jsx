import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  FileUp,
  Hash,
  Play,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  HASH_ALGORITHMS,
  compareHashes,
  hashFile,
  hashText,
} from '../../services/decode/hashAnalyzerService.js';
import AddToWatchlistModal from './AddToWatchlistModal.jsx';

export default function HashAnalyzerWorkspace({ onRecordOperation, onAddToWatchlist, onOutputChange }) {
  const fileRef = useRef(null);
  const [subMode, setSubMode] = useState('text'); // text | file | compare
  const [wlModalOpen, setWlModalOpen] = useState(false);
  const [algorithm, setAlgorithm] = useState('SHA-256');
  const [textInput, setTextInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [hashResult, setHashResult] = useState(null);

  const [origHash, setOrigHash] = useState('');
  const [compHash, setCompHash] = useState('');
  const [compareResult, setCompareResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (hashResult?.hash) {
      onOutputChange?.({
        tool: 'Hash Analyzer',
        operation: `${hashResult.algorithm} (${hashResult.inputType})`,
        label: `${hashResult.algorithm} Digest`,
        value: hashResult.hash,
        allowWatchlist: true,
        downloadName: `cbs-${hashResult.algorithm.toLowerCase()}.txt`,
      });
    } else {
      onOutputChange?.(null);
    }
  }, [hashResult, onOutputChange]);

  const handleGenerateTextHash = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await hashText(textInput, algorithm);
      setHashResult(res);
      onRecordOperation?.({ utility: 'Hash Analyzer', operation: `${algorithm} (Text)` });
    } catch (err) {
      setError(err.message || 'Hashing failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateFileHash = async (file) => {
    setError('');
    setHashResult(null);
    if (!file) return;
    setSelectedFile(file);
    setLoading(true);
    try {
      const res = await hashFile(file, algorithm);
      setHashResult(res);
      onRecordOperation?.({ utility: 'Hash Analyzer', operation: `${algorithm} (File)` });
    } catch (err) {
      setError(err.message || 'File hashing failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompare = () => {
    setError('');
    try {
      const res = compareHashes(origHash, compHash, algorithm);
      setCompareResult(res);
      onRecordOperation?.({ utility: 'Hash Analyzer', operation: `${algorithm} (Compare)` });
    } catch (err) {
      setCompareResult(null);
      setError(err.message || 'Hash comparison failed.');
    }
  };

  const handleClear = () => {
    setTextInput('');
    setSelectedFile(null);
    setHashResult(null);
    setOrigHash('');
    setCompHash('');
    setCompareResult(null);
    setError('');
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <section className="cbs-dash-panel flex h-full min-h-0 flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
              <Hash className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Hash Analyzer</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Calculate and compare MD5, SHA-1, and SHA-256 hashes locally in the browser.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-300 hover:text-red-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* Mode & Algorithm */}
        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-0.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
            {[
              { id: 'text', label: 'Text Input' },
              { id: 'file', label: 'File Input' },
              { id: 'compare', label: 'Hash Comparison' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSubMode(m.id);
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  subMode === m.id
                    ? 'bg-[#0866E9] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0866E9] dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="hash-algo" className="mr-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              Algorithm:
            </label>
            <select
              id="hash-algo"
              value={algorithm}
              onChange={(e) => {
                setAlgorithm(e.target.value);
                setHashResult(null);
                setCompareResult(null);
              }}
              className="rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-xs font-medium text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            >
              {HASH_ALGORITHMS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Text Input */}
        {subMode === 'text' && (
          <div className="mt-3.5 flex min-h-0 flex-1 flex-col">
            <label htmlFor="hash-text-input" className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Input ({textInput.length} characters)
            </label>
            <textarea
              id="hash-text-input"
              rows={4}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Enter text to hash..."
              aria-label="Text to hash"
              className="min-h-[120px] w-full flex-1 resize-none rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 font-mono text-xs text-[#0b1736] placeholder-slate-400 outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
            />
            <div className="mt-auto flex justify-end pt-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateTextHash}
                className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Generate {algorithm} Hash</span>
              </button>
            </div>
          </div>
        )}

        {/* File Input */}
        {subMode === 'file' && (
          <div className="mt-3.5 flex min-h-0 flex-1 flex-col">
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => handleGenerateFileHash(e.target.files?.[0])}
            />
            <div className="flex min-h-[140px] flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300/80 bg-[#F5F8FF]/70 p-5 text-center dark:border-[#087BFF]/35 dark:bg-[#0B1932]/60">
              <FileUp className="h-8 w-8 text-[#0866E9] dark:text-[#43D9F5]" />
              <p className="mt-2 text-xs font-semibold text-[#0b1736] dark:text-white">
                {selectedFile
                  ? `${selectedFile.name} (${selectedFile.size.toLocaleString()} bytes)`
                  : 'Select a local file to compute its hash (max 50 MB)'}
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={loading}
                className="cbs-btn-primary mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <span>{loading ? 'Hashing...' : 'Choose File'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Hash Comparison */}
        {subMode === 'compare' && (
          <div className="mt-3.5 flex min-h-0 flex-1 flex-col gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Original Hash ({algorithm})
              </label>
              <input
                type="text"
                value={origHash}
                onChange={(e) => setOrigHash(e.target.value)}
                placeholder={`Enter expected ${algorithm} hex digest...`}
                className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 font-mono text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Comparison Hash ({algorithm})
              </label>
              <input
                type="text"
                value={compHash}
                onChange={(e) => setCompHash(e.target.value)}
                placeholder={`Enter comparison ${algorithm} hex digest...`}
                className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 font-mono text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
              />
            </div>
            <div className="mt-auto flex justify-end pt-2">
              <button
                type="button"
                onClick={handleCompare}
                className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Scale className="h-3.5 w-3.5" />
                <span>Compare Hashes</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
      </section>

      {/* Comparison Result */}
      {compareResult && subMode === 'compare' && (
        <section
          className={`rounded-2xl border p-4 text-xs ${
            compareResult.match
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          <p className="text-sm font-bold">{compareResult.match ? 'Match' : 'No Match'}</p>
          <p className="mt-1">{compareResult.note}</p>
        </section>
      )}
      <AddToWatchlistModal
        open={wlModalOpen}
        defaultName={`${hashResult?.algorithm || algorithm} Hash`}
        tool="Hash Analyzer"
        operation={`${hashResult?.algorithm || algorithm} (${hashResult?.inputType || subMode})`}
        onClose={() => setWlModalOpen(false)}
        onSave={(customName) => {
          onAddToWatchlist?.({
            name: customName,
            tool: 'Hash Analyzer',
            operation: `${hashResult?.algorithm || algorithm} (${hashResult?.inputType || subMode})`,
            value: hashResult?.hash || '',
          });
          setWlModalOpen(false);
        }}
      />
    </div>
  );
}
