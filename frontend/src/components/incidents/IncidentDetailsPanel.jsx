import React, { useState } from 'react';
import {
  Calendar,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  INCIDENT_SEVERITIES,
  SOURCE_MODULES,
  STATUS_TRANSITIONS,
  formatSourceModuleLabel,
} from '../../services/incidentService.js';

export default function IncidentDetailsPanel({
  incident,
  updating,
  downloadingPdf,
  onUpdateIncident,
  onDeleteIncident,
  onAddEvidence,
  onRemoveEvidence,
  onDownloadPdf,
}) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAddEvidence, setShowAddEvidence] = useState(false);
  const [evForm, setEvForm] = useState({
    source_module: 'manual',
    evidence_type: 'manual_note',
    source_record_id: '',
    title: '',
    description: '',
    evidence_json: '',
  });
  const [evError, setEvError] = useState('');
  const [activeEvidence, setActiveEvidence] = useState(null);

  if (!incident) {
    return (
      <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-6 text-center dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select an incident from the table above to inspect details, manage status &amp; severity, or associate evidence.
        </p>
      </section>
    );
  }

  const currentStatus = (incident.status || 'open').toLowerCase();
  const allowedNextStatuses = STATUS_TRANSITIONS[currentStatus] || [];
  const evidenceList = incident.evidence || [];

  const handleStartEdit = () => {
    setEditTitle(incident.title || '');
    setEditDesc(incident.description || '');
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !editDesc.trim()) return;
    await onUpdateIncident(incident.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
    });
    setEditing(false);
  };

  const handleAddEvidenceSubmit = async (e) => {
    e.preventDefault();
    setEvError('');
    if (!evForm.title.trim()) {
      setEvError('Evidence title is required.');
      return;
    }
    let parsedData = {};
    if (evForm.evidence_json.trim()) {
      try {
        parsedData = JSON.parse(evForm.evidence_json);
      } catch {
        setEvError('Evidence metadata must be valid JSON.');
        return;
      }
    }
    try {
      await onAddEvidence(incident.id, {
        source_module: evForm.source_module,
        evidence_type: evForm.evidence_type.trim() || 'manual_note',
        source_record_id: evForm.source_record_id.trim() || null,
        title: evForm.title.trim(),
        description: evForm.description.trim(),
        evidence_data: parsedData,
      });
      setEvForm({
        source_module: 'manual',
        evidence_type: 'manual_note',
        source_record_id: '',
        title: '',
        description: '',
        evidence_json: '',
      });
      setShowAddEvidence(false);
    } catch (err) {
      setEvError(err?.response?.data?.message || 'Failed to associate evidence.');
    }
  };

  return (
    <section className="cbs-dash-panel space-y-5 rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      {/* Section 1: Incident Overview */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-blue-100 pb-4 dark:border-[#087BFF]/20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#EAF2FF] px-2.5 py-1 font-mono text-xs font-bold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
              {incident.incident_number || incident.id?.slice(0, 8)}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Source: {formatSourceModuleLabel(incident.source_module)}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold text-[#0b1736] dark:text-white">
            {incident.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleStartEdit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Incident</span>
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => onDownloadPdf(incident.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0866E9] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>Incident Summary PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Incident</span>
          </button>
        </div>
      </div>

      {/* Section 2: Incident Description */}
      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3 rounded-xl border border-blue-200 bg-[#F5F8FF] p-4 text-xs dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
          <div>
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Incident Title
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-[#0b1736] outline-none dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-xl border border-blue-200 bg-white p-3 text-[#0b1736] outline-none dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300"
            >
              Cancel
            </button>
            <button type="submit" disabled={updating} className="cbs-btn-primary rounded-xl px-4 py-1.5 font-semibold">
              Save Changes
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Incident Description
          </h3>
          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#0b1736] dark:text-slate-200">
            {incident.description}
          </p>
        </div>
      )}

      {/* Section 3: Status & Severity */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Severity Classification
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {INCIDENT_SEVERITIES.map((s) => {
              const active = incident.severity === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={updating || active}
                  onClick={() => onUpdateIncident(incident.id, { severity: s.id })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    active
                      ? 'border-[#087BFF] bg-[#0866E9] text-white'
                      : 'border-blue-200 bg-white text-slate-600 hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Status Workflow (Current: <span className="text-[#0866E9] dark:text-[#43D9F5]">{currentStatus}</span>)
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {allowedNextStatuses.map((nextSt) => (
              <button
                key={nextSt}
                type="button"
                disabled={updating}
                onClick={() => onUpdateIncident(incident.id, { status: nextSt })}
                className="cbs-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold capitalize disabled:opacity-50"
              >
                {currentStatus === 'resolved' && nextSt === 'investigating'
                  ? 'Reopen → Investigating'
                  : `Move to ${nextSt}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section 4: Associated Evidence */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#0b1736] dark:text-white">
              <ShieldAlert className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Associated Evidence ({evidenceList.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Removing an evidence link or deleting an incident never deletes original Log Analysis, Threat Detection, or Decode records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddEvidence((prev) => !prev)}
            className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Add Evidence</span>
          </button>
        </div>

        {showAddEvidence && (
          <form onSubmit={handleAddEvidenceSubmit} className="space-y-3 rounded-xl border border-blue-200 bg-[#F5F8FF] p-4 text-xs dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Source Module
                </label>
                <select
                  value={evForm.source_module}
                  onChange={(e) => setEvForm((p) => ({ ...p, source_module: e.target.value }))}
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
                >
                  {SOURCE_MODULES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Evidence Type
                </label>
                <input
                  type="text"
                  value={evForm.evidence_type}
                  onChange={(e) => setEvForm((p) => ({ ...p, evidence_type: e.target.value }))}
                  placeholder="e.g. finding, analysis_job, indicator, manual_note"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Source Record ID (Optional)
                </label>
                <input
                  type="text"
                  value={evForm.source_record_id}
                  onChange={(e) => setEvForm((p) => ({ ...p, source_record_id: e.target.value }))}
                  placeholder="e.g. job-id, finding-id, inv-id"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 font-mono text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                Evidence Title *
              </label>
              <input
                type="text"
                value={evForm.title}
                onChange={(e) => setEvForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Encoded PowerShell Finding from WS01"
                className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                Description / Analyst Notes
              </label>
              <textarea
                rows={2}
                value={evForm.description}
                onChange={(e) => setEvForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Do not store raw encryption keys, passphrases, or sensitive JWTs..."
                className="w-full rounded-xl border border-blue-200 bg-white p-2.5 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
              />
            </div>
            {evError && <p className="font-medium text-red-600 dark:text-red-400">{evError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddEvidence(false)}
                className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="cbs-btn-primary rounded-xl px-4 py-1.5 font-semibold">
                Associate Evidence
              </button>
            </div>
          </form>
        )}

        {evidenceList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-5 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No evidence associated with this incident yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-blue-100 dark:border-[#087BFF]/20">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-[#F5F8FF] text-[11px] font-semibold text-slate-500 dark:bg-[#0B1932] dark:text-slate-400">
                <tr>
                  <th className="p-2.5">Evidence Title</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Source Module</th>
                  <th className="p-2.5">Source Reference</th>
                  <th className="p-2.5">Added Date</th>
                  <th className="p-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {evidenceList.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#F5F8FF]/70 dark:hover:bg-white/5">
                    <td className="p-2.5 font-semibold text-[#0b1736] dark:text-white">{ev.title}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">{ev.evidence_type}</td>
                    <td className="p-2.5">{formatSourceModuleLabel(ev.source_module)}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {ev.source_record_id || '—'}
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {ev.created_at ? new Date(ev.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setActiveEvidence(ev)}
                          className="inline-flex items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveEvidence(incident.id, ev.id)}
                          className="font-semibold text-red-600 hover:underline dark:text-red-400"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 5: Recorded Dates & Verifiable Progress */}
      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 text-xs dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
        <h3 className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Calendar className="h-3.5 w-3.5" />
          <span>Recorded Dates &amp; Verifiable Progress</span>
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Created At</span>
            <p className="font-mono font-semibold text-[#0b1736] dark:text-white">
              {incident.created_at ? new Date(incident.created_at).toLocaleString() : '—'}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Last Updated</span>
            <p className="font-mono font-semibold text-[#0b1736] dark:text-white">
              {incident.updated_at ? new Date(incident.updated_at).toLocaleString() : '—'}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Evidence Records Linked</span>
            <p className="font-mono font-semibold text-[#0b1736] dark:text-white">
              {evidenceList.length}
            </p>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-5 shadow-2xl dark:border-red-500/35 dark:bg-[#061329]">
            <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
              Delete Incident {incident.incident_number}?
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              This will delete the incident and its associated evidence links in <span className="font-mono">incident_evidence</span>. Original logs, findings, investigations, and reports in other modules will remain untouched.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteIncident(incident.id);
                  setConfirmDelete(false);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Detail Modal */}
      {activeEvidence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white p-5 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
                  {activeEvidence.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatSourceModuleLabel(activeEvidence.source_module)} · {activeEvidence.evidence_type}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEvidence(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {activeEvidence.description && (
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                {activeEvidence.description}
              </p>
            )}
            <pre className="mt-3 max-h-56 overflow-auto rounded-xl bg-[#F5F8FF] p-3 font-mono text-[11px] text-[#0b1736] dark:bg-[#0B1932] dark:text-blue-100">
              {JSON.stringify(activeEvidence.evidence_data || {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
