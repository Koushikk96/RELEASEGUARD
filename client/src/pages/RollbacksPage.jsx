import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Play,
  Info,
} from 'lucide-react';
import { projectsApi, deploymentsApi, rollbacksApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { formatDateTime, shortHash } from '../utils/format.js';

export function RollbacksPage() {
  const [searchParams] = useSearchParams();
  const { canWrite } = useAuth();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [deployments, setDeployments] = useState([]);
  const [deploymentId, setDeploymentId] = useState(searchParams.get('deploymentId') || '');

  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [simulating, setSimulating] = useState(false);

  const [history, setHistory] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedSim, setSelectedSim] = useState(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, histRes] = await Promise.all([
        projectsApi.list({ limit: 100 }),
        rollbacksApi.history({ page, limit: 10 }),
      ]);
      const projList = projRes.data?.projects || [];
      setProjects(projList);
      setProjectId((prev) => (prev && projList.some((p) => p._id === prev) ? prev : projList[0]?._id || ''));
      setHistory(histRes.data?.simulations || []);
      setMeta(histRes.meta || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!projectId) {
      setDeployments([]);
      setDeploymentId('');
      setPreview(null);
      return;
    }
    deploymentsApi
      .list({ projectId, limit: 100 })
      .then((res) => {
        const list = res.data?.deployments || [];
        setDeployments(list);
        setDeploymentId((prev) => (prev && list.some((d) => d._id === prev) ? prev : list[0]?._id || ''));
      })
      .catch(() => setDeployments([]));
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !deploymentId) {
      setPreview(null);
      return;
    }
    const belongsToProject = deployments.some(
      (d) =>
        d._id === deploymentId &&
        String(d.project?._id || d.project) === String(projectId)
    );
    if (!belongsToProject) {
      setPreview(null);
      return;
    }
    let active = true;
    setPreviewLoading(true);
    rollbacksApi
      .preview(projectId, deploymentId)
      .then((res) => {
        if (active) setPreview(res.data?.preview || null);
      })
      .catch(() => {
        if (active) setPreview(null);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, deploymentId, deployments]);

  const handleSimulate = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.warning('Enter a reason for the rollback simulation.');
      return;
    }
    setSimulating(true);
    try {
      const res = await rollbacksApi.simulate({
        projectId,
        deploymentId,
        reason: reason.trim(),
        notes: notes.trim(),
      });
      toast.success('Rollback simulation completed and persisted (no live systems modified).');
      setReason('');
      setNotes('');
      setSelectedSim(res.data.simulation);
      loadInitial();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSimulating(false);
    }
  };

  const columns = [
    {
      key: 'project',
      label: 'Project & Env',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.project?.name || '—'}</p>
          <p className="text-xs text-slate-500 mt-0.5">{row.environment}</p>
        </div>
      ),
    },
    {
      key: 'versions',
      label: 'Version Transition',
      render: (row) => (
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <span className="text-rose-700 font-semibold">{row.fromVersion}</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span className="text-emerald-700 font-semibold">{row.targetVersion}</span>
        </div>
      ),
    },
    {
      key: 'simulation',
      label: 'Mode',
      render: () => (
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 px-2 py-0.5 text-[11px] font-semibold">
          <FlaskConical className="h-3 w-3" />
          Simulation
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Result',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'initiatedBy',
      label: 'Initiated By',
      render: (row) => <span className="text-xs text-slate-700">{row.initiatedBy?.name || '—'}</span>,
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (row) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(row.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rollback Simulation"
        badge={
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-300 px-2.5 py-0.5 text-xs font-semibold">
            <FlaskConical className="h-3.5 w-3.5" />
            Simulation Only
          </span>
        }
        description="Identify the last healthy Production baseline and rehearse rollback verification steps with persisted audit records."
      />

      {/* Explicit simulation banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3 text-xs text-amber-900">
        <Info className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Important:</strong> RELEASEGUARD does not connect to or control real production
          infrastructure. Every action on this page performs a <strong>dry-run simulation</strong>{' '}
          and persists the simulation record in MongoDB for readiness review and auditing.
        </p>
      </div>

      {/* Simulator card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
        <h2 className="text-sm font-semibold text-slate-900">Configure Rollback Dry-Run</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Source Deployment</label>
            <select
              value={deploymentId}
              onChange={(e) => setDeploymentId(e.target.value)}
              disabled={!deployments.length}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
            >
              {deployments.length === 0 && <option value="">No deployments for project</option>}
              {deployments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.version} · {d.environment} · {d.status}
                </option>
              ))}
            </select>
          </div>
        </div>

        {previewLoading ? (
          <LoadingSkeleton rows={2} />
        ) : preview ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Source Deployment
                </p>
                <p className="font-mono text-sm font-bold text-slate-900 mt-1">
                  {preview.sourceDeployment.version}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {preview.sourceDeployment.branch}@{shortHash(preview.sourceDeployment.commitHash)} ·{' '}
                  {preview.sourceDeployment.status}
                </p>
                <div className="mt-2">
                  <RiskBadge
                    classification={preview.sourceDeployment.risk?.classification}
                    score={preview.sourceDeployment.risk?.score}
                  />
                </div>
              </div>

              <div className="flex flex-col items-center justify-center text-slate-500 py-1">
                <RotateCcw className="h-5 w-5 text-indigo-600 mb-1" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  Simulated Revert
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Target Baseline (Last Successful)
                </p>
                {preview.targetFound && preview.targetDeployment ? (
                  <>
                    <p className="font-mono text-sm font-bold text-emerald-700 mt-1">
                      {preview.targetDeployment.version}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {preview.targetDeployment.branch}@
                      {shortHash(preview.targetDeployment.commitHash)} · Production
                    </p>
                    <div className="mt-2">
                      <RiskBadge
                        classification={preview.targetDeployment.risk?.classification}
                        score={preview.targetDeployment.risk?.score}
                      />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-rose-600 font-medium mt-2">
                    No previous successful Production deployment found in{' '}
                    {preview.sourceDeployment.environment}.
                  </p>
                )}
              </div>
            </div>

            {preview.warnings?.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                {preview.warnings.map((w, i) => (
                  <p key={i} className="text-xs text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                    {w}
                  </p>
                ))}
              </div>
            )}

            {canWrite && (
              <form onSubmit={handleSimulate} className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for rollback simulation *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional drill notes…"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={simulating || !preview.targetFound}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  {simulating ? 'Running Simulation…' : 'Simulate Rollback'}
                </button>
              </form>
            )}
          </div>
        ) : null}
      </div>

      {/* History */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Simulation History</h2>
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadInitial} />
        ) : (
          <DataTable
            columns={columns}
            data={history}
            meta={meta}
            onPageChange={setPage}
            onRowClick={(row) => setSelectedSim(row)}
            emptyState={
              <EmptyState
                icon={RotateCcw}
                title="No rollback simulations recorded"
                description="Run a dry-run simulation above to verify fallback readiness and persist the results here."
              />
            }
          />
        )}
      </div>

      <Modal
        open={Boolean(selectedSim)}
        onClose={() => setSelectedSim(null)}
        title="Rollback Simulation Report"
        subtitle="Dry-run simulation record — no production infrastructure was altered."
        size="lg"
      >
        {selectedSim && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
              <div>
                <p className="font-semibold text-slate-900">{selectedSim.project?.name}</p>
                <p className="font-mono text-slate-600 mt-0.5">
                  {selectedSim.fromVersion} → {selectedSim.targetVersion} ({selectedSim.environment})
                </p>
              </div>
              <StatusBadge status={selectedSim.status} />
            </div>

            <div className="text-xs text-slate-700 space-y-1">
              <p>
                <strong>Reason:</strong> {selectedSim.reason}
              </p>
              {selectedSim.notes && (
                <p>
                  <strong>Notes:</strong> {selectedSim.notes}
                </p>
              )}
              <p>
                <strong>Risk score delta:</strong>{' '}
                <span className="tabular-nums">
                  {selectedSim.riskDelta?.sourceScore ?? '—'} → {selectedSim.riskDelta?.targetScore ?? '—'}
                </span>
              </p>
              <p>
                <strong>Simulated at:</strong> {formatDateTime(selectedSim.createdAt)} by{' '}
                {selectedSim.initiatedBy?.name}
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Simulated Verification Steps
              </h3>
              {(selectedSim.steps || []).map((step) => (
                <div
                  key={step.order}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-xs"
                >
                  {step.status === 'Passed' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {step.order}. {step.title}
                    </p>
                    <p className="text-slate-600 mt-0.5">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
