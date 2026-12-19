import { useState, useEffect, useCallback } from 'react';
import { Plus, AlertOctagon, Pencil, Trash2, CheckCircle2, Flame } from 'lucide-react';
import { incidentsApi, projectsApi, deploymentsApi, usersApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { MetricCard } from '../components/ui/MetricCard.jsx';
import { FilterBar } from '../components/ui/FilterBar.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';
import { formatRelativeTime } from '../utils/format.js';

const EMPTY_FORM = {
  title: '',
  description: '',
  severity: 'Medium',
  status: 'Open',
  projectId: '',
  deploymentId: '',
  assignedToId: '',
  resolutionNotes: '',
};

export function IncidentsPage() {
  const { canWrite } = useAuth();
  const toast = useToast();

  const [incidents, setIncidents] = useState([]);
  const [counts, setCounts] = useState({ open: 0, investigating: 0, unresolved: 0, criticalUnresolved: 0 });
  const [meta, setMeta] = useState(null);
  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [users, setUsers] = useState([]);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incRes, projRes, userRes] = await Promise.all([
        incidentsApi.list({
          page,
          limit: 15,
          ...(projectFilter ? { projectId: projectFilter } : {}),
          ...(severityFilter ? { severity: severityFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        }),
        projectsApi.list({ limit: 100 }),
        usersApi.assignable(),
      ]);
      setIncidents(incRes.data?.incidents || []);
      setCounts(incRes.data?.counts || { open: 0, investigating: 0, unresolved: 0, criticalUnresolved: 0 });
      setMeta(incRes.meta || null);
      setProjects(projRes.data?.projects || []);
      setUsers(userRes.data?.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, projectFilter, severityFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    setPage(1);
  }, [projectFilter, severityFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    if (!modalOpen || !form.projectId) {
      setDeployments([]);
      return;
    }
    deploymentsApi
      .list({ projectId: form.projectId, limit: 50 })
      .then((res) => setDeployments(res.data?.deployments || []))
      .catch(() => setDeployments([]));
  }, [modalOpen, form.projectId]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, projectId: projectFilter || projects[0]?._id || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (inc) => {
    setEditing(inc);
    setForm({
      title: inc.title || '',
      description: inc.description || '',
      severity: inc.severity || 'Medium',
      status: inc.status || 'Open',
      projectId: inc.project?._id || '',
      deploymentId: inc.deployment?._id || '',
      assignedToId: inc.assignedTo?._id || '',
      resolutionNotes: inc.resolutionNotes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.title.trim().length < 3) {
      setFormError('Incident title must be at least 3 characters.');
      return;
    }
    if (!form.projectId) {
      setFormError('Please select a project.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        severity: form.severity,
        status: form.status,
        deploymentId: form.deploymentId || null,
        assignedToId: form.assignedToId || null,
        resolutionNotes: form.resolutionNotes.trim(),
      };
      if (editing) {
        await incidentsApi.update(editing._id, payload);
        toast.success(`Updated incident "${payload.title}".`);
      } else {
        await incidentsApi.create({ ...payload, projectId: form.projectId });
        toast.success(`Reported incident "${payload.title}".`);
      }
      setModalOpen(false);
      loadIncidents();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickResolve = async (inc) => {
    try {
      await incidentsApi.update(inc._id, {
        status: 'Resolved',
        resolutionNotes: inc.resolutionNotes || 'Marked resolved from Incidents dashboard.',
      });
      toast.success(`Resolved "${inc.title}". Risk scores recalculated.`);
      loadIncidents();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await incidentsApi.remove(deleteTarget._id);
      toast.success('Incident deleted.');
      setDeleteTarget(null);
      loadIncidents();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Incident',
      render: (row) => (
        <div className="min-w-0 max-w-md">
          <p className="font-semibold text-slate-900 truncate">{row.title}</p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {row.project?.name || '—'}
            {row.deployment?.version && (
              <span className="font-mono ml-1.5 text-indigo-600">{row.deployment.version}</span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <StatusBadge status={row.severity} size="xs" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'assignedTo',
      label: 'Assignee',
      render: (row) => <span className="text-xs text-slate-700">{row.assignedTo?.name || 'Unassigned'}</span>,
    },
    {
      key: 'createdAt',
      label: 'Reported',
      render: (row) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatRelativeTime(row.createdAt)}</span>,
    },
    ...(canWrite
      ? [
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (row) => (
              <div className="flex items-center justify-end gap-1">
                {['Open', 'Investigating'].includes(row.status) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickResolve(row);
                    }}
                    title="Mark resolved"
                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEdit(row);
                  }}
                  aria-label="Edit incident"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(row);
                  }}
                  aria-label="Delete incident"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Incidents"
        description="Track operational incidents linked to projects and deployments. Unresolved Critical incidents automatically add +25 to deployment risk scores."
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Report Incident
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Total Unresolved" value={counts.unresolved} subtitle="Open + Investigating" icon={AlertOctagon} tone="amber" />
        <MetricCard title="Critical Unresolved" value={counts.criticalUnresolved} subtitle="Adds +25 risk to project deploys" icon={Flame} tone={counts.criticalUnresolved > 0 ? 'rose' : 'slate'} />
        <MetricCard title="Open" value={counts.open} subtitle="Awaiting triage" icon={AlertOctagon} tone="rose" />
        <MetricCard title="Investigating" value={counts.investigating} subtitle="Actively being worked" icon={AlertOctagon} tone="blue" />
      </div>

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search title, notes, description…" />
        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All severities</option>
          {INCIDENT_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All statuses</option>
          {INCIDENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterBar>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadIncidents} />
      ) : (
        <DataTable
          columns={columns}
          data={incidents}
          meta={meta}
          onPageChange={setPage}
          onRowClick={canWrite ? (row) => openEdit(row) : undefined}
          emptyState={
            <EmptyState
              icon={AlertOctagon}
              title="No incidents found"
              description="No operational incidents match the current filters."
              action={
                canWrite && projects.length > 0 && !search && !severityFilter && !statusFilter ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Report Incident
                  </button>
                ) : null
              }
            />
          }
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Incident' : 'Report New Incident'}
        subtitle="Link incidents to deployments and maintain resolution notes for postmortems."
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="incident-form"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Incident'}
            </button>
          </>
        }
      >
        <form id="incident-form" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., API latency spike after v2.4.0 rollout"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project *</label>
              <select
                required
                disabled={Boolean(editing)}
                value={form.projectId}
                onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value, deploymentId: '' }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
              >
                <option value="">Select project…</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {INCIDENT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {INCIDENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Related Deployment</label>
              <select
                value={form.deploymentId}
                onChange={(e) => setForm((f) => ({ ...f, deploymentId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {deployments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.version} ({d.environment} · {d.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assign To</label>
              <select
                value={form.assignedToId}
                onChange={(e) => setForm((f) => ({ ...f, assignedToId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Impact, observed symptoms, and timeline…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Resolution Notes</label>
            <textarea
              rows={2}
              value={form.resolutionNotes}
              onChange={(e) => setForm((f) => ({ ...f, resolutionNotes: e.target.value }))}
              placeholder="Root cause, mitigation applied, and preventive follow-up…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete incident?"
        description={`Permanently remove "${deleteTarget?.title}"?`}
        confirmLabel="Delete Incident"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
