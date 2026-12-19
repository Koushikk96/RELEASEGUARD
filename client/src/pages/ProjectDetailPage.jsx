import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  GitCompareArrows,
  Rocket,
  AlertOctagon,
  UserPlus,
  Trash2,
} from 'lucide-react';
import { projectsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatDate, formatRelativeTime, shortHash } from '../utils/format.js';

export function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectsApi.get(id);
      setProject(res.data?.project);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const canManageMembers =
    project && (isAdmin || String(project.owner?._id || project.owner) === String(user?._id));

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberEmail.trim()) return;
    setAddingMember(true);
    try {
      await projectsApi.addMember(id, { email: memberEmail.trim() });
      toast.success('Team member added to project.');
      setMemberEmail('');
      loadProject();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (memberId) => {
    try {
      await projectsApi.removeMember(id, memberId);
      toast.success('Team member removed.');
      loadProject();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <LoadingSkeleton cards={3} rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadProject} />;
  if (!project) return null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <PageHeader
          title={project.name}
          badge={<StatusBadge status={project.status} />}
          description={project.description || 'No description provided.'}
          actions={
            <>
              {project.repositoryUrl && (
                <a
                  href={project.repositoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Repository <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => navigate(`/environments?projectId=${project._id}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Compare Envs
              </button>
              <button
                type="button"
                onClick={() => navigate(`/deployments?projectId=${project._id}`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Rocket className="h-3.5 w-3.5" />
                Deployments
              </button>
            </>
          }
        />
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider font-medium text-slate-500">Owner</p>
          <p className="text-sm font-semibold text-slate-900 mt-1">{project.owner?.name}</p>
          <p className="text-xs text-slate-500">{project.owner?.email}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider font-medium text-slate-500">Deployments</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {project.stats?.totalDeployments ?? 0}
          </p>
          <p className="text-xs text-slate-500">Created {formatDate(project.createdAt)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider font-medium text-slate-500">Open Incidents</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {project.stats?.openIncidents ?? 0}
          </p>
          <p className="text-xs text-slate-500">{project.stats?.rollbackCount ?? 0} rollback sims</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider font-medium text-slate-500">Tech Stack</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(project.techStack || []).length ? (
              project.techStack.map((t) => (
                <span key={t} className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {t}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">Not specified</span>
            )}
          </div>
        </div>
      </div>

      {/* Associated deployments & incidents */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Rocket className="h-4 w-4 text-indigo-600" />
              Recent Deployments
            </h2>
            <span className="text-xs text-slate-500">{project.deployments?.length || 0} shown</span>
          </div>
          {!project.deployments?.length ? (
            <p className="px-5 py-8 text-xs text-slate-500 text-center">No deployments for this project yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {project.deployments.map((d) => (
                <button
                  key={d._id}
                  type="button"
                  onClick={() => navigate(`/deployments/${d._id}`)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs text-indigo-600 mr-2">{d.version}</span>
                      {d.environment}
                    </p>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {d.branch}@{shortHash(d.commitHash)} · {formatRelativeTime(d.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={d.status} size="xs" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-rose-600" />
              Associated Incidents
            </h2>
            <span className="text-xs text-slate-500">{project.incidents?.length || 0} shown</span>
          </div>
          {!project.incidents?.length ? (
            <p className="px-5 py-8 text-xs text-slate-500 text-center">No incidents recorded for this project.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {project.incidents.map((inc) => (
                <div
                  key={inc._id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{inc.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inc.deployment?.version ? `Linked: ${inc.deployment.version} · ` : ''}
                      {formatRelativeTime(inc.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={inc.severity} size="xs" />
                    <StatusBadge status={inc.status} size="xs" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Team Members */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Team Access</h2>
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800">
            {project.owner?.name} <span className="text-slate-500">(Owner)</span>
          </span>
          {(project.members || []).map((m) => (
            <span
              key={m.user?._id}
              className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800"
            >
              {m.user?.name} ({m.user?.role})
              {canManageMembers && (
                <button
                  type="button"
                  onClick={() => handleRemoveMember(m.user._id)}
                  aria-label={`Remove ${m.user?.name}`}
                  className="text-indigo-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>

        {canManageMembers && (
          <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-2.5 max-w-md">
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <button
              type="submit"
              disabled={addingMember}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {addingMember ? 'Adding…' : 'Add Member'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
