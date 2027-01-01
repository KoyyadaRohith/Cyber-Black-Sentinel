import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Globe,
  Loader2,
  Moon,
  Palette,
  Settings as SettingsIcon,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserCog,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import SecurityInformationCard from '../components/profile/SecurityInformationCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { deleteProfile, getProfile } from '../services/profileService.js';
import {
  DEFAULT_PREFERENCES,
  SUPPORTED_LANGUAGES,
  getPreferences,
  updatePreferences,
} from '../services/settingsService.js';

const SETTINGS_TABS = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'language', label: 'Language', icon: Globe },
  { id: 'account', label: 'Account', icon: UserCog },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('general');
  const [profile, setProfile] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Account deletion confirmation state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([getProfile(), getPreferences()])
      .then(([profRes, prefsRes]) => {
        if (!active) return;
        if (profRes.status === 'fulfilled' && profRes.value) {
          setProfile(profRes.value);
        }
        if (prefsRes.status === 'fulfilled' && prefsRes.value) {
          setPrefs({
            ...DEFAULT_PREFERENCES,
            ...prefsRes.value,
            general: { ...DEFAULT_PREFERENCES.general, ...(prefsRes.value.general || {}) },
            appearance: { ...DEFAULT_PREFERENCES.appearance, ...(prefsRes.value.appearance || {}) },
            security: { ...DEFAULT_PREFERENCES.security, ...(prefsRes.value.security || {}) },
            notifications: {
              ...DEFAULT_PREFERENCES.notifications,
              ...(prefsRes.value.notifications || {}),
            },
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persist = async (partial, successMsg = 'Settings saved successfully.') => {
    setSaving(true);
    setFeedback({ type: '', message: '' });
    try {
      const updated = await updatePreferences(partial);
      setPrefs((prev) => ({
        ...prev,
        ...updated,
        general: { ...prev.general, ...(updated.general || {}) },
        appearance: { ...prev.appearance, ...(updated.appearance || {}) },
        security: { ...prev.security, ...(updated.security || {}) },
        notifications: { ...prev.notifications, ...(updated.notifications || {}) },
      }));
      setFeedback({ type: 'success', message: successMsg });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    await persist(
      { appearance: { ...prefs.appearance, theme: nextTheme } },
      `Appearance updated to ${nextTheme} mode.`
    );
  };

  const handleDeleteProfile = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setFeedback({ type: '', message: '' });
    try {
      await deleteProfile();
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Unable to delete profile record.',
      });
      setDeleting(false);
    }
  };

  const cardClass =
    'rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-8 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none';

  const rowClass =
    'flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/70 bg-slate-50/90 p-4 dark:border-[#087BFF]/15 dark:bg-[#071329]/85';

  const selectClass =
    'rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1736] outline-none focus:border-[#3B5BFF] focus:ring-2 focus:ring-[#3B5BFF]/15 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5]';

  return (
    <DashboardLayout activeModuleId="setting" profile={profile}>
      <div className="w-full space-y-6">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-[#0b1736] dark:text-white">
            <SettingsIcon className="h-7 w-7 text-[#3B5BFF] dark:text-[#43D9F5]" />
            <span>Settings</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure your workspace preferences, appearance, security, notifications, and languages.
          </p>
        </div>

        {feedback.message && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_1fr]">
          {/* Left Settings Category Navigation */}
          <aside className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 lg:sticky lg:top-20 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
            <nav aria-label="Settings categories" className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
              {SETTINGS_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setFeedback({ type: '', message: '' });
                    }}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold whitespace-nowrap transition ${
                      isActive
                        ? 'bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] text-white shadow-[0_6px_16px_-6px_rgba(59,91,255,0.6)] dark:from-[#087BFF] dark:to-[#00B9E8]'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b1736] dark:text-slate-300 dark:hover:bg-[#13294B]/70 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Active Category Panel */}
          <div className="min-w-0">
            {loading ? (
              <div className={`${cardClass} flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400`}>
                <Loader2 className="h-4 w-4 animate-spin text-[#3B5BFF] dark:text-[#43D9F5]" />
                <span>Loading saved preferences...</span>
              </div>
            ) : (
              <>
                {/* 1. General */}
                {activeTab === 'general' && (
                  <section className={cardClass}>
                    <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                      <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                        General Settings
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Manage default workspace behavior and display density preferences.
                      </p>
                    </div>

                    <div className="mt-6 space-y-4">
                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Default Landing Module
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Module opened after signing in to the workspace.
                          </p>
                        </div>
                        <select
                          aria-label="Default Landing Module"
                          value={prefs.general.default_landing_page}
                          onChange={(e) =>
                            setPrefs((p) => ({
                              ...p,
                              general: { ...p.general, default_landing_page: e.target.value },
                            }))
                          }
                          className={selectClass}
                        >
                          <option value="dashboard">Dashboard</option>
                          <option value="log-analysis">Log Analysis</option>
                          <option value="threat-detection">Threat Detection</option>
                          <option value="decode">Decode</option>
                          <option value="incidents">Incident Management</option>
                          <option value="reports">Automation &amp; Reports</option>
                        </select>
                      </div>

                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Items Per Page
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Default table row count across logs, alerts, and incidents.
                          </p>
                        </div>
                        <select
                          aria-label="Items Per Page"
                          value={prefs.general.items_per_page}
                          onChange={(e) =>
                            setPrefs((p) => ({
                              ...p,
                              general: { ...p.general, items_per_page: Number(e.target.value) },
                            }))
                          }
                          className={selectClass}
                        >
                          <option value={10}>10 rows</option>
                          <option value={25}>25 rows</option>
                          <option value={50}>50 rows</option>
                        </select>
                      </div>

                      <label className={`${rowClass} cursor-pointer`}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Auto-Refresh Workspace Data
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Store preference for periodic dashboard refresh intervals.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={prefs.general.auto_refresh_enabled}
                          onChange={(e) =>
                            setPrefs((p) => ({
                              ...p,
                              general: { ...p.general, auto_refresh_enabled: e.target.checked },
                            }))
                          }
                          className="h-4.5 w-4.5 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                        />
                      </label>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            persist({ general: prefs.general }, 'General settings saved.')
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 dark:from-[#087BFF] dark:to-[#00B9E8]"
                        >
                          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Save General Settings</span>
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* 2. Appearance */}
                {activeTab === 'appearance' && (
                  <section className={cardClass}>
                    <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                      <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                        Appearance Settings
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Control your light/dark interface theme and sidebar layout preference.
                      </p>
                    </div>

                    <div className="mt-6 space-y-4">
                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Interface Theme
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Active mode: <span className="font-semibold capitalize">{theme}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleToggleTheme}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0b1736] shadow-xs transition hover:border-[#3B5BFF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-white dark:hover:border-[#43D9F5]"
                        >
                          {theme === 'dark' ? (
                            <>
                              <Sun className="h-4 w-4 text-amber-400" />
                              <span>Switch to Light Theme</span>
                            </>
                          ) : (
                            <>
                              <Moon className="h-4 w-4 text-[#3B5BFF]" />
                              <span>Switch to Dark Theme</span>
                            </>
                          )}
                        </button>
                      </div>

                      <label className={`${rowClass} cursor-pointer`}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Compact Sidebar by Default
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Start desktop navigation with the collapsed icon rail.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={prefs.appearance.sidebar_collapsed}
                          onChange={(e) => {
                            const next = {
                              ...prefs.appearance,
                              sidebar_collapsed: e.target.checked,
                            };
                            setPrefs((p) => ({ ...p, appearance: next }));
                            persist({ appearance: next }, 'Appearance preference saved.');
                          }}
                          className="h-4.5 w-4.5 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                        />
                      </label>
                    </div>
                  </section>
                )}

                {/* 3. Security */}
                {activeTab === 'security' && (
                  <div className="space-y-6">
                    <SecurityInformationCard user={user} />

                    <section className={cardClass}>
                      <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                        <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                          Security Preferences
                        </h2>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Manage session timeout preferences and confirmation safeguards.
                        </p>
                      </div>

                      <div className="mt-6 space-y-4">
                        <div className={rowClass}>
                          <div>
                            <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                              Preferred Session Timeout
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Stored security preference for inactivity reminder thresholds.
                            </p>
                          </div>
                          <select
                            aria-label="Preferred Session Timeout"
                            value={prefs.security.session_timeout_minutes}
                            onChange={(e) =>
                              setPrefs((p) => ({
                                ...p,
                                security: {
                                  ...p.security,
                                  session_timeout_minutes: Number(e.target.value),
                                },
                              }))
                            }
                            className={selectClass}
                          >
                            <option value={15}>15 minutes</option>
                            <option value={30}>30 minutes</option>
                            <option value={60}>60 minutes</option>
                            <option value={120}>120 minutes</option>
                          </select>
                        </div>

                        <label className={`${rowClass} cursor-pointer`}>
                          <div>
                            <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                              Require Confirmation on Destructive Actions
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Show confirmation prompts before removing records or avatars.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={prefs.security.require_confirm_on_delete}
                            onChange={(e) =>
                              setPrefs((p) => ({
                                ...p,
                                security: {
                                  ...p.security,
                                  require_confirm_on_delete: e.target.checked,
                                },
                              }))
                            }
                            className="h-4.5 w-4.5 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                          />
                        </label>

                        <div className="flex justify-end pt-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              persist({ security: prefs.security }, 'Security preferences saved.')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 dark:from-[#087BFF] dark:to-[#00B9E8]"
                          >
                            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>Save Security Preferences</span>
                          </button>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* 4. Notifications */}
                {activeTab === 'notifications' && (
                  <section className={cardClass}>
                    <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                      <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                        Notification Preferences
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Choose which alert categories you want tracked in your preferences.
                      </p>
                    </div>

                    <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                      These toggles persist your notification preferences in the database. External
                      email or push delivery requires a dedicated backend notification service, which
                      is not enabled in this environment.
                    </div>

                    <div className="mt-5 space-y-3.5">
                      {[
                        {
                          key: 'security_alerts',
                          title: 'Security Alerts',
                          desc: 'Detection findings and suspicious activity alerts.',
                        },
                        {
                          key: 'critical_risk_alerts',
                          title: 'Critical Risk Notifications',
                          desc: 'High-severity risk escalations and anomalies.',
                        },
                        {
                          key: 'incident_updates',
                          title: 'Incident Updates',
                          desc: 'Status changes and evidence updates on incidents.',
                        },
                        {
                          key: 'general_notifications',
                          title: 'General Application Notifications',
                          desc: 'Report generation and workspace status notices.',
                        },
                      ].map((item) => (
                        <label key={item.key} className={`${rowClass} cursor-pointer`}>
                          <div>
                            <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(prefs.notifications[item.key])}
                            onChange={(e) =>
                              setPrefs((p) => ({
                                ...p,
                                notifications: {
                                  ...p.notifications,
                                  [item.key]: e.target.checked,
                                },
                              }))
                            }
                            className="h-4.5 w-4.5 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                          />
                        </label>
                      ))}

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            persist(
                              { notifications: prefs.notifications },
                              'Notification preferences saved.'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 dark:from-[#087BFF] dark:to-[#00B9E8]"
                        >
                          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Save Notification Preferences</span>
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* 5. Language (Independent App vs Report Languages) */}
                {activeTab === 'language' && (
                  <section className={cardClass}>
                    <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                      <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                        Language Settings
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Application Language and Report Language are stored and updated independently.
                      </p>
                    </div>

                    <div className="mt-6 space-y-5">
                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Application Language
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Controls the preferred language for the application interface only.
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <select
                            aria-label="Application Language"
                            value={prefs.app_language}
                            onChange={(e) =>
                              setPrefs((p) => ({ ...p, app_language: e.target.value }))
                            }
                            className={selectClass}
                          >
                            {SUPPORTED_LANGUAGES.map((lang) => (
                              <option key={lang.code} value={lang.code}>
                                {lang.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              persist(
                                { app_language: prefs.app_language },
                                'Application language saved (report language unchanged).'
                              )
                            }
                            className="rounded-lg border border-[#3B5BFF]/65 bg-white px-3.5 py-2 text-xs font-semibold text-[#3B5BFF] transition hover:bg-indigo-50 disabled:opacity-60 dark:border-[#43D9F5]/65 dark:bg-transparent dark:text-[#43D9F5] dark:hover:bg-[#087BFF]/15"
                          >
                            Save
                          </button>
                        </div>
                      </div>

                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Report Language
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Controls the preferred language for generated security reports only.
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <select
                            aria-label="Report Language"
                            value={prefs.report_language}
                            onChange={(e) =>
                              setPrefs((p) => ({ ...p, report_language: e.target.value }))
                            }
                            className={selectClass}
                          >
                            {SUPPORTED_LANGUAGES.map((lang) => (
                              <option key={lang.code} value={lang.code}>
                                {lang.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              persist(
                                { report_language: prefs.report_language },
                                'Report language saved (application language unchanged).'
                              )
                            }
                            className="rounded-lg border border-[#3B5BFF]/65 bg-white px-3.5 py-2 text-xs font-semibold text-[#3B5BFF] transition hover:bg-indigo-50 disabled:opacity-60 dark:border-[#43D9F5]/65 dark:bg-transparent dark:text-[#43D9F5] dark:hover:bg-[#087BFF]/15"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* 6. Account */}
                {activeTab === 'account' && (
                  <section className={cardClass}>
                    <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
                      <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
                        Account Settings
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Manage your analyst profile record and sensitive account operations.
                      </p>
                    </div>

                    <div className="mt-6 space-y-4">
                      <div className={rowClass}>
                        <div>
                          <p className="text-sm font-semibold text-[#0b1736] dark:text-white">
                            Registered Email
                          </p>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {user?.email || 'Unavailable'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('/profile')}
                          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#3B5BFF] transition hover:border-[#3B5BFF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
                        >
                          Open Profile
                        </button>
                      </div>

                      <div className="rounded-xl border border-red-200/80 bg-red-50/70 p-5 dark:border-red-500/35 dark:bg-red-950/30">
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                          <div className="flex-1">
                            <h3 className="text-sm font-bold text-red-800 dark:text-red-200">
                              Delete Profile Record
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-red-700/90 dark:text-red-300/90">
                              This permanently deletes your profile record, saved preferences, and
                              private avatar from the workspace database and signs you out. This
                              action cannot be undone.
                            </p>
                            {!confirmDeleteOpen ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmText('');
                                  setConfirmDeleteOpen(true);
                                }}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/45 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/60"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete Profile...</span>
                              </button>
                            ) : (
                              <div className="mt-4 space-y-3 rounded-lg border border-red-200 bg-white p-4 dark:border-red-500/35 dark:bg-[#071329]">
                                <label
                                  htmlFor="confirm-delete-input"
                                  className="block text-xs font-semibold text-[#0b1736] dark:text-white"
                                >
                                  Type <span className="font-mono text-red-600">DELETE</span> to
                                  confirm permanent removal:
                                </label>
                                <input
                                  id="confirm-delete-input"
                                  type="text"
                                  value={confirmText}
                                  onChange={(e) => setConfirmText(e.target.value)}
                                  placeholder="DELETE"
                                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-sm text-[#0b1736] outline-none focus:ring-2 focus:ring-red-400/30 dark:border-red-500/45 dark:bg-[#0B1932] dark:text-white"
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOpen(false)}
                                    disabled={deleting}
                                    className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deleting || confirmText.trim().toUpperCase() !== 'DELETE'}
                                    onClick={handleDeleteProfile}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                  >
                                    {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    <span>Confirm Delete</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
