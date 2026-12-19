import { cn } from '../../utils/format.js';

export function FilterBar({ children, className }) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs',
        className
      )}
    >
      {children}
    </div>
  );
}
