import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronRight,
  Crosshair,
  Download,
  Eye,
  History,
  Layers,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import IndicatorInputForm from '../components/threat-detection/IndicatorInputForm.jsx';
import ProviderResultCard from '../components/threat-detection/ProviderResultCard.jsx';
import OverallResultsPanel from '../components/threat-detection/OverallResultsPanel.jsx';
import ThreatToolsPanel from '../components/threat-detection/ThreatToolsPanel.jsx';
import WatchlistPanel from '../components/threat-detection/WatchlistPanel.jsx';
import InvestigationHistoryTable from '../components/threat-detection/InvestigationHistoryTable.jsx';
import { addToWatchlist, getWatchlist } from '../services/watchlistService.js';
import { fetchUserProfile } from '../services/dashboardService.js';
import {
  clearStagedHandoffIocs,
  createInvestigation,
  fetchInvestigationResults,
  fetchInvestigationSummary,
  fetchInvestigations,
  generateAndDownloadThreatPdf,
  previewThreatPdf,
  readStagedHandoffIocs,
  runOverallInvestigation,
  runProviderTool,
} from '../services/threatDetectionService.js';

const TABS = [
  { id: 'investigate', label: 'New Investigation', icon: Crosshair },
  { id: 'tools', label: 'Threat Tools', icon: ShieldCheck },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { id: 'history', label: 'Investigation History', icon: History },
];

