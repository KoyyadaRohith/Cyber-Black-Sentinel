import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Calendar, ChevronRight, Loader2, PlusCircle } from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import IncidentOverviewCards from '../components/incidents/IncidentOverviewCards.jsx';
import IncidentTable from '../components/incidents/IncidentTable.jsx';
import CreateIncidentModal from '../components/incidents/CreateIncidentModal.jsx';
import { fetchUserProfile } from '../services/dashboardService.js';
import {
  clearIncidentDraft,
  createIncident,
  deleteIncident,
  fetchIncidentOverview,
  fetchIncidents,
  readIncidentDraft,
} from '../services/incidentService.js';

const DEFAULT_FILTERS = {
  search: '',
  severity: '',
  status: '',
  sort_by: 'created_at',
  sort_order: 'desc',
};

export default function IncidentManagementPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [listLoading, setListLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search || searchQuery || '');
    }, 250);
    return () => clearTimeout(timer);
  }, [filters.search, searchQuery]);

  const [createOpen, setCreateOpen] = useState(() => Boolean(readIncidentDraft()));
  const [initialDraft, setInitialDraft] = useState(() => readIncidentDraft());
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadOverviewAndList = useCallback(async () => {
    setOverviewLoading(true);
    setListLoading(true);
    setErrorMessage('');
    try {
      const [ov, list] = await Promise.all([
        fetchIncidentOverview(),
        fetchIncidents({
          page,
          limit: 15,
          search: debouncedSearch || undefined,
          severity: filters.severity || undefined,
          status: filters.status || undefined,
          sort_by: filters.sort_by,
          sort_order: filters.sort_order,
        }),
      ]);
      setOverview(ov);
      setIncidents(list.items);
      setPagination(list.pagination);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to load security incidents.');
    } finally {
      setOverviewLoading(false);
      setListLoading(false);
    }
  }, [page, filters.severity, filters.status, filters.sort_by, filters.sort_order, debouncedSearch]);

  useEffect(() => {
    fetchUserProfile().then(setProfile).catch(() => {});
  }, []);

  useEffect(() => {
    loadOverviewAndList();
  }, [loadOverviewAndList]);

  const handleCreateIncident = async (payload) => {
    setSubmitting(true);
    setErrorMessage('');
    try {
      const created = await createIncident(payload);
      clearIncidentDraft();
      setInitialDraft(null);
      setCreateOpen(false);
      await loadOverviewAndList();
      setStatusMessage(
        `Incident ${created.incident_number || ''} created successfully.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await deleteIncident(deleteTarget.id);
      setDeleteTarget(null);
      await loadOverviewAndList();
      setStatusMessage('Incident deleted. Original log analysis records remain preserved.');
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to delete incident.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      activeModuleId="incident-management"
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
          <span className="font-semibold text-[#0866E9] dark:text-[#43D9F5]">Incident Management</span>
        </nav>

        {/* Hero Banner */}
        <section className="cbs-module-banner relative overflow-hidden rounded-2xl border border-blue-200/80 p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Incident <span className="text-[#43D9F5]">Management</span>
              </h1>
              <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                Create, investigate, track and manage logset-linked security incidents.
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
                <span>Logset-Linked Security Incidents &amp; Investigation</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setInitialDraft(null);
                setCreateOpen(true);
              }}
              className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Create Incident</span>
            </button>
          </div>
        </section>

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

        <IncidentOverviewCards overview={overview} loading={overviewLoading} />

        <IncidentTable
          items={incidents}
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
          onInvestigateIncident={(id) => navigate(`/incidents/${id}`)}
          onRequestDelete={(inc) => setDeleteTarget(inc)}
          loading={listLoading}
        />

        <CreateIncidentModal
          open={createOpen}
          initialDraft={initialDraft}
          submitting={submitting}
          onClose={() => {
            clearIncidentDraft();
            setCreateOpen(false);
          }}
          onCreate={handleCreateIncident}
        />

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-incident-title"
              className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl dark:border-red-500/35 dark:bg-[#061329]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="delete-incident-title" className="text-base font-bold text-[#0b1736] dark:text-white">
                    Delete Incident?
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Delete <span className="font-semibold text-[#0b1736] dark:text-white">{deleteTarget.incident_number || deleteTarget.title}</span>? Original Log Analysis records and detection findings will remain untouched.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
