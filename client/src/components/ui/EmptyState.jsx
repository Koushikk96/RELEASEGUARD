import { Inbox } from 'lucide-react';
import { cn } from '../../utils/format.js';

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-12 px-6 bg-white border border-dashed border-slate-300 rounded-xl',
        className
      )}
    >
      <div className="h-11 w-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-3.5">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-slate-500 max-w-md leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