export default function ThreatDetectionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabIds = [...TABS.map((t) => t.id), 'overall'];
  const urlTab = searchParams.get('tab');
  const urlInvId = searchParams.get('inv');

  const [profile, setProfile] = useState(null);
  const [watchlist, setWatchlist] = useState(() => getWatchlist());
  const [activeTab, setActiveTabState] = useState(
    validTabIds.includes(urlTab) ? urlTab : 'investigate'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [stagedHandoff, setStagedHandoff] = useState(() => readStagedHandoffIocs());

  const setActiveTab = useCallback(
    (tabId) => {
      setActiveTabState(tabId);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', tabId);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 280);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const [activeInvData, setActiveInvData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);

  const [historyItems, setHistoryItems] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    total_pages: 1,
  });
  const [historyFilters, setHistoryFilters] = useState({
    search: '',
    indicator_type: '',
    status: '',
    date_from: '',
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [runningTool, setRunningTool] = useState(null);
  const [runningOverall, setRunningOverall] = useState(false);
  const [downloadingPdfType, setDownloadingPdfType] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetchInvestigations({
        page: historyPage,
        limit: 15,
        search: historyFilters.search || debouncedSearch || undefined,
        indicator_type: historyFilters.indicator_type || undefined,
        status: historyFilters.status || undefined,
        date_from: historyFilters.date_from || undefined,
      });
      setHistoryItems(res.items);
      setHistoryPagination(res.pagination);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to load investigation history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, historyFilters, debouncedSearch]);

  const loadInvestigation = useCallback(async (investigationId) => {
    if (!investigationId) return;
    setErrorMessage('');
    try {
      const [sep, sum] = await Promise.all([
        fetchInvestigationResults(investigationId),
        fetchInvestigationSummary(investigationId),
      ]);
      setActiveInvData(sep);
      setSummaryData(sum);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('inv', investigationId);
          return next;
        },
        { replace: true }
      );
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to load investigation details.');
    }
  }, [setSearchParams]);

  useEffect(() => {
    fetchUserProfile().then(setProfile).catch(() => { });
  }, []);

  useEffect(() => {
    if (urlInvId && !activeInvData?.investigation_id) {
      loadInvestigation(urlInvId);
    }
  }, [urlInvId, activeInvData?.investigation_id, loadInvestigation]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleCreateInvestigation = async (payload) => {
    setSubmitting(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const created = await createInvestigation(payload);
      const invId = created.investigation_id || created.investigation?.id;
      if (payload.source_module === 'log_analysis') {
        clearStagedHandoffIocs();
        setStagedHandoff(null);
      }
      if (invId) {
        setRunningOverall(true);
        try {
          await runOverallInvestigation(invId);
        } finally {
          setRunningOverall(false);
        }
      }
      await Promise.all([loadInvestigation(invId), loadHistory()]);
      setStatusMessage(
        'Investigation completed across WHOIS / RDAP, VirusTotal, and AbuseIPDB.'
      );
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to create threat investigation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunTool = async (toolName) => {
    const invId = activeInvData?.investigation_id;
    if (!invId) return;
    setRunningTool(toolName);
    setErrorMessage('');
    try {
      const updated = await runProviderTool(invId, toolName);
      setActiveInvData(updated);
      const sum = await fetchInvestigationSummary(invId);
      setSummaryData(sum);
      await loadHistory();
      setStatusMessage(`${toolName.toUpperCase()} lookup evaluated and saved.`);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || `Failed to run ${toolName}.`);
    } finally {
      setRunningTool(null);
    }
  };

  const handleRunOverall = async () => {
    const invId = activeInvData?.investigation_id;
    if (!invId) return;
    setRunningOverall(true);
    setErrorMessage('');
    try {
      const sum = await runOverallInvestigation(invId);
      setSummaryData(sum);
      const sep = await fetchInvestigationResults(invId);
      setActiveInvData(sep);
      await loadHistory();
      setActiveTab('overall');
      setStatusMessage('Consolidated investigation summary updated from saved provider lookups.');
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to run overall investigation.');
    } finally {
      setRunningOverall(false);
    }
  };

  const handleDownloadPdf = async (reportType) => {
    const invId = activeInvData?.investigation_id;
    if (!invId) return;
    setDownloadingPdfType(reportType);
    setErrorMessage('');
    try {
      await generateAndDownloadThreatPdf(invId, reportType);
      setStatusMessage(`${reportType} generated and downloaded.`);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || `Failed to generate ${reportType}.`);
    } finally {
      setDownloadingPdfType('');
    }
  };

  const handlePreviewPdf = async (reportType) => {
    const invId = activeInvData?.investigation_id;
    if (!invId) return;
    setDownloadingPdfType(`preview:${reportType}`);
    setErrorMessage('');
    try {
      await previewThreatPdf(invId, reportType);
      setStatusMessage(`Opened ${reportType} preview in a new tab.`);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || `Failed to preview ${reportType}.`);
    } finally {
      setDownloadingPdfType('');
    }
  };

  const handleAddActiveToWatchlist = () => {
    const ind = activeInvData?.indicators?.[0];
    if (!ind && !activeInvData?.investigation) {
      setErrorMessage('Create or select an investigation first to add it to Watchlist.');
      return;
    }
    const next = addToWatchlist({
      indicator: ind?.indicator_value || activeInvData?.investigation?.title,
      type: ind?.indicator_type || 'ip',
      title: activeInvData?.investigation?.title || 'Threat Investigation',
      source: 'Threat Intelligence',
      investigationId: activeInvData?.investigation_id,
      snapshot: {
        whois: activeInvData?.whois || [],
        virustotal: activeInvData?.virustotal || [],
        abuseipdb: activeInvData?.abuseipdb || [],
        summary: summaryData || null,
      },
    });
    setWatchlist(next);
    setErrorMessage('');
    setStatusMessage(`Added '${ind?.indicator_value || activeInvData?.investigation?.title}' to Watchlist.`);
  };

  const handleOpenFromHistory = async (invId) => {
    await loadInvestigation(invId);
    setActiveTab('investigate');
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const renderProviderCards = () => (
    <section aria-label="Three Approved Threat Intelligence Tools" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {['whois', 'virustotal', 'abuseipdb'].map((toolKey) => (
        <ProviderResultCard
          key={toolKey}
          toolName={toolKey}
          lookupRows={activeInvData?.[toolKey] || []}
          indicators={activeInvData?.indicators || []}
          onWatchlistChange={setWatchlist}
          showPdfActions={false}
        />
      ))}
    </section>
  );

  return (
    <DashboardLayout
      activeModuleId="threat-intelligence"
      profile={profile}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onClearSearch={() => setSearchQuery('')}
    >
      <div className="space-y-5">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Home</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Threat Intelligence</span>
        </nav>

        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#071530] via-[#0B224B] to-[#083B7A] p-5 text-white shadow-md dark:border-[#087BFF]/35">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Threat <span className="text-[#43D9F5]">Intelligence</span>
              </h1>
              <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                Investigate and analyse threat indicators to identify potential security risks.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-blue-200/90">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#43D9F5]" />
                  <span>{todayFormatted}</span>
                </span>
                <span>|</span>
                <span>Indicator Investigation &amp; Intelligence (WHOIS · VirusTotal · AbuseIPDB)</span>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-4 py-2.5 text-xs backdrop-blur-md">
              <p className="font-semibold text-emerald-300">Approved Providers Integrated</p>
              <p className="text-[11px] text-blue-100/80">
                VirusTotal v3 · AbuseIPDB v2 · WHOIS / RDAP
              </p>
            </div>
          </div>
        </section>

        {/* Workspace Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-blue-200/70 pb-3 dark:border-[#087BFF]/20">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${active
                  ? 'cbs-btn-primary shadow-sm'
                  : 'border border-blue-200/80 bg-white text-slate-600 hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/25 dark:bg-[#071329] dark:text-slate-300 dark:hover:text-[#43D9F5]'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div className="rounded-xl border border-blue-200 bg-[#EAF2FF] px-4 py-2.5 text-xs font-semibold text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'investigate' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-9">
                <IndicatorInputForm
                  onSubmitInvestigation={handleCreateInvestigation}
                  submitting={submitting}
                  stagedHandoff={stagedHandoff}
                  onClearHandoff={() => {
                    clearStagedHandoffIocs();
                    setStagedHandoff(null);
                  }}
                />
              </div>

              <aside className="cbs-dash-panel flex flex-col justify-between rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs lg:col-span-3 dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#0b1736] dark:text-white">
                    <Zap className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                    <span>Quick Actions</span>
                  </h2>
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeInvData?.investigation_id) {
                          setErrorMessage('Create or select an investigation first to view overall results.');
                          return;
                        }
                        setActiveTab('overall');
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b1736] shadow-xs transition hover:border-[#087BFF] hover:bg-[#EAF2FF] hover:text-[#0866E9] active:scale-[0.99] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Layers className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />
                        <span>View Overall Result</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(downloadingPdfType)}
                      onClick={() => {
                        if (!activeInvData?.investigation_id) {
                          setErrorMessage('Create or select an investigation first to preview the PDF.');
                          return;
                        }
                        handlePreviewPdf('Combined Three-Tool PDF');
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b1736] shadow-xs transition hover:border-[#087BFF] hover:bg-[#EAF2FF] hover:text-[#0866E9] active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Eye className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />
                        <span>{downloadingPdfType.startsWith('preview:') ? 'Opening Preview...' : 'Preview PDF'}</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      onClick={handleAddActiveToWatchlist}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b1736] shadow-xs transition hover:border-[#087BFF] hover:bg-[#EAF2FF] hover:text-[#0866E9] active:scale-[0.99] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Bookmark className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />
                        <span>Add to Watchlist</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(downloadingPdfType)}
                      onClick={() => {
                        if (!activeInvData?.investigation_id) {
                          setErrorMessage('Create or select an investigation first to export the overall result.');
                          return;
                        }
                        handleDownloadPdf('Combined Three-Tool PDF');
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b1736] shadow-xs transition hover:border-[#087BFF] hover:bg-[#EAF2FF] hover:text-[#0866E9] active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#0D2545]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Download className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />
                        <span>{downloadingPdfType && !downloadingPdfType.startsWith('preview:') ? 'Exporting PDF...' : 'Export Overall Result'}</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                </div>

                {activeInvData?.investigation && (
                  <p className="mt-3 rounded-lg bg-[#EAF2FF]/70 px-2.5 py-1.5 text-[11px] font-medium text-[#0866E9] dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                    Active: {activeInvData.investigation.title}
                  </p>
                )}
              </aside>
            </div>

            {renderProviderCards()}
          </div>
        )}

        {activeTab === 'tools' && (
          <ThreatToolsPanel
            onWatchlistChange={setWatchlist}
            onInvestigationUpdated={(updated) => {
              if (updated?.investigation_id) {
                setActiveInvData(updated);
              }
              loadHistory();
            }}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistPanel items={watchlist} onChange={setWatchlist} />
        )}

        {activeTab === 'overall' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('investigate')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-200 dark:hover:text-[#43D9F5]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Investigation</span>
              </button>
              <button
                type="button"
                onClick={handleAddActiveToWatchlist}
                className="cbs-btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>Add to Watchlist</span>
              </button>
            </div>
            <OverallResultsPanel
              investigationData={activeInvData}
              summaryData={summaryData}
              runningOverall={runningOverall}
              downloadingPdfType={downloadingPdfType}
              onRunOverall={handleRunOverall}
              onDownloadPdf={handleDownloadPdf}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <InvestigationHistoryTable
            items={historyItems}
            pagination={historyPagination}
            filters={historyFilters}
            onFiltersChange={(next) => {
              setHistoryFilters(next);
              setHistoryPage(1);
            }}
            onPageChange={setHistoryPage}
            onOpenInvestigation={handleOpenFromHistory}
            loading={historyLoading}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
