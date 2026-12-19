import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Gauge,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import { riskApi, projectsApi } from '../services/endpoints.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { MetricCard } from '../components/ui/MetricCard.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { RISK_COLORS } from '../utils/constants.js';
import { cn } from '../utils/format.js';

export function RiskAssessmentPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [portfolio, setPortfolio] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Interactive What-If deterministic calculator
  const [whatIf, setWhatIf] = useState({
    failedTests: false,
    missingEnv: false,
    criticalIncident: false,
    missingRollback: false,
    configDrift: false,
  });
  const [whatIfResult, setWhatIfResult] = useState(null);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [riskRes, projRes] = await Promise.all([
        riskApi.portfolio(projectId ? { projectId } : {}),
        projectsApi.list({ limit: 100 }),
      ]);
      const data = riskRes.data;
      setPortfolio(data);
      setProjects(projRes.data?.projects || []);
      if (data?.deployments?.length) {
        setSelectedId((prev) =>
          data.deployments.some((d) => d._id === prev) ? prev : data.deployments[0]._id
        );
      } else {
        setSelectedId('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  useEffect(() => {
    let active = true;
    riskApi
      .evaluate({
        environment: 'Production',
        testResults: { passed: 100, failed: whatIf.failedTests ? 2 : 0, skipped: 0 },
        hasRollbackPlan: !whatIf.missingRollback,
        missingRequiredEnvKeys: whatIf.missingEnv ? ['REQUIRED_KEY'] : [],
        driftingEnvKeys: whatIf.configDrift ? ['FEATURE_FLAG'] : [],
        unresolvedCriticalIncidents: whatIf.criticalIncident ? 1 : 0,
      })
      .then((res) => {
        if (active) setWhatIfResult(res.data?.risk);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [whatIf]);

  if (loading && !portfolio) {
    return (
      <div>
        <PageHeader title="Risk Assessment" description="Deterministic, explainable deployment risk scoring." />
        <LoadingSkeleton cards={4} rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Risk Assessment" description="Deterministic, explainable deployment risk scoring." />
        <ErrorState message={error} onRetry={loadPortfolio} />
      </div>
    );
  }

  const summary = portfolio?.summary || {};
  const distribution = portfolio?.distribution || [];
  const deployments = portfolio?.deployments || [];
  const selected = deployments.find((d) => d._id === selectedId) || deployments[0] || null;
  const risk = selected?.risk;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk Assessment"
        description="Transparent 0–100 deterministic scoring engine evaluating failed tests, required env vars, critical incidents, rollback plans, and configuration drift."
        actions={
          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Average Risk Score"
          value={`${summary.averageScore ?? 0} / 100`}
          subtitle={`${summary.totalEvaluated ?? 0} deployments evaluated`}
          icon={Gauge}
          tone="indigo"
        />
        <MetricCard
          title="Ready to Deploy"
          value={summary.readyCount ?? 0}
          subtitle="LOW risk (0–24)"
          icon={CheckCircle2}
          tone="emerald"
        />
        <MetricCard
          title="Proceed with Caution"
          value={summary.cautionCount ?? 0}
          subtitle="MEDIUM risk (25–49)"
          icon={AlertTriangle}
          tone="amber"
        />
        <MetricCard
          title="Blocked / High Risk"
          value={summary.blockedCount ?? 0}
          subtitle="HIGH or CRITICAL (50–100)"
          icon={ShieldAlert}
          tone="rose"
        />
      </div>

      {deployments.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No deployments to assess"
          description="Create a deployment on any project to view its deterministic risk breakdown and actionable recommendations."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Selected deployment deep dive */}
          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Deployment Risk Breakdown</h2>
                <p className="text-xs text-slate-500">Select a release to inspect every contributing factor</p>
              </div>
              <select
                aria-label="Select deployment"
                value={selected?._id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 max-w-xs"
              >
                {deployments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.project?.name} · {d.version} ({d.environment}) — {d.risk?.score}
                  </option>
                ))}
              </select>
            </div>

            {selected && risk && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center gap-6 bg-slate-50 border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center gap-4">
                    <div
                      className={cn(
                        'h-20 w-20 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 tabular-nums',
                        risk.classification === 'CRITICAL'
                          ? 'border-rose-500 bg-rose-50 text-rose-700'
                          : risk.classification === 'HIGH'
                            ? 'border-orange-500 bg-orange-50 text-orange-700'
                            : risk.classification === 'MEDIUM'
                              ? 'border-amber-500 bg-amber-50 text-amber-800'
                              : 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      )}
                    >
                      <span className="text-2xl font-bold leading-none">{risk.score}</span>
                      <span className="text-[10px] font-medium opacity-75 mt-1">/ 100</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <RiskBadge classification={risk.classification} showIcon />
                        <StatusBadge status={risk.readiness} size="xs" />
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1.5">
                        {selected.project?.name}{' '}
                        <span className="font-mono text-indigo-700">{selected.version}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {selected.environment} · Lifecycle: {selected.status}
                      </p>
                    </div>
                  </div>
                  <div className="sm:ml-auto">
                    <button
                      type="button"
                      onClick={() => navigate(`/deployments/${selected._id}`)}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Open Deployment
                    </button>
                  </div>
                </div>

                {/* All 5 checks transparency */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                    Scoring Rule Evaluation
                  </h3>
                  <div className="space-y-2">
                    {(risk.checks || []).map((check) => {
                      const detail = (risk.factors || []).find((f) => f.code === check.code);
                      return (
                        <div
                          key={check.code}
                          className={cn(
                            'rounded-lg border p-3.5 flex items-start justify-between gap-3',
                            check.passed
                              ? 'border-emerald-200/80 bg-emerald-50/40'
                              : 'border-rose-200 bg-rose-50/40'
                          )}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {check.passed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                {detail ? detail.label : check.label}
                              </p>
                              {detail && (
                                <p className="text-xs text-slate-600 mt-0.5">{detail.description}</p>
                              )}
                            </div>
                          </div>
                          <span
                            className={cn(
                              'rounded px-2 py-0.5 text-xs font-semibold tabular-nums shrink-0',
                              check.passed
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            )}
                          >
                            +{check.points}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recommendations */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                    Actionable Recommendations
                  </h3>
                  {(risk.recommendations || []).length === 0 ? (
                    <p className="text-xs text-emerald-700 font-medium">
                      Release satisfies all deterministic guardrails and is ready for promotion.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700">
                      {risk.recommendations.map((rec, i) => (
                        <li key={i} className="leading-relaxed">
                          {rec}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right column: distribution chart + interactive simulator */}
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">Risk Distribution</h2>
              <p className="text-xs text-slate-500 mb-4">Count of deployments per band</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distribution} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="level" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Bar dataKey="count" name="Deployments" radius={[6, 6, 0, 0]}>
                      {distribution.map((entry) => (
                        <Cell key={entry.level} fill={RISK_COLORS[entry.level] || '#64748b'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3.5">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">What-If Risk Calculator</h2>
              </div>
              <p className="text-xs text-slate-500">
                Toggle factors to verify exact deterministic scoring via the backend engine.
              </p>
              <div className="space-y-2 text-xs">
                {[
                  ['failedTests', 'Failed test suite', '+25'],
                  ['missingEnv', 'Missing required env vars', '+20'],
                  ['criticalIncident', 'Unresolved critical incident', '+25'],
                  ['missingRollback', 'Missing rollback plan', '+15'],
                  ['configDrift', 'Env config inconsistency', '+15'],
                ].map(([key, label, pts]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 cursor-pointer hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <input
                        type="checkbox"
                        checked={whatIf[key]}
                        onChange={(e) => setWhatIf((w) => ({ ...w, [key]: e.target.checked }))}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                      />
                      {label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{pts}</span>
                  </label>
                ))}
              </div>
              {whatIfResult && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">Calculated score</span>
                  <RiskBadge classification={whatIfResult.classification} score={whatIfResult.score} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ranked table */}
      {deployments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">All Deployments Ranked by Risk</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Project</th>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Env</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Readiness</th>
                  <th className="px-4 py-2.5">Factors</th>
                  <th className="px-5 py-2.5 text-right">Risk Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deployments.map((d) => (
                  <tr
                    key={d._id}
                    onClick={() => setSelectedId(d._id)}
                    className={cn(
                      'cursor-pointer hover:bg-indigo-50/30',
                      selected?._id === d._id && 'bg-indigo-50/50'
                    )}
                  >
                    <td className="px-5 py-3 font-medium text-slate-900">{d.project?.name}</td>
                    <td className="px-4 py-3 font-mono text-indigo-700">{d.version}</td>
                    <td className="px-4 py-3 text-slate-600">{d.environment}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.status} size="xs" />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.risk?.readiness} size="xs" />
                    </td>
                    <td className="px-4 py-3 text-slate-600 tabular-nums">
                      {d.risk?.factors?.length || 0} active
                    </td>
                    <td className="px-5 py-3 text-right">
                      <RiskBadge classification={d.risk?.classification} score={d.risk?.score} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
