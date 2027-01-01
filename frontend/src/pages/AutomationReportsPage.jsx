import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronRight,
  FilePlus2,
  FileText,
  Layers,
  UploadCloud,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import ReportsOverviewCards from '../components/reports/ReportsOverviewCards.jsx';
import ReportRepositoryTable from '../components/reports/ReportRepositoryTable.jsx';
import GenerateReportModal from '../components/reports/GenerateReportModal.jsx';
import PdfUploadWorkspace from '../components/reports/PdfUploadWorkspace.jsx';
import ConsolidatedSummaryBuilder from '../components/reports/ConsolidatedSummaryBuilder.jsx';
import PdfPreviewModal from '../components/reports/PdfPreviewModal.jsx';
import { fetchUserProfile } from '../services/dashboardService.js';
import {
  deleteReport,
  downloadReportFile,
  fetchReportBlobUrl,
  fetchReportSources,
  fetchReports,
  fetchReportsOverview,
  formatCategoryLabel,
  formatFileSize,
  generateReport,
} from '../services/reportsService.js';

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  generation_type: '',
  status: '',
  sort_order: 'desc',
};

const TABS = [
  { id: 'repository', label: 'Report Repository', icon: FileText },
  { id: 'upload', label: 'Upload PDFs', icon: UploadCloud },
  { id: 'consolidate', label: 'Consolidated Reports', icon: Layers },
];

