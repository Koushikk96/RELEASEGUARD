import { ShieldCheck, ShieldAlert, AlertTriangle, ShieldX } from 'lucide-react';
import { cn } from '../../utils/format.js';

const RISK_META = {
  LOW: {
    classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
    icon: ShieldCheck,
    label: 'LOW',
  },
  MEDIUM: {
    classes: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
    icon: AlertTriangle,
    label: 'MEDIUM',
  },
  HIGH: {
    classes: 'bg-orange-50 text-orange-800 ring-orange-200',
    dot: 'bg-orange-500',
    icon: ShieldAlert,
    label: 'HIGH',
  },
  CRITICAL: {
    classes: 'bg-rose-50 text-rose-700 ring-rose-300',
    dot: 'bg-rose-500',
    icon: ShieldX,
    label: 'CRITICAL',
  },
};

export function RiskBadge({ classification = 'LOW', score, showIcon = false, className }) {
  const key = String(classification || 'LOW').toUpperCase();
  const meta = RISK_META[key] || RISK_META.LOW;
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap tabular-nums',
        meta.classes,
        className
      )}
    >
      {showIcon ? (
        <Icon className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', meta.dot)} />
      )}
      <span>{meta.label}</span>
      {typeof score === 'number' && <span className="opacity-75">· {score}</span>}
    </span>
  );
}
