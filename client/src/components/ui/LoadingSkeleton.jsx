import { cn } from '../../utils/format.js';

export function LoadingSkeleton({ rows = 5, cards = 0, className }) {
  return (
    <div className={cn('animate-pulse space-y-4', className)} aria-busy="true" aria-label="Loading">
      {cards > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
              <div className="h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}
      {rows > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-4 bg-slate-200 rounded flex-1" />
              <div className="h-4 bg-slate-100 rounded w-24 hidden sm:block" />
              <div className="h-4 bg-slate-100 rounded w-20" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
