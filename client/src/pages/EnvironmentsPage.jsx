import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  GitCompareArrows,
  Plus,
  Lock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { projectsApi, environmentsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { MetricCard } from '../components/ui/MetricCard.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { ENVIRONMENTS } from '../utils/constants.js';
import { cn } from '../utils/format.js';

const SECRET_HINT_RE = /(SECRET|TOKEN|KEY|PASSWORD|PASS|PRIVATE|CREDENTIAL|DATABASE_URL|MONGO_URI|AUTH)/i;

const INITIAL_FORM = {
  environment: 'Production',
  key: '',
  value: '',
  isSecret: false,
  required: true,
  description: '',
};

export function EnvironmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { canWrite } = useAuth();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const res = await projectsApi.list({ limit: 100 });
      const list = res.data?.projects || [];
      setProjects(list);
      setProjectId((prev) => {
        if (prev && list.some((p) => p._id === prev)) return prev;
        return list[0]?._id || '';
      });
      if (list.length === 0) setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }, []);

  const loadComparison = useCallback(async (pid) => {
    if (!pid) return;
    setLoading(true);
    setError('');
    try {
      const res = await environmentsApi.compare(pid);
      setComparison(res.data?.comparison || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (projectId) {
      setSearchParams({ projectId }, { replace: true });
      loadComparison(projectId);
    }
  }, [projectId, loadComparison, setSearchParams]);

  const openAdd = (preset = {}) => {
    setForm({ ...INITIAL_FORM, ...preset });
    setFormError('');
    setModalOpen(true);
  };

  const handleKeyChange = (val) => {
    const upper = val.toUpperCase().replace(/[^A-Z0-9_]/g, '');
    setForm((f) => ({
      ...f,
      key: upper,
      isSecret: SECRET_HINT_RE.test(upper) ? true : f.isSecret,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!/^[A-Z][A-Z0-9_]{0,63}$/.test(form.key)) {
      setFormError('Key must start with a letter and use A-Z, 0-9, or underscores only.');
      return;
    }
    if (!form.value) {
      setFormError('Provide a configuration value.');
      return;
    }

    setSaving(true);
    try {
      const res = await environmentsApi.upsert({
        projectId,
        environment: form.environment,
        key: form.key,
        value: form.value,
        isSecret: form.isSecret,
        required: form.required,
        description: form.description.trim(),
      });
      setComparison(res.data?.comparison || null);
      toast.success(
        `Saved ${form.environment} key ${form.key}${form.isSecret ? ' (stored safely as HMAC fingerprint)' : ''}.`
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await environmentsApi.remove(projectId, deleteTarget.configId);
      setComparison(res.data?.comparison || null);
      toast.success(`Removed ${deleteTarget.key} from ${deleteTarget.environment}.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const summary = comparison?.summary || {};
  const rows = comparison?.rows || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Environments"
        description="Compare Development, Staging, and Production configurations to catch missing keys and drift without ever exposing secrets."
        actions={
          <>
            <select
              aria-label="Select project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              {projects.length === 0 && <option value="">No projects</option>}
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
            {canWrite && projectId && (
              <button
                type="button"
                onClick={() => openAdd()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add / Update Key
              </button>
            )}
          </>
        }
      />

      {/* Security callout */}
      <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3 flex items-start gap-3 text-xs text-indigo-900">
        <ShieldCheck className="h-4.5 w-4.5 text-indigo-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Zero-exposure secret handling:</strong> Values marked as secret are never stored
          in plaintext, never logged, and never returned in API responses. RELEASEGUARD compares
          secrets server-side using constant-time HMAC-SHA256 fingerprints and displays only
          whether each secret is <em>Set</em> and whether it matches across environments.
        </p>
      </div>

      {projects.length === 0 && !loading ? (
        <EmptyState
          icon={GitCompareArrows}
          title="No projects available"
          description="Create a project first to manage and compare Development, Staging, and Production environment variables."
        />
      ) : loading ? (
        <LoadingSkeleton cards={4} rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadComparison(projectId)} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Keys"
              value={summary.totalKeys ?? 0}
              subtitle="Across all 3 environments"
              icon={GitCompareArrows}
              tone="slate"
            />
            <MetricCard
              title="Consistent Keys"
              value={summary.matchingKeys ?? 0}
              subtitle="Present & matching everywhere"
              icon={CheckCircle2}
              tone="emerald"
            />
            <MetricCard
              title="Missing Keys"
              value={summary.missingKeys ?? 0}
              subtitle={`Prod missing required: ${summary.missingRequiredByEnv?.Production?.length ?? 0}`}
              icon={XCircle}
              tone={summary.missingKeys > 0 ? 'rose' : 'slate'}
            />
            <MetricCard
              title="Config Drift"
              value={summary.driftingKeys ?? 0}
              subtitle="Keys with mismatched values"
              icon={AlertTriangle}
              tone={summary.driftingKeys > 0 ? 'amber' : 'slate'}
            />
          </div>

          {rows.length === 0 ? (
            <EmptyState
              icon={GitCompareArrows}
              title="No environment keys configured"
              description="Add configuration keys for Development, Staging, and Production to detect missing variables and value drift."
              action={
                canWrite ? (
                  <button
                    type="button"
                    onClick={() => openAdd()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add First Key
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Configuration</th>
                      {ENVIRONMENTS.map((env) => (
                        <th key={env} className="px-4 py-3">
                          {env}
                        </th>
                      ))}
                      <th className="px-5 py-3">Comparison</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {rows.map((row) => (
                      <tr
                        key={row.key}
                        className={cn(
                          row.comparisonStatus === 'DRIFT' && 'bg-amber-50/30',
                          row.comparisonStatus === 'MISSING' && 'bg-rose-50/25'
                        )}
                      >
                        <td className="px-5 py-3.5 align-top">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-slate-900">{row.key}</span>
                            {row.isSecret && (
                              <span
                                title="Secret value (masked)"
                                className="inline-flex items-center gap-0.5 rounded bg-slate-900 text-white px-1.5 py-0.5 text-[10px] font-medium"
                              >
                                <Lock className="h-2.5 w-2.5" /> Secret
                              </span>
                            )}
                            {row.required && (
                              <span className="rounded bg-indigo-50 text-indigo-700 px-1.5 py-0.5 text-[10px] font-medium">
                                Required
                              </span>
                            )}
                          </div>
                          {row.description && (
                            <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs">
                              {row.description}
                            </p>
                          )}
                        </td>
                        {ENVIRONMENTS.map((env) => {
                          const cell = row.environments[env];
                          return (
                            <td key={env} className="px-4 py-3.5 align-top">
                              <div className="flex items-center gap-2">
                                {cell?.present ? (
                                  <span
                                    className={cn(
                                      'font-mono px-2 py-0.5 rounded text-xs',
                                      row.isSecret
                                        ? 'bg-emerald-50 text-emerald-700 font-medium'
                                        : 'bg-slate-100 text-slate-800'
                                    )}
                                  >
                                    {cell.displayValue}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded bg-rose-50 text-rose-700 px-2 py-0.5 font-medium">
                                    <XCircle className="h-3 w-3" /> Missing
                                  </span>
                                )}
                                {canWrite && (
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openAdd({
                                          environment: env,
                                          key: row.key,
                                          value: row.isSecret ? '' : cell?.present ? cell.displayValue : '',
                                          isSecret: row.isSecret,
                                          required: row.required,
                                          description: row.description || '',
                                        })
                                      }
                                      title={cell?.present ? `Edit ${row.key} in ${env}` : `Add ${row.key} to ${env}`}
                                      className="p-1 text-slate-400 hover:text-indigo-600 rounded"
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </button>
                                    {cell?.present && cell._id && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            configId: cell._id,
                                            key: row.key,
                                            environment: env,
                                          })
                                        }
                                        title={`Remove ${row.key} from ${env}`}
                                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-5 py-3.5 align-top">
                          <StatusBadge status={row.comparisonStatus} size="xs" />
                          <p className="text-[11px] text-slate-500 mt-1 max-w-xs">{row.note}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add or Update Configuration Key"
        subtitle="Secret values are hashed immediately on the server and never returned."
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
              form="env-form"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Key'}
            </button>
          </>
        }
      >
        <form id="env-form" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Environment *</label>
              <select
                value={form.environment}
                onChange={(e) => setForm((f) => ({ ...f, environment: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Key *</label>
              <input
                type="text"
                required
                value={form.key}
                onChange={(e) => handleKeyChange(e.target.value)}
                placeholder="FEATURE_FLAG"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {form.isSecret ? 'Secret value (never returned or logged) *' : 'Value *'}
            </label>
            <input
              type={form.isSecret ? 'password' : 'text'}
              required
              autoComplete="off"
              value={form.value}
              onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              placeholder={form.isSecret ? 'Enter secret value for fingerprint comparison' : 'e.g., Enabled'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isSecret}
                onChange={(e) => setForm((f) => ({ ...f, isSecret: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Mark as Secret (mask &amp; hash)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.required}
                onChange={(e) => setForm((f) => ({ ...f, required: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Required across all environments
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Purpose of this configuration key…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Remove configuration key?"
        description={`Remove "${deleteTarget?.key}" from ${deleteTarget?.environment}? Risk scoring will immediately reflect missing or skewed keys.`}
        confirmLabel="Remove Key"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
