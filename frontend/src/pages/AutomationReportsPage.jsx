import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import PdfPreviewModal from '../components/reports/PdfPreviewModal.jsx';
import { fetchAnalysisJobs } from '../services/logAnalysisService.js';
import { fetchIncidents } from '../services/incidentService.js';
import {
  deleteReport,
  downloadReportFile,
  fetchReportBlobUrl,
  fetchReportHistory,
  fetchReports,
  generateCustomReport,
  previewCustomReport,
} from '../services/reportsService.js';

const SOURCE_OPTIONS = [
  { id: 'analysed_logs', label: 'Analysed Logs', desc: 'Parsed & classified authentication/system events' },
  { id: 'security_findings', label: 'Security Findings', desc: 'Rule matches, anomalies & evidence records' },
  { id: 'incident_management', label: 'Incident Management', desc: 'Investigations, linked logsets & analyst notes' },
];

const TEMPLATES = [
  { id: 'log_analysis_report', label: 'Log Analysis Report', sources: ['analysed_logs'] },
  { id: 'security_findings_report', label: 'Security Findings Report', sources: ['security_findings'] },
  { id: 'incident_investigation_report', label: 'Incident Investigation Report', sources: ['incident_management'] },
  { id: 'combined_soc_report', label: 'Combined SOC Security Report', sources: ['analysed_logs', 'security_findings', 'incident_management'] },
];

const SECTION_OPTIONS = [
  { id: 'Executive Summary', label: 'Executive Summary & Scope', req: true, sources: 'all' },
  { id: 'Applied Filters', label: 'Applied Filters & Statistics', req: false, sources: 'all' },
  { id: 'Detailed Analysed Log', label: 'Log Analysis Results', req: false, sources: ['analysed_logs'] },
  { id: 'Security Findings', label: 'Security Findings & Evidence', req: false, sources: ['security_findings'] },
  { id: 'Incident Investigation', label: 'Incident Investigation Details', req: false, sources: ['incident_management'] },
  { id: 'Conclusion', label: 'Conclusion', req: true, sources: 'all' },
];

const WIZARD_STEPS = [
  { id: 1, label: 'Report Information' },
  { id: 2, label: 'Source Selection' },
  { id: 3, label: 'Filters & Scope' },
  { id: 4, label: 'Report Sections' },
  { id: 5, label: 'Review & Generate' },
];

const SEVERITY_OPTIONS = ['critical', 'high', 'medium', 'low'];
const INCIDENT_STATUS_OPTIONS = [
  { id: 'open', label: 'Open' },
  { id: 'investigating', label: 'In Progress' },
  { id: 'resolved', label: 'Completed' },
];

