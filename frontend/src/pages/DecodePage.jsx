import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileCode2,
  Hash,
  History,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import AddToWatchlistModal from '../components/decode/AddToWatchlistModal.jsx';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import EncodeDecodeWorkspace from '../components/decode/EncodeDecodeWorkspace.jsx';
import HashAnalyzerWorkspace from '../components/decode/HashAnalyzerWorkspace.jsx';
import EncryptionWorkspace from '../components/decode/EncryptionWorkspace.jsx';
import DecodeWatchlistPanel from '../components/decode/DecodeWatchlistPanel.jsx';
import DecodeHistoryPanel from '../components/decode/DecodeHistoryPanel.jsx';
import { fetchUserProfile } from '../services/dashboardService.js';
import { stageIncidentDraft } from '../services/incidentService.js';
import {
  addDecodeHistoryItem,
  addDecodeWatchlistItem,
  getDecodeHistory,
  getDecodeWatchlist,
} from '../services/decode/decodeStorageService.js';

const UTILITIES = [
  { id: 'encode-decode', label: 'Encode & Decode', icon: FileCode2 },
  { id: 'hash-analyzer', label: 'Hash Analyzer', icon: Hash },
  { id: 'encryption', label: 'Encryption & Decryption', icon: Lock },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { id: 'history', label: 'Investigation History', icon: History },
];