export default function AutomationReportsPage() {
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('repository');
  const [searchQuery, setSearchQuery] = useState('');

  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [listLoading, setListLoading] = useState(true);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [previewState, setPreviewState] = useState({ open: false, report: null, blobUrl: '' });
  const [detailsState, setDetailsState] = useState({ open: false, report: null, sources: [] });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadAll = useCallback(async () => {
    setOverviewLoading(true);
    setListLoading(true);
    setErrorMessage('');
    try {
      const [ov, list] = await Promise.all([
        fetchReportsOverview(),
        fetchReports({
          page,
          limit: 15,
          search: filters.search || searchQuery || undefined,
          category: filters.category || undefined,
          generation_type: filters.generation_type || undefined,
          status: filters.status || undefined,
          sort_order: filters.sort_order,
        }),
      ]);
      setOverview(ov);
      setReports(list.items);
      setPagination(list.pagination);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to load security reports.');
    } finally {
      setOverviewLoading(false);
      setListLoading(false);
    }
  }, [page, filters, searchQuery]);

  useEffect(() => {
    fetchUserProfile().then(setProfile).catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGenerate = async (payload) => {
    setGenerating(true);
    setErrorMessage('');
    try {
      const created = await generateReport(payload);
      setGenerateOpen(false);
      await loadAll();
      setStatusMessage(`Report "${created.report_name}" generated and registered.`);
    } finally {
      setGenerating(false);
    }
  };

  const handlePreview = async (rep) => {
    setErrorMessage('');
    setPreviewState({ open: true, report: rep, blobUrl: '' });
    try {
      const url = await fetchReportBlobUrl(rep.id);
      setPreviewState({ open: true, report: rep, blobUrl: url });
    } catch (err) {
      setPreviewState({ open: false, report: null, blobUrl: '' });
      setErrorMessage(err?.response?.data?.message || 'Unable to preview PDF from private storage.');
    }
  };

  const handleClosePreview = () => {
    if (previewState.blobUrl) {
      URL.revokeObjectURL(previewState.blobUrl);
    }
    setPreviewState({ open: false, report: null, blobUrl: '' });
  };

  const handleDownload = async (rep) => {
    setErrorMessage('');
    try {
      await downloadReportFile(rep.id, rep.report_name);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to download report.');
    }
  };

  const handleInspectSources = async (rep) => {
    setErrorMessage('');
    try {
      const sources = await fetchReportSources(rep.id);
      setDetailsState({ open: true, report: rep, sources });
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to load report sources.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setErrorMessage('');
    try {
      const outcome = await deleteReport(deleteTarget.id);
      setDeleteTarget(null);
      await loadAll();
      if (outcome.storage_deleted === false) {
        setStatusMessage('Report metadata removed, but storage cleanup reported an error.');
      } else {
        setStatusMessage('Report deleted without removing original source records.');
      }
    } catch (err) {
      setDeleteTarget(null);
      setErrorMessage(err?.response?.data?.message || 'Unable to delete report.');
    }
  };

  return (
    <DashboardLayout
      activeModuleId="automation-reports"
      profile={profile}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onClearSearch={() => setSearchQuery('')}
    >
      <div className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Home</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Automation &amp; Reports</span>
        </nav>

        <section className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#071530] via-[#0B224B] to-[#083B7A] p-5 text-white shadow-md dark:border-[#087BFF]/35">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
                <BarChart3 className="h-6 w-6 text-[#43D9F5]" />
                <span>Automation &amp; Reports</span>
              </h1>
              <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                Generate, manage and organize security reports from one centralized workspace.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>Generate New Report</span>
            </button>
          </div>
        </section>

        <ReportsOverviewCards overview={overview} loading={overviewLoading} />

        <div className="flex flex-wrap items-center gap-2 border-b border-blue-200/70 pb-3 dark:border-[#087BFF]/20">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'cbs-btn-primary shadow-sm'
                    : 'border border-blue-200/80 bg-white text-slate-600 hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/25 dark:bg-[#071329] dark:text-slate-300 dark:hover:text-[#43D9F5]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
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

        {activeTab === 'repository' && (
          <ReportRepositoryTable
            items={reports}
            pagination={pagination}
            filters={filters}
            onFiltersChange={(next) => {
              setFilters(next);
              setPage(1);
            }}
            onClearFilters={() => {
              setFilters(DEFAULT_FILTERS);
              setPage(1);
            }}
            onPageChange={setPage}
            onPreview={handlePreview}
            onDownload={handleDownload}
            onInspectSources={handleInspectSources}
            onRequestDelete={setDeleteTarget}
            loading={listLoading}
          />
        )}

        {activeTab === 'upload' && (
          <PdfUploadWorkspace
            onUploadComplete={async () => {
              await loadAll();
            }}
          />
        )}

        {activeTab === 'consolidate' && (
          <ConsolidatedSummaryBuilder
            registeredReports={reports}
            onConsolidated={async (res) => {
              await loadAll();
              setStatusMessage(`Consolidated report "${res.report?.report_name}" generated and registered.`);
            }}
          />
        )}

        <GenerateReportModal
          open={generateOpen}
          generating={generating}
          onClose={() => setGenerateOpen(false)}
          onGenerate={handleGenerate}
        />

        <PdfPreviewModal
          open={previewState.open}
          report={previewState.report}
          blobUrl={previewState.blobUrl}
          onClose={handleClosePreview}
          onDownload={handleDownload}
        />

        {/* Report Details & Sources Modal */}
        {detailsState.open && detailsState.report && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white p-5 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
              <div className="flex items-start justify-between gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
                <div>
                  <h3 className="text-base font-bold text-[#0b1736] dark:text-white">
                    {detailsState.report.report_name}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {formatCategoryLabel(detailsState.report.report_category)} · {formatFileSize(detailsState.report.file_size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsState({ open: false, report: null, sources: [] })}
                  className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                  <p className="font-semibold text-[#0b1736] dark:text-white">Metadata &amp; Content Hash</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    SHA-256: {detailsState.report.metadata?.content_hash || '—'}
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-[#0b1736] dark:text-white">
                    Tracked Source Documents ({detailsState.sources.length})
                  </p>
                  {detailsState.sources.length === 0 ? (
                    <p className="mt-1 text-slate-500 dark:text-slate-400">
                      No external source_report_sources rows linked to this report.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {detailsState.sources.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center justify-between rounded-lg border border-blue-100 px-3 py-2 dark:border-[#087BFF]/20"
                        >
                          <span className="font-medium text-[#0b1736] dark:text-white">
                            {s.source_order}. {s.source_document_name}
                          </span>
                          <span className="font-mono text-[10px] text-[#0866E9] dark:text-[#43D9F5]">
                            {s.source_module}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-5 shadow-2xl dark:border-red-500/35 dark:bg-[#061329]">
              <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
                Delete Report &ldquo;{deleteTarget.report_name}&rdquo;?
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                This will remove the report from <span className="font-mono">security_reports</span> and private storage. Original source reports referenced by consolidated summaries are protected and will not be deleted.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
