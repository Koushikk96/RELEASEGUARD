import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Terminal,
  ShieldAlert,
  RotateCcw,
  Trash2,
  Send,
} from 'lucide-react';
import { deploymentsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { DEPLOYMENT_PIPELINE_STAGES } from '../utils/constants.js';
import { formatDateTime, shortHash, cn } from '../utils/format.js';

export function DeploymentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const toast = useToast();

  const [deployment, setDeployment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [transitionNote, setTransitionNote] = useState('');
  const [transitioning, setTransitioning] = useState(false);

  const [logMessage, setLogMessage] = useState('');
  const [logLevel, setLogLevel] = useState('info');
  const [addingLog, setAddingLog] = useState(false);

  const [editRollback, setEditRollback] = useState(false);
  const [rollbackNotes, setRollbackNotes] = useState('');
  const [testPassed, setTestPassed] = useState(0);
  const [testFailed, setTestFailed] = useState(0);
  const [savingMeta, setSavingMeta] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await deploymentsApi.get(id);
      const dep = res.data?.deployment;
      setDeployment(dep);
      setEditRollback(Boolean(dep.hasRollbackPlan));
      setRollbackNotes(dep.rollbackPlanNotes || '');
      setTestPassed(dep.testResults?.passed || 0);
      setTestFailed(dep.testResults?.failed || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTransition = async (targetStatus) => {
    setTransitioning(true);
    try {
      const res = await deploymentsApi.transition(id, {
        targetStatus,
        note: transitionNote.trim() || undefined,
      });
      setDeployment(res.data.deployment);
      setTransitionNote('');
      toast.success(`Deployment transitioned to ${targetStatus}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTransitioning(false);
    }
  };

  const handleAddLog = async (e) => {
    e.preventDefault();
    if (!logMessage.trim()) return;
    setAddingLog(true);
    try {
      await deploymentsApi.appendLog(id, {
        level: logLevel,
        stage: deployment.status,
        message: logMessage.trim(),
      });
      setLogMessage('');
      toast.success('Build log appended.');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingLog(false);
    }
  };

  const handleSaveReadiness = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const res = await deploymentsApi.update(id, {
        hasRollbackPlan: editRollback,
        rollbackPlanNotes: rollbackNotes.trim(),
        testResults: {
          passed: Number(testPassed) || 0,
          failed: Number(testFailed) || 0,
          skipped: deployment.testResults?.skipped || 0,
        },
      });
      setDeployment(res.data.deployment);
      toast.success('Readiness details updated and risk recalculated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deploymentsApi.remove(id);
      toast.success('Deployment deleted.');
      navigate('/deployments');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSkeleton cards={3} rows={6} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!deployment) return null;

  const allowed = deployment.allowedTransitions || [];
  const nextStage = allowed.find((s) => s !== 'Failed');
  const canFail = allowed.includes('Failed');
  const currentStageIdx = DEPLOYMENT_PIPELINE_STAGES.indexOf(deployment.status);
  const risk = deployment.risk || {};

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/deployments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Deployments
        </Link>
        <PageHeader
          title={
            <span className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono">{deployment.version}</span>
              <span className="text-slate-400 font-normal">·</span>
              <span>{deployment.project?.name}</span>
            </span>
          }
          badge={
            <div className="flex items-center gap-2">
              <StatusBadge status={deployment.status} />
              <RiskBadge classification={risk.classification} score={risk.score} showIcon />
            </div>
          }
          description={`${deployment.environment} environment · branch ${deployment.branch} @ ${shortHash(deployment.commitHash)} · triggered by ${deployment.triggeredBy?.name || 'Unknown'}`}
          actions={
            <>
              <button
                type="button"
                onClick={() =>
                  navigate(`/rollbacks?projectId=${deployment.project?._id}&deploymentId=${deployment._id}`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Simulate Rollback
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </>
          }
        />
      </div>

      {/* Pipeline stepper */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Deployment Lifecycle Pipeline</h2>
          {deployment.completedAt && (
            <span className="text-xs text-slate-500">
              Completed {formatDateTime(deployment.completedAt)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {DEPLOYMENT_PIPELINE_STAGES.map((stage, idx) => {
            const isFailed = deployment.status === 'Failed';
            const completed =
              !isFailed && (deployment.status === 'Production' || idx < currentStageIdx);
            const active = !isFailed && idx === currentStageIdx;
            const visitedBeforeFail =
              isFailed && deployment.history?.some((h) => h.toStatus === stage);

            return (
              <div key={stage} className="flex items-center gap-2 shrink-0 flex-1 min-w-[110px]">
                <div
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 w-full text-xs font-medium transition-colors',
                    completed && 'border-emerald-200 bg-emerald-50 text-emerald-800',
                    active && 'border-indigo-400 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-300',
                    visitedBeforeFail && 'border-slate-300 bg-slate-100 text-slate-700',
                    !completed && !active && !visitedBeforeFail && 'border-slate-200 bg-white text-slate-400'
                  )}
                >
                  {completed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-current shrink-0" />
                  )}
                  <span>{stage}</span>
                </div>
                {idx < DEPLOYMENT_PIPELINE_STAGES.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                )}
              </div>
            );
          })}
          {deployment.status === 'Failed' && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 px-3 py-2 text-xs font-semibold shrink-0">
              <XCircle className="h-3.5 w-3.5 text-rose-600" />
              Failed
            </div>
          )}
        </div>

        {/* Lifecycle transition actions */}
        {canWrite && allowed.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={transitionNote}
              onChange={(e) => setTransitionNote(e.target.value)}
              placeholder="Optional transition note (recorded in history & audit log)…"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <div className="flex items-center gap-2 shrink-0">
              {nextStage && (
                <button
                  type="button"
                  disabled={transitioning}
                  onClick={() => handleTransition(nextStage)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  Advance to {nextStage}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {canFail && (
                <button
                  type="button"
                  disabled={transitioning}
                  onClick={() => handleTransition('Failed')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Mark Failed
                </button>
              )}
            </div>
          </div>
        )}
        {allowed.length === 0 && (
          <p className="mt-3 text-xs text-slate-500">
            This deployment is in a terminal state (<strong>{deployment.status}</strong>). No
            further lifecycle transitions are permitted.
          </p>
        )}
      </div>

      {/* Risk & Readiness grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Explainable risk breakdown */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4.5 w-4.5 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Explainable Risk Assessment</h2>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={risk.readiness} size="xs" />
              <RiskBadge classification={risk.classification} score={risk.score} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-600">Composite Risk Score</span>
              <span className="tabular-nums text-slate-900">{risk.score ?? 0} / 100</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  risk.score >= 75
                    ? 'bg-rose-500'
                    : risk.score >= 50
                      ? 'bg-orange-500'
                      : risk.score >= 25
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                )}
                style={{ width: `${Math.min(100, risk.score || 0)}%` }}
              />
            </div>
          </div>

          {(risk.factors || []).length === 0 ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 font-medium">
              All 5 deterministic checks passed. No active risk factors detected for this deployment.
            </div>
          ) : (
            <div className="space-y-2.5">
              {risk.factors.map((f) => (
                <div
                  key={f.code}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{f.label}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{f.description}</p>
                    <p className="text-[11px] text-indigo-700 mt-1.5 font-medium">
                      Recommendation: {f.recommendation}
                    </p>
                  </div>
                  <span className="rounded-md bg-rose-100 text-rose-700 px-2 py-0.5 text-xs font-semibold tabular-nums shrink-0">
                    +{f.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Readiness editor */}
        <form
          onSubmit={handleSaveReadiness}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Readiness Inputs</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tests Passed</label>
              <input
                type="number"
                min="0"
                disabled={!canWrite}
                value={testPassed}
                onChange={(e) => setTestPassed(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tests Failed</label>
              <input
                type="number"
                min="0"
                disabled={!canWrite}
                value={testFailed}
                onChange={(e) => setTestFailed(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums disabled:bg-slate-50"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={editRollback}
              onChange={(e) => setEditRollback(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Rollback plan available
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rollback notes</label>
            <textarea
              rows={3}
              disabled={!canWrite}
              value={rollbackNotes}
              onChange={(e) => setRollbackNotes(e.target.value)}
              placeholder="Document fallback steps…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50"
            />
          </div>

          {canWrite && (
            <button
              type="submit"
              disabled={savingMeta}
              className="w-full rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingMeta ? 'Updating…' : 'Save & Recalculate Risk'}
            </button>
          )}
        </form>
      </div>

      {/* Build Logs & Transition History */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-slate-950 text-slate-200 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Terminal className="h-3.5 w-3.5 text-indigo-400" />
              Build &amp; Stage Logs
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {deployment.buildLogs?.length || 0} lines
            </span>
          </div>
          <div className="p-4 font-mono text-xs space-y-1.5 max-h-80 overflow-y-auto flex-1">
            {(deployment.buildLogs || []).length === 0 ? (
              <p className="text-slate-500">No logs recorded yet.</p>
            ) : (
              deployment.buildLogs.map((log, i) => (
                <div key={i} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="text-slate-500 shrink-0 tabular-nums">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={cn(
                      'uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0',
                      log.level === 'error'
                        ? 'bg-rose-500/20 text-rose-300'
                        : log.level === 'warn'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-indigo-300'
                    )}
                  >
                    {log.stage}
                  </span>
                  <span className={log.level === 'error' ? 'text-rose-200' : 'text-slate-200'}>
                    {log.message}
                  </span>
                </div>
              ))
            )}
          </div>
          {canWrite && (
            <form onSubmit={handleAddLog} className="p-3 border-t border-slate-800 flex gap-2 bg-slate-900">
              <select
                value={logLevel}
                onChange={(e) => setLogLevel(e.target.value)}
                aria-label="Log level"
                className="rounded-md bg-slate-800 border border-slate-700 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="info">info</option>
                <option value="warn">warn</option>
                <option value="error">error</option>
              </select>
              <input
                type="text"
                value={logMessage}
                onChange={(e) => setLogMessage(e.target.value)}
                placeholder="Append pipeline log line…"
                className="flex-1 rounded-md bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={addingLog || !logMessage.trim()}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                Log
              </button>
            </form>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Transition History</h2>
          <ol className="space-y-3">
            {(deployment.history || []).map((h, i) => (
              <li key={i} className="flex items-start gap-3 text-xs">
                <div className="h-2 w-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : `Created (${h.toStatus})`}
                  </p>
                  {h.note && <p className="text-slate-600 mt-0.5">{h.note}</p>}
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {h.changedBy?.name || 'System'} · {formatDateTime(h.timestamp)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmDelete}
        title="Delete deployment?"
        description={`Remove deployment ${deployment.version} (${deployment.environment}) permanently? This action is recorded in audit logs.`}
        confirmLabel="Delete Deployment"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
