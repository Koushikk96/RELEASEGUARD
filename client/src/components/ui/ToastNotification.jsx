import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '../../utils/format.js';

const TOAST_STYLES = {
  success: {
    container: 'border-emerald-200 bg-white text-slate-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  error: {
    container: 'border-rose-200 bg-white text-slate-900',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
  },
  warning: {
    container: 'border-amber-200 bg-white text-slate-900',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  info: {
    container: 'border-indigo-200 bg-white text-slate-900',
    icon: Info,
    iconColor: 'text-indigo-600',
  },
};

export function ToastNotification({ toast, onDismiss }) {
  const meta = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = meta.icon;

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex items-start gap-3 w-full max-w-sm rounded-xl border p-3.5 shadow-lg transition-all',
        meta.container
      )}
    >
      <Icon className={cn('h-4.5 w-4.5 shrink-0 mt-0.5', meta.iconColor)} />
      <div className="flex-1 min-w-0">
        {toast.title && <p className="text-xs font-semibold text-slate-900">{toast.title}</p>}
        <p className="text-xs text-slate-600 mt-0.5 leading-snug">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-slate-700 p-0.5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((t) => (
        <ToastNotification key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
