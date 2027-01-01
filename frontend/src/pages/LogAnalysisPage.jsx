import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  ChevronRight,
  FileSearch,
  History,
  LayoutGrid,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import LogUploadPanel from '../components/log-analysis/LogUploadPanel.jsx';
import AnalysisOverviewPanel from '../components/log-analysis/AnalysisOverviewPanel.jsx';
import AnalysedLogsTable from '../components/log-analysis/AnalysedLogsTable.jsx';
import ThreatDetectionWorkspace from '../components/log-analysis/logx/threat-detection/ThreatDetectionWorkspace.jsx';
import SecurityFindingsPanel from '../components/log-analysis/SecurityFindingsPanel.jsx';
import ThreatIntelligenceWorkspace from '../components/log-analysis/logx/threat-intelligence/ThreatIntelligenceWorkspace.jsx';
import AnalysisHistoryTable from '../components/log-analysis/AnalysisHistoryTable.jsx';
import EventDetailDrawer from '../components/log-analysis/EventDetailDrawer.jsx';
import { fetchUserProfile } from '../services/dashboardService.js';
import {
  clearLogAnalysisCache,
  fetchAnalysisJobs,
  fetchJobEventStats,
  fetchJobFindings,
  readCachedJobs,
} from '../services/logAnalysisService.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'upload', label: 'Upload Logs', icon: UploadCloud },
  { id: 'logs', label: 'Analysed Logs', icon: FileSearch },
  { id: 'findings', label: 'Security Findings', icon: ShieldAlert },
  { id: 'history', label: 'Analysis History', icon: History },
];

