import apiClient from './apiClient.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
];

export const DEFAULT_PREFERENCES = {
  general: {
    default_landing_page: 'dashboard',
    items_per_page: 25,
    auto_refresh_enabled: false,
  },
  appearance: {
    theme: 'light',
    sidebar_collapsed: false,
  },
  security: {
    session_timeout_minutes: 60,
    require_confirm_on_delete: true,
  },
  notifications: {
    security_alerts: true,
    critical_risk_alerts: true,
    incident_updates: true,
    general_notifications: true,
  },
  app_language: 'en',
  report_language: 'en',
};

export async function getPreferences() {
  const { data } = await apiClient.get('/api/v1/profile/preferences');
  return data?.data ?? data;
}

export async function updatePreferences(partialPayload) {
  const { data } = await apiClient.put('/api/v1/profile/preferences', partialPayload);
  return data?.data ?? data;
}
