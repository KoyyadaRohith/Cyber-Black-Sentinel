import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Crosshair,
  FileSearch,
  Layers,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import DashboardHero from '../components/dashboard/DashboardHero.jsx';
import KPICard from '../components/dashboard/KPICard.jsx';
import ThreatActivity from '../components/dashboard/ThreatActivity.jsx';
import IncidentStatusChart from '../components/dashboard/IncidentStatusChart.jsx';
import AlertCategoryList from '../components/dashboard/AlertCategoryList.jsx';
import RecentSecurityEvents from '../components/dashboard/RecentSecurityEvents.jsx';
import SOCActivityFeed from '../components/dashboard/SOCActivityFeed.jsx';
import QuickActions from '../components/dashboard/QuickActions.jsx';
import {
  fetchDashboardSummary,
  fetchSystemHealth,
  fetchUserProfile,
} from '../services/dashboardService.js';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [profile, setProfile] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [healthLoading, setHealthLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setHealthLoading(true);
    setApiError('');

    const [healthResult, summaryResult, profileResult] = await Promise.allSettled([
      fetchSystemHealth(),
      fetchDashboardSummary(),
      fetchUserProfile(),
    ]);

    if (healthResult.status === 'fulfilled') {
      setHealth(healthResult.value);
    } else {
      setHealth({
        state: 'unavailable',
        label: 'Unavailable',
        detail: 'Unable to reach backend health endpoint',
      });
    }
    setHealthLoading(false);

    if (summaryResult.status === 'fulfilled') {
      setSummary(summaryResult.value);
    } else {
      const err = summaryResult.reason;
      const status = err?.response?.status;
      if (status === 401) {
        setApiError('Your session has expired or is unauthorized. Please sign in again.');
      } else {
        setApiError(
          err?.response?.data?.message ||
            'Unable to load dashboard metrics from the backend API. Showing empty state.'
        );
      }
      setSummary(null);
    }

    if (profileResult.status === 'fulfilled') {
      setProfile(profileResult.value);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <DashboardLayout
      profile={profile}
      notifications={summary?.recent_activities || []}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onClearSearch={() => setSearchQuery('')}
    >
      {({ openPendingNotice, displayName }) => (
        <div className="space-y-5">
          {/* API Error / Degraded Banner (honest reporting, never disguised mock data) */}
          {apiError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/90 bg-amber-50/90 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <span>{apiError}</span>
              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-white/80 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-white dark:bg-amber-900/40 dark:text-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Row 1: Wide SOC Operations Dashboard Hero Banner */}
          <DashboardHero userName={displayName} />

          {/* Row 2: Five KPI Cards */}
          <section
            aria-label="Security overview metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <KPICard
              label="Total Events"
              value={summary?.total_events ?? 0}
              subtitle="Processed records in log_events"
              icon={ShieldCheck}
              tone="blue"
              loading={loading}
            />
            <KPICard
              label="Security Alerts"
              value={summary?.security_alerts ?? 0}
              subtitle="Findings in detection_findings"
              icon={FileSearch}
              tone="cyan"
              loading={loading}
            />
            <KPICard
              label="Open Incidents"
              value={summary?.open_incidents ?? 0}
              subtitle="Incidents with status = open"
              icon={AlertTriangle}
              tone="red"
              loading={loading}
            />
            <KPICard
              label="Active Investigations"
              value={summary?.active_investigations ?? 0}
              subtitle="Incidents currently in progress"
              icon={Crosshair}
              tone="violet"
              loading={loading}
            />
            <KPICard
              label="Analysis Jobs"
              value={summary?.total_analysis_jobs ?? 0}
              subtitle="Uploaded jobs in analysis_jobs"
              icon={Layers}
              tone="emerald"
              loading={loading}
            />
          </section>

          {/* Row 3: Threat Activity (Left) + Incident Status (Center) + Top Alert Categories (Right) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ThreatActivity activity={summary?.threat_activity_24h} loading={loading} />
            </div>
            <div className="lg:col-span-4">
              <IncidentStatusChart
                open={summary?.open_incidents ?? 0}
                investigating={summary?.investigating_incidents ?? 0}
                resolved={summary?.resolved_incidents ?? 0}
                loading={loading}
                onSelectStatus={() => navigate('/incidents')}
              />
            </div>
            <div className="lg:col-span-3">
              <AlertCategoryList
                categories={summary?.top_alert_categories}
                loading={loading}
              />
            </div>
          </div>

          {/* Row 4: Recent Security Events (Left) + SOC Activity Feed (Center) + Quick Actions (Right) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <RecentSecurityEvents
                events={summary?.recent_security_events || []}
                loading={loading}
                searchQuery={searchQuery}
                onViewAll={() => navigate('/log-analysis')}
              />
            </div>
            <div className="lg:col-span-3">
              <SOCActivityFeed
                activities={summary?.recent_activities || []}
                loading={loading}
                searchQuery={searchQuery}
              />
            </div>
            <div className="lg:col-span-3">
              <QuickActions
                onAction={(label) => {
                  if (label === 'Upload Security Logs') {
                    navigate('/log-analysis');
                    return;
                  }
                  if (label === 'Investigate an Indicator') {
                    navigate('/threat-intelligence');
                    return;
                  }
                  if (label === 'Open Decode Workspace') {
                    navigate('/decode');
                    return;
                  }
                  if (label === 'Create Incident') {
                    navigate('/incidents');
                    return;
                  }
                  if (label === 'View Reports') {
                    navigate('/reports');
                    return;
                  }
                  openPendingNotice(label);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
