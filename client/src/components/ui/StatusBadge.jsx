import { cn } from '../../utils/format.js';

const STATUS_STYLES = {
  // Deployment lifecycle
  Pending: 'bg-slate-100 text-slate-700 ring-slate-300/70',
  Building: 'bg-blue-50 text-blue-700 ring-blue-200',
  Testing: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Staging: 'bg-violet-50 text-violet-700 ring-violet-200',
  Production: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 ring-rose-200',
  // Projects
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Maintenance: 'bg-amber-50 text-amber-700 ring-amber-200',
  Archived: 'bg-slate-100 text-slate-600 ring-slate-300/70',
  // Incidents
  Open: 'bg-rose-50 text-rose-700 ring-rose-200',
  Investigating: 'bg-amber-50 text-amber-700 ring-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 ring-slate-300/70',
  // Severity
  Low: 'bg-slate-100 text-slate-700 ring-slate-300/70',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  High: 'bg-orange-50 text-orange-700 ring-orange-200',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-300',
  // Rollback simulation
  Simulated: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  CompletedWithWarnings: 'bg-amber-50 text-amber-700 ring-amber-200',
  Passed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Warning: 'bg-amber-50 text-amber-700 ring-amber-200',
  // Env comparison
  MATCH: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  MISSING: 'bg-rose-50 text-rose-700 ring-rose-200',
  DRIFT: 'bg-amber-50 text-amber-700 ring-amber-200',
  // Readiness
  READY: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CAUTION: 'bg-amber-50 text-amber-700 ring-amber-200',
  BLOCKED: 'bg-rose-50 text-rose-700 ring-rose-200',
  // Roles
  Admin: 'bg-slate-900 text-white ring-slate-800',
  Developer: 'bg-blue-50 text-blue-700 ring-blue-200',
  Viewer: 'bg-slate-100 text-slate-600 ring-slate-300/70',
};

const LABEL_MAP = {
  CompletedWithWarnings: 'Simulated (Warnings)',
  MATCH: 'Consistent',
  MISSING: 'Missing Key',
  DRIFT: 'Config Drift',
};

export function StatusBadge({ status, label, size = 'sm', className }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-300/70';
  const text = label || LABEL_MAP[status] || status || 'Unknown';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        style,
        className
      )}
    >
      {text}
    </span>
  );
}
