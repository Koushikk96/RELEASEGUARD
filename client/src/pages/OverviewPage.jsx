import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  FolderKanban,
  Rocket,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  Gauge,
  TrendingUp,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { dashboardApi, projectsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { MetricCard } from '../components/ui/MetricCard.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { RISK_COLORS, SEVERITY_COLORS } from '../utils/constants.js';
import { formatRelativeTime, formatShortDate } from '../utils/format.js';

const OUTCOME_COLORS = {
  Successful: '#10b981',
  Failed: '#ef4444',
  'In Progress': '#6366f1',
};

export function OverviewPage() {
  const navigate = useNavigate();
  const { canWrite } = useAuth();

  const [range, setRange] = useState('30d');
  const [projectId, setProjectId] = useState('');
  const [projects, setProjects] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, projectsRes] = await Promise.all([
        dashboardApi.summary({ range, ...(projectId ? { projectId } : {}) }),
        projectsApi.list({ limit: 100 }),
      ]);
      setData(summaryRes.data || null);
      setProjects(projectsRes.data?.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, projectId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading && !data) {
    return (
      <div>
        <PageHeader title="Overview" description="Real-time deployment reliability and risk telemetry." />
        <LoadingSkeleton cards={4} rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Overview" description="Real-time deployment reliability and risk telemetry." />
        <ErrorState message={error} onRetry={fetchDashboard} />
      </div>
    );
  }

  const m = data?.metrics || {};
  const charts = data?.charts || {};
  const activityData = (charts.deploymentActivityOverTime || []).map((d) => ({
    ...d,
    label: formatShortDate(d.date),
  }));
  const outcomeData = (charts.successVsFailed || []).filter((d) => d.value > 0);
  const riskData = charts.riskDistribution || [];
  const incidentData = charts.incidentsBySeverity || [];
  const envData = charts.deploymentsByEnvironment || [];
  const hasDeployments = (m.totalDeployments || 0) > 0;
  const hasIncidents = incidentData.some((i) => i.count > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Deploy with confidence — live metrics derived directly from your projects, deployments, incidents, and risk engine."
        actions={
          <>
            <select
              aria-label="Filter by project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            {canWrite && (
              <button
                type="button"
                onClick={() => navigate('/deployments')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                New Deployment
              </button>
            )}
          </>
        }
      />

      {/* Empty workspace state */}
      {m.totalProjects === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Welcome to RELEASEGUARD"
          description="No projects have been created yet. Create your first project to track deployments, compare environment variables, monitor incidents, and run deterministic risk assessments."
          action={
            canWrite ? (
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create your first project
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* Metric cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Projects"
              value={m.totalProjects ?? 0}
              subtitle="Tracked services & apps"
              icon={FolderKanban}
              tone="slate"
              onClick={() => navigate('/projects')}
            />
            <MetricCard
              title="Total Deployments"
              value={m.totalDeployments ?? 0}
              subtitle={`${m.inProgressDeployments ?? 0} in progress`}
              icon={Rocket}
              tone="indigo"
              onClick={() => navigate('/deployments')}
            />
            <MetricCard
              title="Successful Deployments"
              value={m.successfulDeployments ?? 0}
              subtitle="Reached Production"
              icon={CheckCircle2}
              tone="emerald"
              onClick={() => navigate('/deployments?status=Production')}
            />
            <MetricCard
              title="Failed Deployments"
              value={m.failedDeployments ?? 0}
              subtitle="Halted in pipeline"
              icon={XCircle}
              tone="rose"
              onClick={() => navigate('/deployments?status=Failed')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MetricCard
              title="Active Incidents"
              value={m.activeIncidents ?? 0}
              subtitle={`${m.criticalIncidents ?? 0} critical unresolved`}
              icon={AlertOctagon}
              tone={m.criticalIncidents > 0 ? 'rose' : 'amber'}
              onClick={() => navigate('/incidents')}
            />
            <MetricCard
              title="Average Risk Score"
              value={`${m.averageRiskScore ?? 0} / 100`}
              subtitle="Deterministic portfolio average"
              icon={Gauge}
              tone={
                m.averageRiskScore >= 75
                  ? 'rose'
                  : m.averageRiskScore >= 50
                    ? 'amber'
                    : m.averageRiskScore >= 25
                      ? 'blue'
                      : 'emerald'
              }
              onClick={() => navigate('/risk-assessment')}
            />
            <MetricCard
              title="Deployment Success Rate"
              value={m.deploymentSuccessRate !== null && m.deploymentSuccessRate !== undefined ? `${m.deploymentSuccessRate}%` : '—'}
              subtitle={
                m.deploymentSuccessRate === null
                  ? 'No completed deployments yet'
                  : 'Production / completed runs'
              }
              icon={TrendingUp}
              tone="emerald"
            />
          </div>

          {/* Primary Charts row */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Deployment Activity Over Time</h2>
                  <p className="text-xs text-slate-500">Daily breakdown by release outcome</p>
                </div>
              </div>
              {activityData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No deployments recorded in this time window.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={activityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="rgSuccess" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="rgTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area type="monotone" dataKey="total" name="Total" stroke="#4f46e5" strokeWidth={2} fill="url(#rgTotal)" />
                      <Area type="monotone" dataKey="successful" name="Successful" stroke="#10b981" strokeWidth={2} fill="url(#rgSuccess)" />
                      <Area type="monotone" dataKey="failed" name="Failed" stroke="#ef4444" strokeWidth={2} fill="none" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Successful vs Failed</h2>
                <p className="text-xs text-slate-500">Release outcomes in range</p>
              </div>
              {outcomeData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No deployment outcomes recorded yet.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={outcomeData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={86}
                        paddingAngle={3}
                      >
                        {outcomeData.map((entry) => (
                          <Cell key={entry.name} fill={OUTCOME_COLORS[entry.name] || '#64748b'} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Secondary Charts row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">Risk Distribution</h2>
              <p className="text-xs text-slate-500 mb-4">Deployments by risk classification</p>
              {!hasDeployments ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  No deployments evaluated yet.
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={riskData} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="level" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar dataKey="count" name="Deployments" radius={[6, 6, 0, 0]}>
                        {riskData.map((entry) => (
                          <Cell key={entry.level} fill={RISK_COLORS[entry.level] || '#64748b'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">Incidents by Severity</h2>
              <p className="text-xs text-slate-500 mb-4">All recorded incidents across scope</p>
              {!hasIncidents ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  No incidents recorded.
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={incidentData} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="severity" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar dataKey="count" name="Total" radius={[6, 6, 0, 0]}>
                        {incidentData.map((entry) => (
                          <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || '#64748b'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">Deployments by Environment</h2>
              <p className="text-xs text-slate-500 mb-4">Activity across Dev, Staging &amp; Prod</p>
              {!hasDeployments ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  No environment activity yet.
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={envData} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="environment" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="successful" stackId="a" name="Success" fill="#10b981" />
                      <Bar dataKey="inProgress" stackId="a" name="Active" fill="#6366f1" />
                      <Bar dataKey="failed" stackId="a" name="Failed" fill="#ef4444" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Operational feeds */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* High-risk deployments */}
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">High-Risk Deployments</h2>
                  <p className="text-xs text-slate-500">Releases scored HIGH or CRITICAL</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/risk-assessment')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  Assessment <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              {!(data.highRiskDeployments || []).length ? (
                <p className="px-5 py-8 text-xs text-slate-500 text-center">
                  No high-risk deployments detected in this window.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.highRiskDeployments.map((dep) => (
                    <button
                      key={dep._id}
                      type="button"
                      onClick={() => navigate(`/deployments/${dep._id}`)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {dep.project?.name || 'Project'}{' '}
                          <span className="font-mono text-xs text-slate-500">{dep.version}</span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {dep.environment} · {dep.risk?.factors?.length || 0} active risk factor
                          {dep.risk?.factors?.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={dep.status} size="xs" />
                        <RiskBadge classification={dep.risk?.classification} score={dep.risk?.score} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recent incidents */}
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Recent Incidents</h2>
                  <p className="text-xs text-slate-500">Latest reliability events</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/incidents')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              {!(data.recentIncidents || []).length ? (
                <p className="px-5 py-8 text-xs text-slate-500 text-center">
                  No incidents reported yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentIncidents.map((inc) => (
                    <button
                      key={inc._id}
                      type="button"
                      onClick={() => navigate('/incidents')}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{inc.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {inc.project?.name || 'Project'} · {formatRelativeTime(inc.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={inc.severity} size="xs" />
                        <StatusBadge status={inc.status} size="xs" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent deployments & Project overview */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Recent Deployments</h2>
                <button
                  type="button"
                  onClick={() => navigate('/deployments')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              {!(data.recentDeployments || []).length ? (
                <p className="px-5 py-8 text-xs text-slate-500 text-center">
                  No deployments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentDeployments.map((dep) => (
                    <button
                      key={dep._id}
                      type="button"
                      onClick={() => navigate(`/deployments/${dep._id}`)}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          <span className="font-mono text-xs mr-1.5 text-indigo-600">{dep.version}</span>
                          {dep.project?.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {dep.environment} · {formatRelativeTime(dep.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={dep.status} size="xs" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Project Overview</h2>
                <button
                  type="button"
                  onClick={() => navigate('/projects')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  Manage <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-2.5 font-semibold">Project</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Deploys</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Open Inc.</th>
                      <th className="px-5 py-2.5 font-semibold text-right">Avg Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.projectOverview || []).map((proj) => (
                      <tr
                        key={proj._id}
                        onClick={() => navigate(`/projects/${proj._id}`)}
                        className="hover:bg-indigo-50/30 cursor-pointer"
                      >
                        <td className="px-5 py-3 font-medium text-slate-900">{proj.name}</td>
                        <td className="px-3 py-3">
                          <StatusBadge status={proj.status} size="xs" />
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                          {proj.deploymentCount}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                          {proj.openIncidents}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums font-semibold text-slate-800">
                          {proj.averageRiskScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
