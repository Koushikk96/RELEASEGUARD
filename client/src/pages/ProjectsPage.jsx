import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderKanban, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { projectsApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { FilterBar } from '../components/ui/FilterBar.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { formatDate } from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  description: '',
  repositoryUrl: '',
  techStack: '',
  status: 'Active',
};

export function ProjectsPage() {
  const navigate = useNavigate();
  const { user, canWrite, isAdmin } = useAuth();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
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

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectsApi.list({
        page,
        limit: 12,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status ? { status } : {}),
      });
      setProjects(res.data?.projects || []);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (proj, e) => {
    e.stopPropagation();
    setEditing(proj);
    setForm({
      name: proj.name || '',
      description: proj.description || '',
      repositoryUrl: proj.repositoryUrl || '',
      techStack: (proj.techStack || []).join(', '),
      status: proj.status || 'Active',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.name.trim().length < 2) {
      setFormError('Project name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        repositoryUrl: form.repositoryUrl.trim(),
        techStack: form.techStack
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        status: form.status,
      };
      if (editing) {
        await projectsApi.update(editing._id, payload);
        toast.success(`Updated "${payload.name}".`);
      } else {
        await projectsApi.create(payload);
        toast.success(`Created project "${payload.name}".`);
      }
      setModalOpen(false);
      loadProjects();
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
      await projectsApi.remove(deleteTarget._id);
      toast.success(`Deleted project "${deleteTarget.name}".`);
      setDeleteTarget(null);
      loadProjects();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Project',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">{row.name}</span>
            {row.repositoryUrl && (
              <a
                href={row.repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-slate-400 hover:text-indigo-600"
                title="Open repository"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          {row.description && (
            <p className="text-xs text-slate-500 truncate max-w-[200px] mt-0.5">{row.description}</p>
          )}
        </div>
      ),
    },
    {
      key: 'techStack',
      label: 'Stack',
      render: (row) => (
        <div className="flex flex-wrap gap-1 max-w-[160px]">
          {(row.techStack || []).slice(0, 3).map((tech) => (
            <span
              key={tech}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
            >
              {tech}
            </span>
          ))}
          {(row.techStack || []).length > 3 && (
            <span className="text-[11px] text-slate-400">+{row.techStack.length - 3}</span>
          )}
        </div>
      ),
    },
    {
      key: 'owner',
      label: 'Owner',
      className: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (row) => <span className="text-xs text-slate-700">{row.owner?.name || '—'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'deployments',
      label: 'Deployments',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-xs font-medium text-slate-700">
          {row.stats?.totalDeployments ?? 0}
        </span>
      ),
    },
    {
      key: 'openIncidents',
      label: 'Open Inc.',
      align: 'right',
      render: (row) => (
        <span
          className={`tabular-nums text-xs font-semibold ${
            row.stats?.criticalIncidents > 0
              ? 'text-rose-600'
              : row.stats?.openIncidents > 0
                ? 'text-amber-600'
                : 'text-slate-500'
          }`}
        >
          {row.stats?.openIncidents ?? 0}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      label: 'Updated',
      className: 'hidden 2xl:table-cell',
      cellClassName: 'hidden 2xl:table-cell',
      render: (row) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatDate(row.updatedAt)}</span>,
    },
    ...(canWrite
      ? [
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (row) => {
              const canDelete = isAdmin || String(row.owner?._id || row.owner) === String(user?._id);
              return (
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={(e) => openEdit(row, e)}
                    aria-label={`Edit ${row.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(row);
                      }}
                      aria-label={`Delete ${row.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        description="Manage services, repositories, ownership, and team access."
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              New Project
            </button>
          )
        }
      />

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search projects or tech stack…" />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterBar>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProjects} />
      ) : (
        <DataTable
          columns={columns}
          data={projects}
          meta={meta}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/projects/${row._id}`)}
          emptyState={
            <EmptyState
              icon={FolderKanban}
              title={search || status ? 'No matching projects' : 'No projects yet'}
              description={
                search || status
                  ? 'Try adjusting your search or status filter.'
                  : 'Create a project to start tracking deployments, environments, and incidents.'
              }
              action={
                canWrite && !search && !status ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create Project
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
        title={editing ? 'Edit Project' : 'Create Project'}
        subtitle="Changes persist immediately to MongoDB and are logged in the audit trail."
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
              form="project-form"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </>
        }
      >
        <form id="project-form" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Billing Service API"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Concise overview of service responsibilities…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Repository URL</label>
            <input
              type="url"
              value={form.repositoryUrl}
              onChange={(e) => setForm((f) => ({ ...f, repositoryUrl: e.target.value }))}
              placeholder="https://github.com/org/repo"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tech stack (comma-separated)
              </label>
              <input
                type="text"
                value={form.techStack}
                onChange={(e) => setForm((f) => ({ ...f, techStack: e.target.value }))}
                placeholder="Node.js, Express, MongoDB"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete project?"
        description={`Deleting "${deleteTarget?.name}" permanently removes all associated deployments, environment configurations, incidents, and rollback simulations. This cannot be undone.`}
        confirmLabel="Delete Project"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