export default function LogAnalysisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabIds = TABS.map((t) => t.id);
  const urlTab = searchParams.get('tab');
  const urlJobId = searchParams.get('job');
  const [activeTab, setActiveTabState] = useState(
    validTabIds.includes(urlTab) ? urlTab : 'overview'
  );
  const [viewingLogSet, setViewingLogSet] = useState(Boolean(urlJobId && urlTab === 'logs'));
  const [viewingFindingsLogSet, setViewingFindingsLogSet] = useState(
    Boolean(urlJobId && urlTab === 'findings')
  );

  const setActiveTab = useCallback(
    (tabId) => {
      setActiveTabState(tabId);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', tabId);
          next.delete('job');
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setUrlJobId = useCallback(
    (jobId) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', activeTab);
          if (jobId) next.set('job', jobId);
          else next.delete('job');
          return next;
        },
        { replace: true }
      );
    },
    [activeTab, setSearchParams]
  );
  const [profile, setProfile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const cachedJobs = readCachedJobs();
  const [activeJob, setActiveJob] = useState(() => {
    const items = cachedJobs?.items || [];
    if (urlJobId) return items.find((j) => j.id === urlJobId) || null;
    return items[0] || null;
  });
  const [allJobs, setAllJobs] = useState(() => cachedJobs?.items || []);
  const [totalJobs, setTotalJobs] = useState(
    () => cachedJobs?.pagination?.total || cachedJobs?.items?.length || 0
  );
  const [findings, setFindings] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [recentRiskCounts, setRecentRiskCounts] = useState({});

  useEffect(() => {
    const recent = allJobs.slice(0, 5);
    if (recent.length === 0) return;
    let cancelled = false;
    (async () => {
      const next = {};
      await Promise.all(
        recent.map(async (j) => {
          try {
            const st = await fetchJobEventStats(j.id);
            next[j.id] = {
              suspicious: st.suspicious,
              highestSeverity: st.highestSeverity || (st.suspicious > 0 ? 'medium' : 'low'),
            };
          } catch {
            next[j.id] = { suspicious: 0, highestSeverity: 'low' };
          }
        })
      );
      if (!cancelled) setRecentRiskCounts((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
  }, [allJobs]);

  const loadInitial = useCallback(async () => {
    const [profRes, jobsRes] = await Promise.allSettled([
      fetchUserProfile(),
      fetchAnalysisJobs({ page: 1, limit: 100 }),
    ]);
    if (profRes.status === 'fulfilled') setProfile(profRes.value);
    if (jobsRes.status === 'fulfilled') {
      const items = jobsRes.value.items || [];
      setAllJobs(items);
      setTotalJobs(jobsRes.value.pagination?.total || items.length);
      if (urlJobId) {
        const matched = items.find((j) => j.id === urlJobId);
        if (matched) setActiveJob(matched);
      } else {
        setActiveJob((prev) => prev || (items.length > 0 ? items[0] : null));
      }
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial, refreshToken]);

  useEffect(() => {
    if (!activeJob?.id) {
      setFindings([]);
      return;
    }
    fetchJobFindings(activeJob.id)
      .then((res) => setFindings(res.items || []))
      .catch(() => setFindings([]));
  }, [activeJob?.id]);

  const handleJobCompleted = (job) => {
    clearLogAnalysisCache();
    setActiveJob(job);
    setRefreshToken((t) => t + 1);
    setTotalJobs((n) => n + 1);
  };

  const handleJobDeleted = (deletedId, remaining) => {
    setRefreshToken((t) => t + 1);
    setTotalJobs((n) => Math.max(0, n - 1));
    if (activeJob?.id === deletedId) {
      setActiveJob(remaining && remaining.length > 0 ? remaining[0] : null);
      setSelectedEvent(null);
      setViewingLogSet(false);
      setViewingFindingsLogSet(false);
    }
  };

  return (
    <DashboardLayout
      profile={profile}
      activeModuleId="log-analysis"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onClearSearch={() => setSearchQuery('')}
    >
      {({ openPendingNotice }) => (
        <div className="space-y-5">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Home</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Log Analysis</span>
          </nav>

          {/* Hero Banner */}
          <section className="cbs-module-banner relative overflow-hidden rounded-2xl border border-blue-200/80 p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Log <span className="text-[#43D9F5]">Analysis</span>
                </h1>
                <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                  Upload, process and investigate security logs to identify suspicious activities and security findings.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-blue-200/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#43D9F5]" />
                    <span>
                      {new Date().toLocaleDateString(undefined, {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                  </span>
                  <span>|</span>
                  <span>Security Log Parsing, Detection &amp; Findings Analysis</span>
                </div>
              </div>
            </div>
          </section>

          {/* Primary 5-Tab Workspace Navigation */}
          <nav
            aria-label="Log Analysis sections"
            className="flex flex-wrap gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'logs') setViewingLogSet(false);
                    if (tab.id === 'findings') setViewingFindingsLogSet(false);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0866E9] to-[#087BFF] text-white shadow-[0_6px_16px_rgba(8,123,255,0.28)]'
                      : 'border border-blue-100 bg-white text-slate-600 hover:border-[#087BFF]/45 hover:text-[#0866E9] dark:border-[#087BFF]/25 dark:bg-[#0B1932] dark:text-slate-300 dark:hover:text-[#43D9F5]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tab Content */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <AnalysisOverviewPanel
                job={activeJob}
                jobs={allJobs}
                findings={findings}
                totalJobs={totalJobs}
              />

              <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
                {/* Left: Recent Analysed Logs */}
                <section className="cbs-dash-panel flex h-full flex-col p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#0b1736] dark:text-white">
                      <FileSearch className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span>Recent Analysed Logs</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setViewingLogSet(false);
                        setActiveTab('logs');
                      }}
                      className="shrink-0 text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                    >
                      View All →
                    </button>
                  </div>

                  {allJobs.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-blue-200 p-6 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                      No analysed logsets yet.
                    </p>
                  ) : (
                    <table className="w-full table-fixed text-left text-xs">
                      <thead>
                        <tr className="border-b border-blue-100 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                          <th className="w-[50%] pb-2.5 pr-2">File Name</th>
                          <th className="w-[16%] pb-2.5 pr-2">Records</th>
                          <th className="w-[20%] pb-2.5 pr-2">Status</th>
                          <th className="w-[14%] pb-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {allJobs.slice(0, 5).map((j) => {
                          const s = String(j.processing_status || '').toLowerCase();
                          const isFailed = s === 'failed';
                          const isProc = s === 'processing';
                          const label = isFailed ? 'Failed' : isProc ? 'Processing' : 'Completed';
                          const badge = isFailed
                            ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                            : isProc
                            ? 'bg-blue-100 text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
                          return (
                            <tr key={j.id} className="hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5">
                              <td className="truncate py-2.5 pr-2 font-semibold text-[#0b1736] dark:text-white" title={j.original_filename}>
                                {j.original_filename}
                              </td>
                              <td className="py-2.5 pr-2 font-medium text-slate-700 dark:text-slate-200">
                                {Number(j.total_events ?? 0)}
                              </td>
                              <td className="py-2.5 pr-2 whitespace-nowrap">
                                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge}`}>
                                  {label}
                                </span>
                              </td>
                              <td className="py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveJob(j);
                                    setViewingLogSet(true);
                                    setActiveTabState('logs');
                                    setSearchParams(
                                      (prev) => {
                                        const next = new URLSearchParams(prev);
                                        next.set('tab', 'logs');
                                        next.set('job', j.id);
                                        return next;
                                      },
                                      { replace: true }
                                    );
                                  }}
                                  className="font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                                >
                                  Open
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </section>

                {/* Right: Recent Security Findings */}
                <section className="cbs-dash-panel flex h-full flex-col p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#0b1736] dark:text-white">
                      <ShieldAlert className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                      <span>Recent Security Findings</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setViewingFindingsLogSet(false);
                        setActiveTab('findings');
                      }}
                      className="shrink-0 text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                    >
                      View All →
                    </button>
                  </div>

                  {allJobs.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-blue-200 p-6 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
                      No security findings yet.
                    </p>
                  ) : (
                    <table className="w-full table-fixed text-left text-xs">
                      <thead>
                        <tr className="border-b border-blue-100 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                          <th className="w-[50%] pb-2.5 pr-2">File Name</th>
                          <th className="w-[18%] pb-2.5 pr-2">Suspicious</th>
                          <th className="w-[18%] pb-2.5 pr-2">Risk</th>
                          <th className="w-[14%] pb-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {allJobs.slice(0, 5).map((j) => {
                          const entry = recentRiskCounts[j.id];
                          const susp = entry?.suspicious;
                          const sev = String(entry?.highestSeverity || 'low').toLowerCase();
                          const sevCls =
                            sev === 'critical'
                              ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                              : sev === 'high'
                                ? 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                                : sev === 'medium'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  : 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300';
                          const sevLabel =
                            sev === 'critical'
                              ? 'Critical'
                              : sev === 'high'
                                ? 'High'
                                : sev === 'medium'
                                  ? 'Medium'
                                  : 'Low';
                          return (
                            <tr key={j.id} className="hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5">
                              <td className="truncate py-2.5 pr-2 font-semibold text-[#0b1736] dark:text-white" title={j.original_filename}>
                                {j.original_filename}
                              </td>
                              <td className="py-2.5 pr-2 font-bold text-red-600 dark:text-red-400">
                                {susp !== undefined ? susp : '—'}
                              </td>
                              <td className="py-2.5 pr-2 whitespace-nowrap">
                                {susp !== undefined ? (
                                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${sevCls}`}>
                                    {sevLabel}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveJob(j);
                                    setViewingFindingsLogSet(true);
                                    setActiveTabState('findings');
                                    setSearchParams(
                                      (prev) => {
                                        const next = new URLSearchParams(prev);
                                        next.set('tab', 'findings');
                                        next.set('job', j.id);
                                        return next;
                                      },
                                      { replace: true }
                                    );
                                  }}
                                  className="font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                                >
                                  Open
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </section>
              </div>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="w-full">
              <LogUploadPanel
                onJobCompleted={(job) => {
                  handleJobCompleted(job);
                  if (job?.processing_status !== 'failed') {
                    setSelectedEvent(null);
                    setViewingLogSet(true);
                    setActiveTab('logs');
                  }
                }}
              />
            </div>
          )}

          {selectedEvent ? (
            <EventDetailDrawer
              event={selectedEvent}
              findings={findings}
              job={activeJob}
              backLabel={activeTab === 'logs' ? 'Back to Analysed Logs' : 'Back'}
              onClose={() => setSelectedEvent(null)}
            />
          ) : (
            <>
              {activeTab === 'logs' && (
                <ThreatDetectionWorkspace
                  initialLogset={viewingLogSet ? activeJob : null}
                  refreshToken={refreshToken}
                  onJobDeleted={handleJobDeleted}
                  onSelectJob={(job) => {
                    setActiveJob(job);
                    setViewingLogSet(Boolean(job));
                    setUrlJobId(job?.id || null);
                  }}
                  onInspectEvent={(ev, job) => {
                    if (job) setActiveJob(job);
                    setSelectedEvent(ev);
                  }}
                />
              )}

              {activeTab === 'findings' && (
                <ThreatIntelligenceWorkspace
                  activeJob={activeJob}
                  initialSelectedJob={viewingFindingsLogSet ? activeJob : null}
                  findings={findings}
                  refreshToken={refreshToken}
                  onSelectJob={(job) => {
                    setActiveJob(job);
                    setViewingFindingsLogSet(Boolean(job));
                    setUrlJobId(job?.id || null);
                  }}
                  onJobDeleted={handleJobDeleted}
                  onOpenNotice={(title, msg) => openPendingNotice(title, null, msg)}
                />
              )}

              {activeTab === 'history' && (
                <AnalysisHistoryTable
                  title="Processed Logs"
                  hideActions
                  activeJobId={activeJob?.id}
                  refreshToken={refreshToken}
                  onJobDeleted={handleJobDeleted}
                />
              )}
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
