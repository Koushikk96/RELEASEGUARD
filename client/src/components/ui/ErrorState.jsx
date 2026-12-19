import { AlertCircle, RefreshCw } from 'lucide-react';

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center text-center py-12 px-6 bg-white border border-rose-200 rounded-xl"
    >
      <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-3.5">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600 max-w-md">
        {message || 'Something went wrong while fetching this view. Please try again.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
