import { useState, useEffect, useCallback } from 'react';
import { ScrollText } from 'lucide-react';
import { auditApi, projectsApi } from '../services/endpoints.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { FilterBar } from '../components/ui/FilterBar.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { AUDIT_ACTIONS } from '../utils/constants.js';
import { formatDateTime, humanizeAction } from '../utils/format.js';

const ENTITY_TYPES = ['User', 'Auth', 'Project', 'Deployment', 'EnvironmentConfig', 'Incident', 'RollbackSimulation'];

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [projectId, setProjectId] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [logRes, projRes] = await Promise.all([
        auditApi.list({
          page,
          limit: 20,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(action ? { action } : {}),
          ...(entityType ? { entityType } : {}),
          ...(projectId ? { projectId } : {}),
        }),
        projectsApi.list({ limit: 100 }),
      ]);
      setLogs(logRes.data?.logs || []);
      setMeta(logRes.meta || null);
      setProjects(projRes.data?.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, action, entityType, projectId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, action, entityType, projectId]);

  const columns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 whitespace-nowrap">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      label: 'Actor',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-900">{row.actorName || 'System'}</p>
          <p className="text-[11px] text-slate-500">{row.actorEmail || row.actorRole || '—'}</p>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <span className="inline-flex rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-800 whitespace-nowrap">
          {humanizeAction(row.action)}
        </span>
      ),
    },
    {
      key: 'entity',
      label: 'Entity',
      render: (row) => (
        <div className="text-xs">
          <span className="font-medium text-slate-700">{row.entityType}</span>
          {row.project?.name && <p className="text-[11px] text-slate-500">{row.project.name}</p>}
        </div>
      ),
    },
    {
      key: 'summary',
      label: 'Summary',
      render: (row) => <span className="text-xs text-slate-700 line-clamp-2 max-w-md">{row.summary}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Immutable security and operational event stream. Passwords, tokens, and secret values are never recorded."
      />

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search actor, summary, entity ID…" />
        <select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All actions</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {humanizeAction(a)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by entity type"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All entities</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by project"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </FilterBar>

      {loading ? (
        <LoadingSkeleton rows={7} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadLogs} />
      ) : (
        <DataTable
          columns={columns}
          data={logs}
          meta={meta}
          onPageChange={setPage}
          onRowClick={(row) => setSelected(row)}
          emptyState={
            <EmptyState
              icon={ScrollText}
              title="No audit events found"
              description="Try clearing your filters or perform actions in projects, deployments, or incidents."
            />
          }
        />
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Audit Event Details"
        subtitle="Immutable record — sensitive values are automatically redacted."
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div>
                <p className="text-slate-500">Action</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.action}</p>
              </div>
              <div>
                <p className="text-slate-500">Timestamp</p>
                <p className="font-mono text-slate-900 mt-0.5">{formatDateTime(selected.createdAt)}</p>
              </div>
              <div>
                <p className="text-slate-500">Actor</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.actorName || 'System'}</p>
                <p className="text-slate-500">{selected.actorEmail}</p>
              </div>
              <div>
                <p className="text-slate-500">Entity</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.entityType}</p>
                <p className="font-mono text-slate-500 truncate">{selected.entityId || '—'}</p>
              </div>
            </div>
            <div>
              <p className="font-medium text-slate-700 mb-1">Summary</p>
              <p className="text-slate-600">{selected.summary}</p>
            </div>
            <div>
              <p className="font-medium text-slate-700 mb-1">Sanitized Metadata</p>
              <pre className="rounded-lg bg-slate-950 text-slate-100 p-3.5 font-mono text-[11px] overflow-x-auto">
                {JSON.stringify(selected.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
