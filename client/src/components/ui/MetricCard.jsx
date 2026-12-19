import { cn } from '../../utils/format.js';

export function MetricCard({ title, value, subtitle, icon: Icon, tone = 'slate', trend, onClick }) {
  const toneStyles = {
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  };

  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full text-left bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs transition-all duration-150',
        onClick && 'hover:border-indigo-300 hover:shadow-sm'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={cn(
              'h-9 w-9 rounded-lg flex items-center justify-center shrink-0',
              toneStyles[tone] || toneStyles.slate
            )}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">{subtitle}</span>
          {trend && <span className="font-medium text-slate-700 shrink-0">{trend}</span>}
        </div>
      )}
    </Component>
  );
}