export default function DecodePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const validUtilIds = UTILITIES.map((u) => u.id);
  const urlTab = searchParams.get('tab');

  const [profile, setProfile] = useState(null);
  const [activeUtility, setActiveUtilityState] = useState(
    validUtilIds.includes(urlTab) ? urlTab : 'encode-decode'
  );
  const [searchQuery, setSearchQuery] = useState('');
  // Persistent metadata-only history & user-approved non-sensitive watchlist
  const [watchlistItems, setWatchlistItems] = useState(() => getDecodeWatchlist());
  const [historyItems, setHistoryItems] = useState(() => getDecodeHistory());
  const [sessionOps, setSessionOps] = useState([]);
  const [stagedEvidence, setStagedEvidence] = useState(null);
  const [latestOutput, setLatestOutput] = useState(null);
  const [outputCopied, setOutputCopied] = useState(false);
  const [outputWlOpen, setOutputWlOpen] = useState(false);

  const setActiveUtility = useCallback(
    (utilId) => {
      setActiveUtilityState(utilId);
      setLatestOutput(null);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', utilId);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    fetchUserProfile().then(setProfile).catch(() => {});
  }, []);

  const handleRecordOperation = ({ utility, operation }) => {
    const nextHistory = addDecodeHistoryItem({ utility, operation });
    setHistoryItems(nextHistory);
    setSessionOps((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        utility,
        operation,
        timestamp: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 1),
    ]);
  };

  const handleAddToWatchlist = (entry) => {
    const next = addDecodeWatchlistItem(entry);
    setWatchlistItems(next);
  };

  const handlePrepareEvidence = ({ utility, operation, description }) => {
    setStagedEvidence({
      source_module: 'decode',
      utility,
      operation,
      created_at: new Date().toISOString(),
      description,
    });
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <DashboardLayout
      activeModuleId="decode"
      profile={profile}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onClearSearch={() => setSearchQuery('')}
    >
      {({ openPendingNotice }) => (
        <div className="flex flex-col gap-3.5 lg:min-h-[calc(100dvh-104px)]">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Home</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Decode</span>
          </nav>

          {/* Hero Banner */}
          <section className="cbs-module-banner relative overflow-hidden rounded-2xl border border-blue-200/80 p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Decode
                </h1>
                <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                  Encode, decode and analyse security data using integrated local processing tools.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-blue-200/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#43D9F5]" />
                    <span>{todayFormatted}</span>
                  </span>
                  <span>|</span>
                  <span>Local Browser Cryptography &amp; Analysis</span>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-4 py-2.5 text-xs backdrop-blur-md">
                <p className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>100% Local Processing</span>
                </p>
                <p className="text-[11px] text-blue-100/80">
                  Inputs, keys &amp; tokens never leave your browser
                </p>
              </div>
            </div>
          </section>

          {/* Primary Utility Selectors */}
          <div className="flex flex-wrap items-center gap-2 border-b border-blue-200/70 pb-2.5 dark:border-[#087BFF]/20">
            {UTILITIES.map((util) => {
              const Icon = util.icon;
              const active = activeUtility === util.id;
              return (
                <button
                  key={util.id}
                  type="button"
                  onClick={() => setActiveUtility(util.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                    active
                      ? 'cbs-btn-primary shadow-sm'
                      : 'border border-blue-200/80 bg-white text-slate-600 hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/25 dark:bg-[#071329] dark:text-slate-300 dark:hover:text-[#43D9F5]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{util.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Grid: Active Utility (Left) + Session Metadata & Output Results (Right) */}
          <div className="grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            <div className={`min-h-0 ${activeUtility === 'watchlist' || activeUtility === 'history' ? 'lg:col-span-12' : 'lg:col-span-8'}`}>
              {activeUtility === 'encode-decode' && (
                <EncodeDecodeWorkspace
                  onRecordOperation={handleRecordOperation}
                  onPrepareEvidence={handlePrepareEvidence}
                  onAddToWatchlist={handleAddToWatchlist}
                  onOutputChange={setLatestOutput}
                />
              )}
              {activeUtility === 'hash-analyzer' && (
                <HashAnalyzerWorkspace
                  onRecordOperation={handleRecordOperation}
                  onAddToWatchlist={handleAddToWatchlist}
                  onOutputChange={setLatestOutput}
                />
              )}
              {activeUtility === 'encryption' && (
                <EncryptionWorkspace
                  onRecordOperation={handleRecordOperation}
                  onAddToWatchlist={handleAddToWatchlist}
                  onOutputChange={setLatestOutput}
                />
              )}
              {activeUtility === 'watchlist' && (
                <DecodeWatchlistPanel items={watchlistItems} onChange={setWatchlistItems} />
              )}
              {activeUtility === 'history' && (
                <DecodeHistoryPanel items={historyItems} onChange={setHistoryItems} />
              )}
            </div>

            {activeUtility !== 'watchlist' && activeUtility !== 'history' && (
              <aside className="flex h-full min-h-0 flex-col gap-4 lg:col-span-4">
                {/* Top-Right: Session Metadata */}
                <section className="cbs-dash-panel flex min-h-0 flex-1 flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#0b1736] dark:text-white">
                      <Clock className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span className="truncate">Session Metadata</span>
                    </h2>
                    <button
                      type="button"
                      disabled={sessionOps.length === 0}
                      onClick={() => setSessionOps([])}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-500 disabled:opacity-40"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    In-memory operation log only (no sensitive values stored).
                  </p>

                  {sessionOps.length === 0 ? (
                    <div className="mt-3 flex flex-1 items-center justify-center rounded-xl border border-dashed border-blue-200 p-3 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                      No operations recorded in this session yet.
                    </div>
                  ) : (
                    <ul className="mt-3 flex-1 space-y-2 overflow-y-auto">
                      {sessionOps.map((op) => (
                        <li
                          key={op.id}
                          className="flex items-center justify-between rounded-xl bg-[#F5F8FF] px-3 py-2 text-xs dark:bg-[#0B1932]"
                        >
                          <div>
                            <p className="font-semibold text-[#0b1736] dark:text-white">{op.utility}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{op.operation}</p>
                          </div>
                          <span className="font-mono text-[10px] text-slate-400">{op.timestamp}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Right-Side: Output Results */}
                <section className="cbs-dash-panel flex min-h-0 flex-1 flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#0b1736] dark:text-white">
                      <FileCode2 className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span className="truncate">Output Results</span>
                    </h2>
                    {latestOutput?.value && (
                      <button
                        type="button"
                        onClick={() => setLatestOutput(null)}
                        className="shrink-0 text-[11px] font-medium text-slate-500 hover:text-red-500"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {!latestOutput?.value ? (
                    <div className="mt-3 flex flex-1 items-center justify-center rounded-xl border border-dashed border-blue-200 p-4 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                      Run an Encode, Decode, Hash, Encrypt, or Decrypt operation to see results here.
                    </div>
                  ) : (
                    <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {latestOutput.label}
                      </p>
                      <pre className="min-h-[84px] flex-1 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-blue-100 bg-[#F5F8FF] p-3 font-mono text-xs text-[#0b1736] dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-blue-100">
                        {latestOutput.value}
                      </pre>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(latestOutput.value);
                            setOutputCopied(true);
                            setTimeout(() => setOutputCopied(false), 1600);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 text-xs font-medium text-[#0866E9] dark:border-[#087BFF]/30 dark:text-[#43D9F5]"
                        >
                          {outputCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{outputCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                        {latestOutput.allowWatchlist && (
                          <button
                            type="button"
                            onClick={() => setOutputWlOpen(true)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 text-xs font-medium text-[#0866E9] dark:border-[#087BFF]/30 dark:text-[#43D9F5]"
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                            <span>Add to Watchlist</span>
                          </button>
                        )}
                        {latestOutput.downloadName && (
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob([latestOutput.value], { type: 'text/plain;charset=utf-8' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = latestOutput.downloadName;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              URL.revokeObjectURL(url);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-[#087BFF]/30 dark:text-slate-300"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </section>

                {stagedEvidence && (
                  <section className="cbs-dash-panel rounded-2xl border border-[#087BFF]/40 bg-[#EAF2FF]/60 p-4 dark:border-[#087BFF]/35 dark:bg-[#087BFF]/15">
                    <h2 className="text-sm font-semibold text-[#0b1736] dark:text-white">
                      Incident Evidence Contract
                    </h2>
                    <pre className="mt-2 overflow-auto rounded-xl bg-white/90 p-2.5 font-mono text-[11px] text-[#0b1736] dark:bg-[#071329] dark:text-blue-100">
                      {JSON.stringify(stagedEvidence, null, 2)}
                    </pre>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          stageIncidentDraft({
                            title: `Decode Evidence: ${stagedEvidence.operation}`,
                            description: stagedEvidence.description,
                            severity: 'medium',
                            source_module: 'decode',
                            evidence: [
                              {
                                evidence_type: stagedEvidence.utility,
                                source_module: 'decode',
                                title: stagedEvidence.operation,
                                description: stagedEvidence.description,
                                evidence_data: {
                                  operation: stagedEvidence.operation,
                                  created_at: stagedEvidence.created_at,
                                },
                              },
                            ],
                          });
                          navigate('/incidents');
                        }}
                        className="cbs-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        Attach to Incident
                      </button>
                      <button
                        type="button"
                        onClick={() => setStagedEvidence(null)}
                        className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                      >
                        Dismiss
                      </button>
                    </div>
                  </section>
                )}
              </aside>
            )}
          </div>

          <AddToWatchlistModal
            open={outputWlOpen}
            defaultName={latestOutput?.label || 'Decode Result'}
            tool={latestOutput?.tool || 'Decode'}
            operation={latestOutput?.operation || 'Result'}
            onClose={() => setOutputWlOpen(false)}
            onSave={(customName) => {
              if (latestOutput?.value && latestOutput.allowWatchlist) {
                handleAddToWatchlist({
                  name: customName,
                  tool: latestOutput.tool,
                  operation: latestOutput.operation,
                  value: latestOutput.value,
                });
              }
              setOutputWlOpen(false);
            }}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
