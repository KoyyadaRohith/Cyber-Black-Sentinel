import React, { useState } from 'react';
import { Globe, Loader2, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import ProviderResultCard from './ProviderResultCard.jsx';
import {
  createInvestigation,
  generateAndDownloadThreatPdf,
  previewThreatPdf,
  runProviderTool,
  validateIndicatorClient,
} from '../../services/threatDetectionService.js';

const TOOL_CONFIG = [
  {
    id: 'whois',
    label: 'WHOIS / RDAP',
    description: 'Registration, registrar, nameserver, and ownership lookup.',
    icon: Globe,
    pdfType: 'WHOIS PDF',
    supportedTypes: [
      { id: 'domain', label: 'Domain', placeholder: 'e.g. example.com' },
      { id: 'ip', label: 'IP Address', placeholder: 'e.g. 8.8.8.8 or 2001:db8::1' },
    ],
  },
  {
    id: 'virustotal',
    label: 'VirusTotal',
    description: 'Multi-engine reputation and malware analysis across IOCs.',
    icon: ShieldCheck,
    pdfType: 'VirusTotal PDF',
    supportedTypes: [
      { id: 'ip', label: 'IP Address', placeholder: 'e.g. 185.220.101.32' },
      { id: 'domain', label: 'Domain', placeholder: 'e.g. example.com' },
      { id: 'url', label: 'URL', placeholder: 'e.g. https://example.com/login' },
      { id: 'hash', label: 'File Hash', placeholder: 'MD5 (32), SHA-1 (40), or SHA-256 (64)' },
    ],
  },
  {
    id: 'abuseipdb',
    label: 'AbuseIPDB',
    description: 'IPv4 / IPv6 abuse confidence score and report history.',
    icon: ShieldAlert,
    pdfType: 'AbuseIPDB PDF',
    supportedTypes: [
      { id: 'ip', label: 'IP Address', placeholder: 'e.g. 185.220.101.32 or 2001:db8::1' },
    ],
  },
];

export default function ThreatToolsPanel({ onInvestigationUpdated, onWatchlistChange }) {
  const [selectedToolId, setSelectedToolId] = useState('whois');
  const [indicatorTypes, setIndicatorTypes] = useState({
    whois: 'domain',
    virustotal: 'ip',
    abuseipdb: 'ip',
  });
  const [indicatorValues, setIndicatorValues] = useState({
    whois: '',
    virustotal: '',
    abuseipdb: '',
  });
  const [runningTool, setRunningTool] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);
  const [error, setError] = useState('');
  const [toolResults, setToolResults] = useState({}); // { [toolId]: invData }

  const activeTool = TOOL_CONFIG.find((t) => t.id === selectedToolId) || TOOL_CONFIG[0];
  const currentType = indicatorTypes[activeTool.id];
  const currentTypeCfg =
    activeTool.supportedTypes.find((st) => st.id === currentType) ||
    activeTool.supportedTypes[0];
  const currentValue = indicatorValues[activeTool.id] || '';
  const activeResult = toolResults[activeTool.id] || null;

  const handleRunIndividual = async (e) => {
    e.preventDefault();
    setError('');
    const check = validateIndicatorClient(currentValue, currentType);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setRunningTool(activeTool.id);
    try {
      const created = await createInvestigation({
        title: `${activeTool.label}: ${check.normalized}`,
        source_module: 'threat_intelligence',
        indicators: [{ type: check.type, value: check.normalized }],
      });
      const invId = created.investigation_id || created.investigation?.id;
      if (!invId) {
        throw new Error('Failed to initialize investigation for this tool.');
      }
      const updated = await runProviderTool(invId, activeTool.id);
      setToolResults((prev) => ({ ...prev, [activeTool.id]: updated }));
      onInvestigationUpdated?.(updated);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          `Failed to run ${activeTool.label}.`
      );
    } finally {
      setRunningTool(null);
    }
  };

  const handleRerunCard = async (toolName) => {
    const existing = toolResults[toolName];
    const invId = existing?.investigation_id;
    if (!invId) return;
    setError('');
    setRunningTool(toolName);
    try {
      const updated = await runProviderTool(invId, toolName);
      setToolResults((prev) => ({ ...prev, [toolName]: updated }));
      onInvestigationUpdated?.(updated);
    } catch (err) {
      setError(err?.response?.data?.message || `Failed to re-run ${toolName}.`);
    } finally {
      setRunningTool(null);
    }
  };

  const handlePreviewToolPdf = async (reportType) => {
    const invId = activeResult?.investigation_id;
    if (!invId) return;
    setPreviewingPdf(true);
    setError('');
    try {
      await previewThreatPdf(invId, reportType);
    } catch (err) {
      setError(err?.response?.data?.message || `Failed to preview ${reportType}.`);
    } finally {
      setPreviewingPdf(false);
    }
  };

  const handleDownloadToolPdf = async (reportType) => {
    const invId = activeResult?.investigation_id;
    if (!invId) return;
    setDownloadingPdf(true);
    setError('');
    try {
      await generateAndDownloadThreatPdf(invId, reportType);
    } catch (err) {
      setError(err?.response?.data?.message || `Failed to download ${reportType}.`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Tool Selector Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {TOOL_CONFIG.map((tool) => {
          const Icon = tool.icon;
          const isSelected = tool.id === activeTool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setSelectedToolId(tool.id);
                setError('');
              }}
              className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? 'border-[#087BFF] bg-[#EAF2FF]/75 shadow-[0_6px_18px_rgba(8,123,255,0.16)] dark:border-[#43D9F5] dark:bg-[#0B224B]'
                  : 'border-blue-200/80 bg-white hover:border-[#087BFF]/60 dark:border-[#087BFF]/25 dark:bg-[#071329]/95'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full bg-blue-100/80 px-2.5 py-0.5 text-[10px] font-bold text-[#0866E9] dark:bg-[#087BFF]/25 dark:text-[#43D9F5]">
                  {tool.supportedTypes.map((t) => t.label).join(' · ')}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#0b1736] dark:text-white">
                {tool.label}
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {tool.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Individual Tool Execution Form */}
      <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <h3 className="text-base font-bold text-[#0b1736] dark:text-white">
          Run {activeTool.label}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Run only <strong>{activeTool.label}</strong> using its supported indicator types ({activeTool.supportedTypes.map((t) => t.label).join(', ')}).
        </p>

        <form onSubmit={handleRunIndividual} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-3">
            <label
              htmlFor="threat-tool-indicator-type"
              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
            >
              Indicator Type
            </label>
            <select
              id="threat-tool-indicator-type"
              value={currentType}
              onChange={(e) => {
                setIndicatorTypes((prev) => ({
                  ...prev,
                  [activeTool.id]: e.target.value,
                }));
                setError('');
              }}
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-xs font-semibold text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            >
              {activeTool.supportedTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-6">
            <label
              htmlFor="threat-tool-indicator-value"
              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
            >
              Indicator Value
            </label>
            <input
              id="threat-tool-indicator-value"
              type="text"
              value={currentValue}
              onChange={(e) => {
                setIndicatorValues((prev) => ({
                  ...prev,
                  [activeTool.id]: e.target.value,
                }));
                setError('');
              }}
              placeholder={currentTypeCfg.placeholder}
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3.5 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={runningTool === activeTool.id || !currentValue.trim()}
              className="cbs-btn-primary inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-55"
            >
              {runningTool === activeTool.id ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Run {activeTool.label}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}
      </section>

      {/* Active Tool Result Card */}
      <ProviderResultCard
        toolName={activeTool.id}
        lookupRows={activeResult?.[activeTool.id] || []}
        indicators={activeResult?.indicators || []}
        previewingPdf={previewingPdf}
        downloadingPdf={downloadingPdf}
        onPreviewPdf={handlePreviewToolPdf}
        onDownloadPdf={handleDownloadToolPdf}
        onWatchlistChange={onWatchlistChange}
      />
    </div>
  );
}