function fmtTemplate(val) {
  const found = TEMPLATES.find((t) => t.id === val);
  if (found) return found.label;
  if (!val) return 'Custom Report';
  return String(val).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AutomationReportsPage() {
  const navigate = useNavigate();
  // Exactly three primary tabs: Documents | Report Generator | History
  const [activeTab, setActiveTab] = useState('documents');

  // === Documents Tab State ===
  const [reports, setReports] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState('');
  const [docSearch, setDocSearch] = useState('');
  const [docSourceFilter, setDocSourceFilter] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [docStatusFilter, setDocStatusFilter] = useState('');
  const [docDateFrom, setDocDateFrom] = useState('');
  const [docDateTo, setDocDateTo] = useState('');
  const [docSort, setDocSort] = useState('desc');

  // === Report Generator Wizard State ===
  const [step, setStep] = useState(1);
  const [logsets, setLogsets] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [logsetSearch, setLogsetSearch] = useState('');
  const [incidentSearch, setIncidentSearch] = useState('');
  const [reportName, setReportName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('combined_soc_report');
  const [selectedSources, setSelectedSources] = useState(['analysed_logs', 'security_findings', 'incident_management']);
  const [selectedLogsetIds, setSelectedLogsetIds] = useState([]);
  const [selectedIncidentIds, setSelectedIncidentIds] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [classification, setClassification] = useState('');
  const [selectedSeverities, setSelectedSeverities] = useState([]);
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [sourceIpFilter, setSourceIpFilter] = useState('');
  const [destIpFilter, setDestIpFilter] = useState('');
  const [usernameFilter, setUsernameFilter] = useState('');
  const [hostnameFilter, setHostnameFilter] = useState('');
  const [findingSource, setFindingSource] = useState('');
  const [tiStatusFilter, setTiStatusFilter] = useState('');
  const [selectedIncStatuses, setSelectedIncStatuses] = useState([]);
  const [selectedSections, setSelectedSections] = useState(SECTION_OPTIONS.map((s) => s.id));
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // === History Tab State ===
  const [historyRows, setHistoryRows] = useState([]);
  const [sessionDeletes, setSessionDeletes] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [histSearch, setHistSearch] = useState('');
  const [histTypeFilter, setHistTypeFilter] = useState('');
  const [histSourceFilter, setHistSourceFilter] = useState('');
  const [histStatusFilter, setHistStatusFilter] = useState('');
  const [histDateFrom, setHistDateFrom] = useState('');
  const [histDateTo, setHistDateTo] = useState('');

  // === Shared Modals ===
  const [previewReport, setPreviewReport] = useState(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSources = useCallback(async () => {
    const [jobsRes, incRes] = await Promise.all([
      fetchAnalysisJobs({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
      fetchIncidents({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
    ]);
    setLogsets(jobsRes.items || []);
    setIncidents(incRes.items || []);
  }, []);

  const loadReports = useCallback(async () => {
    setDocsLoading(true);
    setDocsError('');
    try {
      const params = { page: 1, limit: 100, sort_order: docSort };
      if (docSearch.trim()) params.search = docSearch.trim();
      if (docSourceFilter) params.source_module = docSourceFilter;
      if (docTypeFilter) params.category = docTypeFilter;
      if (docStatusFilter) params.status = docStatusFilter;
      if (docDateFrom) params.date_from = docDateFrom;
      if (docDateTo) params.date_to = docDateTo;
      const res = await fetchReports(params);
      setReports(res.items || []);
    } catch (err) {
      setDocsError(err?.response?.data?.message || 'Unable to load generated documents.');
    } finally {
      setDocsLoading(false);
    }
  }, [docSearch, docSourceFilter, docTypeFilter, docStatusFilter, docDateFrom, docDateTo, docSort]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const params = {};
      if (histSearch.trim()) params.search = histSearch.trim();
      if (histTypeFilter) params.activity_type = histTypeFilter;
      if (histSourceFilter) params.source_module = histSourceFilter;
      if (histStatusFilter) params.status = histStatusFilter;
      if (histDateFrom) params.date_from = histDateFrom;
      if (histDateTo) params.date_to = histDateTo;
      const rows = await fetchReportHistory(params);
      setHistoryRows(rows || []);
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [histSearch, histTypeFilter, histSourceFilter, histStatusFilter, histDateFrom, histDateTo]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  useEffect(() => {
    if (activeTab === 'documents') loadReports();
  }, [activeTab, loadReports]);

  useEffect(() => {
    if (activeTab === 'history') loadHistory();
  }, [activeTab, loadHistory]);

  const toggleItem = (list, setList, value) => {
    setPreviewData(null);
    setFormError('');
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const handleSelectTemplate = (tplId) => {
    setTemplate(tplId);
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (tpl) setSelectedSources(tpl.sources);
    setPreviewData(null);
  };

  const buildPayload = () => ({
    report_name: reportName.trim() || 'Security Documentation Report',
    description: description.trim(),
    template,
    selected_sections: selectedSections,
    sources: selectedSources,
    filters: {
      logset_ids: selectedLogsetIds,
      incident_ids: selectedIncidentIds,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      classification: selectedSources.includes('analysed_logs') && classification ? classification : undefined,
      severities: selectedSeverities,
      event_type: eventTypeFilter.trim() || undefined,
      source_ip: sourceIpFilter.trim() || undefined,
      destination_ip: destIpFilter.trim() || undefined,
      username: usernameFilter.trim() || undefined,
      hostname: hostnameFilter.trim() || undefined,
      finding_source: selectedSources.includes('security_findings') && findingSource ? findingSource : undefined,
      ti_status: selectedSources.includes('security_findings') && tiStatusFilter ? tiStatusFilter : undefined,
      incident_statuses: selectedSources.includes('incident_management') ? selectedIncStatuses : [],
    },
  });

  const handlePreviewSummary = async () => {
    setFormError('');
    setFormSuccess('');
    if (selectedSources.length === 0) {
      setFormError('Select at least one source module.');
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setFormError('Invalid date range: Date From cannot be after Date To.');
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await previewCustomReport(buildPayload());
      setPreviewData(data);
    } catch (err) {
      setFormError(err?.response?.data?.message || err?.message || 'Preview failed.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (generating) return;
    setFormError('');
    setFormSuccess('');
    if (!reportName.trim()) {
      setStep(1);
      setFormError('Please enter a report title.');
      return;
    }
    if (selectedSources.length === 0) {
      setStep(2);
      setFormError('Select at least one source module.');
      return;
    }
    if (previewData && previewData.matching_counts?.total === 0) {
      setFormError('No records match your selected report criteria. Adjust your source selection or filters.');
      return;
    }
    setGenerating(true);
    try {
      const rep = await generateCustomReport(buildPayload());
      setFormSuccess(`Generated "${rep.report_name}" (ID: ${String(rep.id).slice(0, 8)}).`);
      setPreviewData(null);
      setActiveTab('documents');
      loadReports();
    } catch (err) {
      setFormError(err?.response?.data?.message || err?.message || 'Failed to generate PDF report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenPdfPreview = async (rep) => {
    setPreviewReport(rep);
    setPreviewBlobUrl('');
    try {
      const url = await fetchReportBlobUrl(rep.id);
      setPreviewBlobUrl(url);
    } catch (err) {
      setDocsError(err?.response?.data?.message || 'PDF preview failed.');
      setPreviewReport(null);
    }
  };

  const handleClosePdfPreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl('');
    setPreviewReport(null);
  };

  const handleDownload = async (rep) => {
    try {
      const clean = String(rep.report_name || 'Security_Report').replace(/[^a-zA-Z0-9]+/g, '_');
      await downloadReportFile(rep.id, `Cyber_Black_Sentinel_${clean}_${String(rep.id || '').slice(0, 8)}`);
    } catch (err) {
      setDocsError(err?.response?.data?.message || 'Download failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReport(deleteTarget.id);
      setSessionDeletes((prev) => [
        {
          activity_id: `del-${String(deleteTarget.id).slice(0, 8)}`,
          report_id: deleteTarget.id,
          document_title: deleteTarget.report_name,
          activity_type: 'deleted',
          activity_label: 'Document Deleted',
          source_modules: deleteTarget.metadata?.readable_sources || [deleteTarget.source_module || 'custom'],
          selected_logsets: deleteTarget.metadata?.selected_logsets || [],
          filters: deleteTarget.metadata?.filters || {},
          initiated_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          status: 'Deleted',
          failure_reason: null,
        },
        ...prev,
      ]);
      setDeleteTarget(null);
      loadReports();
    } catch (err) {
      setDocsError(err?.response?.data?.message || 'Delete failed.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const docSummary = useMemo(() => {
    const counts = { total: reports.length, log: 0, finding: 0, inc: 0, combined: 0 };
    for (const r of reports) {
      const selected = Array.isArray(r.metadata?.selected_sources)
        ? r.metadata.selected_sources.filter(Boolean)
        : [];
      const readable = Array.isArray(r.metadata?.readable_sources)
        ? r.metadata.readable_sources.filter(Boolean).map((s) => String(s).toLowerCase())
        : [];

      if (selected.length > 1 || readable.length > 1) {
        counts.combined += 1;
      } else if (selected.length === 1) {
        const s = String(selected[0]).toLowerCase();
        if (s === 'analysed_logs' || s === 'log_analysis') counts.log += 1;
        else if (s === 'security_findings' || s === 'threat_detection') counts.finding += 1;
        else if (s === 'incident_management') counts.inc += 1;
        else counts.combined += 1;
      } else if (readable.length === 1) {
        const s = readable[0];
        if (s.includes('log')) counts.log += 1;
        else if (s.includes('finding') || s.includes('threat')) counts.finding += 1;
        else if (s.includes('incident')) counts.inc += 1;
        else counts.combined += 1;
      } else {
        const cat = String(r.report_category || r.source_module || '').toLowerCase();
        if (cat === 'log_analysis' || cat === 'analysed_logs') counts.log += 1;
        else if (cat === 'threat_detection' || cat === 'security_findings') counts.finding += 1;
        else if (cat === 'incident_management') counts.inc += 1;
        else counts.combined += 1;
      }
    }
    return counts;
  }, [reports]);

  const combinedHistory = useMemo(() => {
    const merged = [...sessionDeletes, ...historyRows];
    return merged.filter((row) => {
      if (histTypeFilter && row.activity_type !== histTypeFilter) return false;
      if (histStatusFilter && String(row.status).toLowerCase() !== histStatusFilter.toLowerCase()) return false;
      if (histSearch.trim()) {
        const q = histSearch.trim().toLowerCase();
        if (!String(row.document_title || '').toLowerCase().includes(q) && !String(row.report_id || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [sessionDeletes, historyRows, histTypeFilter, histStatusFilter, histSearch]);

  const filteredLogsets = useMemo(() => {
    const q = logsetSearch.trim().toLowerCase();
    return q ? logsets.filter((j) => String(j.original_filename || '').toLowerCase().includes(q)) : logsets;
  }, [logsets, logsetSearch]);

  const filteredIncidents = useMemo(() => {
    const q = incidentSearch.trim().toLowerCase();
    return q
      ? incidents.filter((i) => `${i.incident_number || ''} ${i.title || ''}`.toLowerCase().includes(q))
      : incidents;
  }, [incidents, incidentSearch]);

  return (
    <DashboardLayout activeModuleId="automation-reports">
      <div className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Home</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Documentation</span>
        </nav>

        {/* Hero Banner */}
        <section className="cbs-module-banner relative overflow-hidden rounded-2xl border border-blue-200/80 p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Documentation
              </h1>
              <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                Browse, preview, download and manage generated security documents across Cyber Black Sentinel.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-blue-200/90">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#43D9F5]" />
                  <span>
                    {new Date().toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </span>
                <span>|</span>
                <span>Security Reports, Evidence Compilation &amp; Document History</span>
              </div>
            </div>
          </div>
        </section>

        {/* Exactly Three Primary Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
          {[
            { id: 'documents', label: 'Documents', icon: FolderOpen },
            { id: 'generator', label: 'Report Generator', icon: FilePlus2 },
            { id: 'history', label: 'History', icon: Clock },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === id
                  ? 'cbs-btn-primary shadow-sm'
                  : 'border border-blue-200 bg-white text-slate-700 hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* SECTION 01: DOCUMENTS */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                ['Total Documents', docSummary.total],
                ['Log Analysis Reports', docSummary.log],
                ['Security Findings Reports', docSummary.finding],
                ['Incident Reports', docSummary.inc],
                ['Combined Reports', docSummary.combined],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]"
                >
                  <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-1 text-xl font-extrabold text-[#0b1736] dark:text-white">{val}</p>
                </div>
              ))}
            </div>

            <section className="rounded-2xl border border-blue-100 bg-white shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
              <div className="flex flex-wrap items-center gap-2 border-b border-blue-100 p-4 dark:border-[#087BFF]/20">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Search title or report ID..."
                    className="w-52 rounded-xl border border-blue-200 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                  />
                </div>
                <select value={docTypeFilter} onChange={(e) => setDocTypeFilter(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2.5 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                  <option value="">All Types</option>
                  <option value="log_analysis">Log Analysis</option>
                  <option value="threat_detection">Security Findings</option>
                  <option value="incident_management">Incident Report</option>
                  <option value="consolidated_summary">Combined Report</option>
                </select>
                <select value={docSourceFilter} onChange={(e) => setDocSourceFilter(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2.5 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                  <option value="">All Sources</option>
                  <option value="analysed_logs">Analysed Logs</option>
                  <option value="security_findings">Security Findings</option>
                  <option value="incident_management">Incident Management</option>
                  <option value="multi_source">Combined</option>
                </select>
                <input type="date" value={docDateFrom} onChange={(e) => setDocDateFrom(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
                <input type="date" value={docDateTo} onChange={(e) => setDocDateTo(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
                <select value={docSort} onChange={(e) => setDocSort(e.target.value)} className="ml-auto rounded-xl border border-blue-200 bg-[#F5F8FF] px-2.5 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                  <option value="desc">Newest first</option>
                  <option value="asc">Oldest first</option>
                  <option value="title_asc">Title A–Z</option>
                  <option value="title_desc">Title Z–A</option>
                </select>
              </div>

              {docsError && (
                <p className="m-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/35 dark:bg-red-950/30 dark:text-red-300">
                  {docsError}
                </p>
              )}

              <div className="overflow-x-auto">
                {docsLoading ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                    Loading documents...
                  </div>
                ) : reports.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No generated documents found. Open <strong>Report Generator</strong> to create your first PDF report.
                  </div>
                ) : (
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500 dark:border-white/10 dark:bg-[#0B1932]">
                        <th className="w-12 py-3 pl-5 pr-3">#</th>
                        <th className="py-3 pr-3">ID</th>
                        <th className="py-3 pr-3">Title</th>
                        <th className="py-3 pr-3">Module</th>
                        <th className="py-3 pr-3">Generated Date</th>
                        <th className="py-3 pr-5">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {reports.map((rep, idx) => (
                        <tr key={rep.id} className="hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5">
                          <td className="py-3 pl-5 pr-3 font-medium text-slate-500">{idx + 1}</td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-slate-500">{String(rep.id).slice(0, 8)}</td>
                          <td className="max-w-[260px] truncate py-3 pr-3 font-bold text-[#0b1736] dark:text-white" title={rep.report_name}>
                            {rep.report_name}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                            {(rep.metadata?.readable_sources || [rep.source_module]).join(', ')}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {String(rep.created_at || '').slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="py-3 pr-5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => navigate(`/reports/${rep.id}`)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#0866E9] hover:bg-blue-50 dark:border-[#087BFF]/30 dark:text-[#43D9F5]"><Eye className="h-3 w-3" />View</button>
                              <button type="button" onClick={() => handleOpenPdfPreview(rep)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><FileText className="h-3 w-3" />Preview</button>
                              <button type="button" onClick={() => handleDownload(rep)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><Download className="h-3 w-3" />Download</button>
                              <button type="button" onClick={() => setDeleteTarget(rep)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-500/35 dark:text-red-300"><Trash2 className="h-3 w-3" />Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>
        )}

        {/* SECTION 02: REPORT GENERATOR (5-STEP WORKFLOW) */}
        {activeTab === 'generator' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {WIZARD_STEPS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                    step === s.id
                      ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]'
                      : step > s.id
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-[#071329]'
                  }`}
                >
                  {step > s.id && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{s.id}. {s.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="space-y-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-xs lg:col-span-2 dark:border-[#087BFF]/25 dark:bg-[#071329]">
                {step === 1 && (
                  <div className="space-y-3 text-xs">
                    <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Step 1 — Report Information</h2>
                    <div>
                      <label className="font-semibold text-slate-600 dark:text-slate-300">Report Title *</label>
                      <input type="text" value={reportName} onChange={(e) => setReportName(e.target.value)} placeholder="e.g., Authentication Security Review" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-2 outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 dark:text-slate-300">Report Description (optional)</label>
                      <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Purpose and scope of this security document" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-2 outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 dark:text-slate-300">Report Template *</label>
                      <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {TEMPLATES.map((t) => (
                          <button key={t.id} type="button" onClick={() => handleSelectTemplate(t.id)} className={`rounded-xl border p-3 text-left text-xs font-semibold ${template === t.id ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]' : 'border-slate-200 dark:border-slate-700 dark:text-slate-300'}`}>
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4 text-xs">
                    <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Step 2 — Source Selection</h2>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {SOURCE_OPTIONS.map((opt) => {
                        const checked = selectedSources.includes(opt.id);
                        return (
                          <button key={opt.id} type="button" onClick={() => toggleItem(selectedSources, setSelectedSources, opt.id)} className={`rounded-xl border p-3.5 text-left transition ${checked ? 'border-[#087BFF] bg-[#EAF2FF] dark:bg-[#087BFF]/20' : 'border-slate-200 dark:border-slate-700'}`}>
                            <div className="flex items-center gap-2 font-bold text-[#0b1736] dark:text-white">
                              {checked ? <CheckSquare className="h-4 w-4 text-[#0866E9]" /> : <Square className="h-4 w-4 text-slate-400" />}
                              <span>{opt.label}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</p>
                          </button>
                        );
                      })}
                    </div>

                    {(selectedSources.includes('analysed_logs') || selectedSources.includes('security_findings')) && (
                      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-3.5 dark:border-[#087BFF]/20 dark:bg-[#0B1932]">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0b1736] dark:text-white">Analysed Logsets ({selectedLogsetIds.length || 'All'})</span>
                          <div className="flex gap-2">
                            <input type="search" value={logsetSearch} onChange={(e) => setLogsetSearch(e.target.value)} placeholder="Search..." className="w-36 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white" />
                            <button type="button" onClick={() => setSelectedLogsetIds(filteredLogsets.map((j) => j.id))} className="text-[11px] font-semibold text-[#0866E9]">Select All</button>
                          </div>
                        </div>
                        <div className="max-h-36 space-y-1 overflow-y-auto">
                          {filteredLogsets.map((j) => (
                            <label key={j.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[11px] hover:bg-blue-50 dark:hover:bg-white/5">
                              <input type="checkbox" checked={selectedLogsetIds.includes(j.id)} onChange={() => toggleItem(selectedLogsetIds, setSelectedLogsetIds, j.id)} />
                              <span className="truncate font-medium text-[#0b1736] dark:text-white">{j.original_filename}</span>
                              <span className="ml-auto text-[10px] text-slate-500">{j.total_events ?? 0} rec</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedSources.includes('incident_management') && (
                      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-3.5 dark:border-[#087BFF]/20 dark:bg-[#0B1932]">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0b1736] dark:text-white">Incidents ({selectedIncidentIds.length || 'All'})</span>
                          <div className="flex gap-2">
                            <input type="search" value={incidentSearch} onChange={(e) => setIncidentSearch(e.target.value)} placeholder="Search..." className="w-36 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white" />
                            <button type="button" onClick={() => setSelectedIncidentIds(filteredIncidents.map((i) => i.id))} className="text-[11px] font-semibold text-[#0866E9]">Select All</button>
                          </div>
                        </div>
                        <div className="max-h-36 space-y-1 overflow-y-auto">
                          {filteredIncidents.map((inc) => (
                            <label key={inc.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[11px] hover:bg-blue-50 dark:hover:bg-white/5">
                              <input type="checkbox" checked={selectedIncidentIds.includes(inc.id)} onChange={() => toggleItem(selectedIncidentIds, setSelectedIncidentIds, inc.id)} />
                              <span className="truncate font-medium text-[#0b1736] dark:text-white">{inc.incident_number} — {inc.title}</span>
                              <span className="ml-auto text-[10px] uppercase text-slate-500">{inc.severity}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-3 text-xs">
                    <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Step 3 — Filters &amp; Scope</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div><label className="font-semibold text-slate-600 dark:text-slate-300">Date From</label><input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                      <div><label className="font-semibold text-slate-600 dark:text-slate-300">Date To</label><input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                      {selectedSources.includes('analysed_logs') && (
                        <div>
                          <label className="font-semibold text-slate-600 dark:text-slate-300">Classification</label>
                          <select value={classification} onChange={(e) => setClassification(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                            <option value="">All (Suspicious &amp; Normal)</option>
                            <option value="Suspicious">Suspicious</option>
                            <option value="Normal">Normal</option>
                          </select>
                        </div>
                      )}
                      {selectedSources.includes('analysed_logs') && (
                        <>
                          <div><label className="font-semibold text-slate-600 dark:text-slate-300">Event Type</label><input type="text" value={eventTypeFilter} onChange={(e) => setEventTypeFilter(e.target.value)} placeholder="e.g. Failed Logon" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                          <div><label className="font-semibold text-slate-600 dark:text-slate-300">Source IP</label><input type="text" value={sourceIpFilter} onChange={(e) => setSourceIpFilter(e.target.value)} placeholder="IPv4 / IPv6" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                          <div><label className="font-semibold text-slate-600 dark:text-slate-300">Destination IP</label><input type="text" value={destIpFilter} onChange={(e) => setDestIpFilter(e.target.value)} placeholder="IPv4 / IPv6" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                          <div><label className="font-semibold text-slate-600 dark:text-slate-300">Username</label><input type="text" value={usernameFilter} onChange={(e) => setUsernameFilter(e.target.value)} placeholder="e.g. alice" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                          <div><label className="font-semibold text-slate-600 dark:text-slate-300">Hostname</label><input type="text" value={hostnameFilter} onChange={(e) => setHostnameFilter(e.target.value)} placeholder="e.g. dc01.corp.local" className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" /></div>
                        </>
                      )}
                      {selectedSources.includes('security_findings') && (
                        <>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-300">Finding Type</label>
                            <select value={findingSource} onChange={(e) => setFindingSource(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                              <option value="">All Types</option>
                              <option value="rule_based">Rule-Based</option>
                              <option value="ml_anomaly">ML Anomaly</option>
                            </select>
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-300">Threat Intel Status</label>
                            <select value={tiStatusFilter} onChange={(e) => setTiStatusFilter(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                              <option value="">All TI Statuses</option>
                              <option value="high">High</option>
                              <option value="medium">Medium</option>
                              <option value="low">Low</option>
                              <option value="unknown">Unknown</option>
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">Severity:</span>
                      {SEVERITY_OPTIONS.map((sev) => (
                        <button key={sev} type="button" onClick={() => toggleItem(selectedSeverities, setSelectedSeverities, sev)} className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize ${selectedSeverities.includes(sev) ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]' : 'border-slate-200 dark:border-slate-700'}`}>{sev}</button>
                      ))}
                    </div>
                    {selectedSources.includes('incident_management') && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Incident Status:</span>
                        {INCIDENT_STATUS_OPTIONS.map((st) => (
                          <button key={st.id} type="button" onClick={() => toggleItem(selectedIncStatuses, setSelectedIncStatuses, st.id)} className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${selectedIncStatuses.includes(st.id) ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]' : 'border-slate-200 dark:border-slate-700'}`}>{st.label}</button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-3 text-xs">
                    <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Step 4 — Report Sections</h2>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SECTION_OPTIONS.filter((sec) => sec.sources === 'all' || sec.sources.some((s) => selectedSources.includes(s))).map((sec) => {
                        const checked = sec.req || selectedSections.includes(sec.id);
                        return (
                          <button key={sec.id} type="button" disabled={sec.req} onClick={() => toggleItem(selectedSections, setSelectedSections, sec.id)} className={`flex items-center gap-2 rounded-xl border p-3 text-left font-semibold ${checked ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]' : 'border-slate-200 dark:border-slate-700'} ${sec.req ? 'opacity-80' : ''}`}>
                            {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                            <span>{sec.label}</span>
                            {sec.req && <span className="ml-auto text-[10px] uppercase">Required</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-3 text-xs">
                    <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Step 5 — Review &amp; Generate</h2>
                    <p className="text-slate-600 dark:text-slate-300">
                      Confirm your report configuration below and click <strong>Preview Summary</strong> to verify exact record counts before generating the immutable PDF snapshot.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">Edit Selection</button>
                      <button type="button" disabled={previewLoading} onClick={handlePreviewSummary} className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-4 py-2 font-semibold text-[#0866E9] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]">
                        {previewLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Preview Summary</span>
                      </button>
                      <button type="button" disabled={generating || (previewData && previewData.matching_counts?.total === 0)} onClick={handleGenerate} className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold disabled:opacity-50">
                        {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Generate PDF Report</span>
                      </button>
                    </div>
                  </div>
                )}

                {formError && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/35 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
                {formSuccess && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-300">{formSuccess}</p>}

                <div className="flex justify-between border-t border-slate-100 pt-3 dark:border-white/10">
                  <button type="button" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))} className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300">Previous</button>
                  <button type="button" disabled={step === 5} onClick={() => setStep((s) => Math.min(5, s + 1))} className="cbs-btn-primary rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-40">Next Step</button>
                </div>
              </div>

              {/* Right Live Selection & Preview Summary */}
              <aside className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
                <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">Live Summary &amp; Preview</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                    <p className="text-[10px] uppercase text-slate-500">Title / Template</p>
                    <p className="font-bold text-[#0b1736] dark:text-white">{reportName.trim() || 'Untitled Report'}</p>
                    <p className="text-[11px] text-slate-500">{fmtTemplate(template)}</p>
                  </div>
                  <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                    <p className="text-[10px] uppercase text-slate-500">Selected Sources</p>
                    <p className="font-semibold text-[#0b1736] dark:text-white">{selectedSources.map((s) => SOURCE_OPTIONS.find((o) => o.id === s)?.label).join(', ') || 'None'}</p>
                  </div>
                  {previewData && (
                    <div className="space-y-2 rounded-xl border border-blue-200/80 bg-[#EAF2FF]/60 p-3 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
                      <p className="font-bold text-[#0b1736] dark:text-white">Matching Total: {previewData.matching_counts.total}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Logs: {previewData.matching_counts.analysed_logs} (S: {previewData.matching_counts.suspicious_events} / N: {previewData.matching_counts.normal_events}) · Findings: {previewData.matching_counts.security_findings} · Incidents: {previewData.matching_counts.incident_management}
                      </p>
                      {previewData.matching_counts.total === 0 && (
                        <p className="font-semibold text-amber-700 dark:text-amber-300">No records match your selected report criteria. Adjust your source selection or filters.</p>
                      )}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* SECTION 03: HISTORY */}
        {activeTab === 'history' && (
          <section className="rounded-2xl border border-blue-100 bg-white shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
            <div className="flex flex-wrap items-center gap-2 border-b border-blue-100 p-4 dark:border-[#087BFF]/20">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input type="search" value={histSearch} onChange={(e) => setHistSearch(e.target.value)} placeholder="Search title or report ID..." className="w-52 rounded-xl border border-blue-200 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
              </div>
              <select value={histTypeFilter} onChange={(e) => setHistTypeFilter(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2.5 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                <option value="">All Activities</option>
                <option value="generation_completed">Generation Completed</option>
                <option value="generation_failed">Generation Failed</option>
                <option value="deleted">Document Deleted</option>
              </select>
              <select value={histSourceFilter} onChange={(e) => setHistSourceFilter(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2.5 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white">
                <option value="">All Sources</option>
                <option value="analysed_logs">Analysed Logs</option>
                <option value="security_findings">Security Findings</option>
                <option value="incident_management">Incident Management</option>
              </select>
              <input type="date" value={histDateFrom} onChange={(e) => setHistDateFrom(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
              <input type="date" value={histDateTo} onChange={(e) => setHistDateTo(e.target.value)} className="rounded-xl border border-blue-200 bg-[#F5F8FF] px-2 py-1.5 text-xs outline-none dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white" />
            </div>
            <div className="overflow-x-auto">
              {historyLoading ? (
                <div className="p-10 text-center text-xs text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading history...</div>
              ) : combinedHistory.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">No lifecycle activities match the current filters.</div>
              ) : (
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500 dark:border-white/10 dark:bg-[#0B1932]">
                      <th className="py-3 pl-5 pr-3">Activity ID</th>
                      <th className="py-3 pr-3">Document Title</th>
                      <th className="py-3 pr-3">Report ID</th>
                      <th className="py-3 pr-3">Activity Type</th>
                      <th className="py-3 pr-3">Source Modules</th>
                      <th className="py-3 pr-3">Initiated At</th>
                      <th className="py-3 pr-5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {combinedHistory.map((h) => (
                      <tr key={`${h.activity_id}-${h.initiated_at}`} className="hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5">
                        <td className="py-3 pl-5 pr-3 font-mono text-[11px] text-slate-500">{h.activity_id}</td>
                        <td className="py-3 pr-3 font-semibold text-[#0b1736] dark:text-white">{h.document_title}</td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-slate-500">{String(h.report_id).slice(0, 8)}</td>
                        <td className="py-3 pr-3 text-slate-700 dark:text-slate-300">{h.activity_label}</td>
                        <td className="py-3 pr-3 text-slate-700 dark:text-slate-300">{(h.source_modules || []).join(', ')}</td>
                        <td className="py-3 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">{String(h.initiated_at || '').slice(0, 19).replace('T', ' ')}</td>
                        <td className="py-3 pr-5"><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${h.status === 'Failed' || h.status === 'Deleted' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'}`}>{h.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}
      </div>

      <PdfPreviewModal open={Boolean(previewReport)} report={previewReport} blobUrl={previewBlobUrl} onClose={handleClosePdfPreview} onDownload={handleDownload} />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-5 shadow-2xl dark:border-red-500/35 dark:bg-[#061329]">
            <h3 className="text-sm font-bold text-[#0b1736] dark:text-white">Delete Generated Document</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Are you sure you want to delete this generated document? <strong>{deleteTarget.report_name}</strong> will be removed, while original analysed logsets, findings, incidents, and analyst notes remain completely untouched.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300">Cancel</button>
              <button type="button" disabled={deleting} onClick={handleConfirmDelete} className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
