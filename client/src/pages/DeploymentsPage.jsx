import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Rocket } from 'lucide-react';
import { deploymentsApi, projectsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { FilterBar } from '../components/ui/FilterBar.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { DEPLOYMENT_STATUSES, ENVIRONMENTS } from '../utils/constants.js';
import { formatRelativeTime, shortHash } from '../utils/format.js';

const INITIAL_FORM = {
  projectId: '',
  version: '',
  branch: 'main',
  commitHash: '',
  environment: 'Staging',
  hasRollbackPlan: false,
  rollbackPlanNotes: '',
  releaseNotes: '',
  testsPassed: 0,
  testsFailed: 0,
  testsSkipped: 0,
};

export function DeploymentsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { canWrite } = useAuth();
  const toast = useToast();

  const [deployments, setDeployments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('projectId') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [envFilter, setEnvFilter] = useState(searchParams.get('environment') || '');
  const debouncedSearch = useDebounce(search, 300);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [depRes, projRes] = await Promise.all([
        deploymentsApi.list({
          page,
          limit: 15,
          ...(projectFilter ? { projectId: projectFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(envFilter ? { environment: envFilter } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        }),
        projectsApi.list({ limit: 100 }),
      ]);
      setDeployments(depRes.data?.deployments || []);
      setMeta(depRes.meta || null);
      setProjects(projRes.data?.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, projectFilter, statusFilter, envFilter, debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
    const next = {};
    if (projectFilter) next.projectId = projectFilter;
    if (statusFilter) next.status = statusFilter;
    if (envFilter) next.environment = envFilter;
    setSearchParams(next, { replace: true });
  }, [projectFilter, statusFilter, envFilter, debouncedSearch, setSearchParams]);

  const openCreate = () => {
    setForm({
      ...INITIAL_FORM,
      projectId: projectFilter || projects[0]?._id || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.projectId) {
      setFormError('Select a target project.');
      return;
    }
    if (!/^[a-fA-F0-9]{7,40}$/.test(form.commitHash.trim())) {
      setFormError('Commit hash must be 7 to 40 hexadecimal characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await deploymentsApi.create({
        projectId: form.projectId,
        version: form.version.trim(),
        branch: form.branch.trim(),
        commitHash: form.commitHash.trim().toLowerCase(),
        environment: form.environment,
        hasRollbackPlan: form.hasRollbackPlan,
        rollbackPlanNotes: form.rollbackPlanNotes.trim(),
        releaseNotes: form.releaseNotes.trim(),
        testResults: {
          passed: Number(form.testsPassed) || 0,
          failed: Number(form.testsFailed) || 0,
          skipped: Number(form.testsSkipped) || 0,
        },
      });
      toast.success(`Deployment ${res.data.deployment.version} created in Pending state.`);
      setModalOpen(false);
      navigate(`/deployments/${res.data.deployment._id}`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'version',
      label: 'Release',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-indigo-700">{row.version}</p>
          <p className="text-xs text-slate-500 mt-0.5">{row.project?.name || '—'}</p>
        </div>
      ),
    },
    {
      key: 'source',
      label: 'Branch / Commit',
      render: (row) => (
        <div className="font-mono text-xs text-slate-600">
          <span className="text-slate-800">{row.branch}</span>
          <span className="text-slate-400">@{shortHash(row.commitHash)}</span>
        </div>
      ),
    },
    {
      key: 'environment',
      label: 'Environment',
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {row.environment}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'risk',
      label: 'Risk',
      render: (row) => (
        <RiskBadge classification={row.risk?.classification} score={row.risk?.score} />
      ),
    },
    {
      key: 'tests',
      label: 'Tests',
      render: (row) => {
        const tr = row.testResults || {};
        return (
          <span className="text-xs tabular-nums">
            <span className="text-emerald-700 font-medium">{tr.passed || 0}P</span>
            {' / '}
            <span className={tr.failed > 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
              {tr.failed || 0}F
            </span>
          </span>
        );
      },
    },
    {
      key: 'rollback',
      label: 'Rollback Plan',
      render: (row) => (
        <span
          className={`text-xs font-medium ${
            row.hasRollbackPlan ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          {row.hasRollbackPlan ? 'Ready' : 'Missing'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatRelativeTime(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Deployments"
        description="Track release lifecycles from Pending through Production with strict server-side transition enforcement."
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              disabled={projects.length === 0}
              title={projects.length === 0 ? 'Create a project first' : undefined}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Deployment
            </button>
          )
        }
      />

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search version, branch, or hash…" />
        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">All statuses</option>
          {DEPLOYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by environment"
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">All environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </select>
      </FilterBar>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <DataTable
          columns={columns}
          data={deployments}
          meta={meta}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/deployments/${row._id}`)}
          emptyState={
            <EmptyState
              icon={Rocket}
              title={projectFilter || statusFilter || envFilter || search ? 'No matching deployments' : 'No deployments yet'}
              description={
                projects.length === 0
                  ? 'Create a project before queuing your first deployment.'
                  : 'Queue a deployment to begin pipeline tracking and risk evaluation.'
              }
              action={
                canWrite && projects.length > 0 ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Deployment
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
        title="Queue New Deployment"
        subtitle="Deployments always begin in Pending state and advance strictly through the lifecycle."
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
              form="deployment-form"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Create Deployment'}
            </button>
          </>
        }
      >
        <form id="deployment-form" onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project *</label>
              <select
                required
                value={form.projectId}
                onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Environment *</label>
              <select
                value={form.environment}
                onChange={(e) => setForm((f) => ({ ...f, environment: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Version *</label>
              <input
                type="text"
                required
                value={form.version}
                onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                placeholder="v2.4.0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Branch *</label>
              <input
                type="text"
                required
                value={form.branch}
                onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}
                placeholder="main"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Commit hash *</label>
              <input
                type="text"
                required
                value={form.commitHash}
                onChange={(e) => setForm((f) => ({ ...f, commitHash: e.target.value }))}
                placeholder="a1b2c3d"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tests passed</label>
              <input
                type="number"
                min="0"
                value={form.testsPassed}
                onChange={(e) => setForm((f) => ({ ...f, testsPassed: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tests failed</label>
              <input
                type="number"
                min="0"
                value={form.testsFailed}
                onChange={(e) => setForm((f) => ({ ...f, testsFailed: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tests skipped</label>
              <input
                type="number"
                min="0"
                value={form.testsSkipped}
                onChange={(e) => setForm((f) => ({ ...f, testsSkipped: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hasRollbackPlan}
                onChange={(e) => setForm((f) => ({ ...f, hasRollbackPlan: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Rollback plan verified &amp; attached
            </label>
            {form.hasRollbackPlan && (
              <input
                type="text"
                value={form.rollbackPlanNotes}
                onChange={(e) => setForm((f) => ({ ...f, rollbackPlanNotes: e.target.value }))}
                placeholder="Describe rollback target version and procedure…"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Release notes</label>
            <textarea
              rows={2}
              value={form.releaseNotes}
              onChange={(e) => setForm((f) => ({ ...f, releaseNotes: e.target.value }))}
              placeholder="Summary of changes included in this release…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
