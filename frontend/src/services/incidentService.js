import apiClient from './apiClient.js';

export const INCIDENT_SEVERITIES = [
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export const INCIDENT_STATUSES = [
  { id: 'open', label: 'Open' },
  { id: 'investigating', label: 'In Progress' },
  { id: 'resolved', label: 'Completed' },
];

export const SOURCE_MODULES = [
  { id: 'log_analysis', label: 'Log Analysis' },
  { id: 'threat_detection', label: 'Threat Detection' },
  { id: 'decode', label: 'Decode' },
  { id: 'manual', label: 'Manual Entry' },
];

export const STATUS_TRANSITIONS = {
  open: ['investigating', 'resolved'],
  investigating: ['open', 'resolved'],
  resolved: ['investigating'],
};

const INCIDENT_HANDOFF_KEY = 'cbs_incident_handoff_draft';

export function formatSourceModuleLabel(val) {
  const found = SOURCE_MODULES.find((m) => m.id === val);
  return found ? found.label : val || 'Manual Entry';
}

export function formatIncidentStatusLabel(status) {
  const key = String(status || 'open').toLowerCase();
  const found = INCIDENT_STATUSES.find((s) => s.id === key);
  return found ? found.label : status || 'Open';
}

export function validateIncidentForm({
  title,
  description,
  severity,
  status = 'open',
  source_module,
  analysis_job_id,
  requireLogset = false,
}) {
  const errors = {};
  if (!title || !title.trim()) {
    errors.title = 'Incident title is required.';
  } else if (title.trim().length > 200) {
    errors.title = 'Incident title must be 200 characters or fewer.';
  }
  if (!description || !description.trim()) {
    errors.description = 'Incident description is required.';
  }
  if (requireLogset && (!analysis_job_id || !String(analysis_job_id).trim())) {
    errors.analysis_job_id = 'Please select an analysed logset.';
  }
  if (!INCIDENT_STATUSES.some((s) => s.id === status)) {
    errors.status = 'Select a valid status (Open, In Progress, Completed).';
  }
  if (!INCIDENT_SEVERITIES.some((s) => s.id === severity)) {
    errors.severity = 'Select a valid severity (critical, high, medium, low).';
  }
  if (source_module !== undefined && !SOURCE_MODULES.some((m) => m.id === source_module)) {
    errors.source_module = 'Select a valid source module.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function stageIncidentDraft(payload) {
  try {
    window.sessionStorage.setItem(INCIDENT_HANDOFF_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function readIncidentDraft() {
  try {
    const raw = window.sessionStorage.getItem(INCIDENT_HANDOFF_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearIncidentDraft() {
  try {
    window.sessionStorage.removeItem(INCIDENT_HANDOFF_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function fetchIncidentOverview() {
  const { data } = await apiClient.get('/api/v1/incidents/overview');
  return data?.data ?? { total: 0, open: 0, investigating: 0, resolved: 0, critical: 0, by_severity: {} };
}

export async function fetchIncidents(params = {}) {
  const { data } = await apiClient.get('/api/v1/incidents', { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 15, total: 0, total_pages: 1 },
  };
}

export async function fetchIncidentById(incidentId) {
  const { data } = await apiClient.get(`/api/v1/incidents/${incidentId}`);
  return data?.data ?? data;
}

export async function fetchIncidentInvestigation(incidentId, { signal } = {}) {
  const { data } = await apiClient.get(`/api/v1/incidents/${incidentId}/investigation`, {
    signal,
  });
  return data?.data ?? data;
}

export async function createIncident(payload) {
  const { data } = await apiClient.post('/api/v1/incidents', payload);
  return data?.data ?? data;
}

export async function updateIncident(incidentId, updates) {
  const { data } = await apiClient.patch(`/api/v1/incidents/${incidentId}`, updates);
  return data?.data ?? data;
}

export async function deleteIncident(incidentId) {
  const { data } = await apiClient.delete(`/api/v1/incidents/${incidentId}`);
  return data?.data ?? data;
}

export async function addIncidentNote(incidentId, payload) {
  const { data } = await apiClient.post(`/api/v1/incidents/${incidentId}/notes`, payload);
  return data?.data ?? data;
}

export async function addIncidentActivity(incidentId, payload) {
  const { data } = await apiClient.post(`/api/v1/incidents/${incidentId}/activity`, payload);
  return data?.data ?? data;
}

export async function addIncidentEvidence(incidentId, evidence) {
  const { data } = await apiClient.post(`/api/v1/incidents/${incidentId}/evidence`, evidence);
  return data?.data ?? data;
}

export async function removeIncidentEvidence(incidentId, evidenceId) {
  const { data } = await apiClient.delete(`/api/v1/incidents/${incidentId}/evidence/${evidenceId}`);
  return data?.data ?? data;
}

export async function generateAndDownloadIncidentPdf(incidentId) {
  const { data } = await apiClient.post(`/api/v1/incidents/${incidentId}/pdf`);
  const report = data?.data ?? data;
  if (!report?.id) {
    throw new Error('Incident report registration did not return a report ID.');
  }

  const fileRes = await apiClient.get(`/api/v1/reports/${report.id}/download`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(report.report_name || 'complete_incident_report').replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return report;
}

export async function generateAndDownloadNotesPdf(incidentId) {
  const { data } = await apiClient.post(`/api/v1/incidents/${incidentId}/notes/pdf`);
  const report = data?.data ?? data;
  if (!report?.id) {
    throw new Error('Notes PDF registration did not return a report ID.');
  }

  const fileRes = await apiClient.get(`/api/v1/reports/${report.id}/download`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(report.report_name || 'investigation_notes').replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return report;
}

export function downloadNotesTxt(incident, notes = []) {
  const header = [
    'Cyber Black Sentinel — Investigation Notes',
    `Incident ID: ${incident?.incident_number || incident?.id || 'N/A'}`,
    `Title: ${incident?.title || 'N/A'}`,
    `Logset: ${incident?.logset_name || 'N/A'}`,
    `Status: ${formatIncidentStatusLabel(incident?.status)}`,
    '------------------------------------------------------------',
    '',
  ];
  const body =
    notes.length > 0
      ? notes.map(
          (n, idx) =>
            `${idx + 1}. [${n.created_at || 'N/A'}] ${n.analyst_name || 'SOC Analyst'}\n${n.content || ''}\n`
        )
      : ['No investigation notes recorded yet.'];

  const blob = new Blob([header.concat(body).join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(incident?.incident_number || 'incident').replace(/[^a-zA-Z0-9._-]+/g, '_')}_notes.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
