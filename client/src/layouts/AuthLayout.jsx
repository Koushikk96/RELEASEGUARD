import { Shield, ShieldCheck, GitCompareArrows, RotateCcw } from 'lucide-react';

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] bg-slate-900 text-slate-100 flex-col justify-between p-12 border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-white">
                RELEASEGUARD
              </span>
              <span className="block text-[11px] uppercase tracking-widest text-slate-400">
                Reliability Operations
              </span>
            </div>
          </div>

          <h2 className="mt-12 text-3xl font-semibold tracking-tight text-white leading-tight">
            Deploy with Confidence.
            <br />
            <span className="text-indigo-400">Detect Risks Before Production.</span>
          </h2>
          <p className="mt-4 text-sm text-slate-400 max-w-md leading-relaxed">
            Evaluate deployment readiness using deterministic risk scoring, catch environment
            configuration drift early, coordinate incident response, and verify rollback plans
            before shipping.
          </p>

          <div className="mt-10 space-y-4 max-w-md">
            <div className="flex items-start gap-3.5">
              <div className="h-8 w-8 rounded-lg bg-slate-800 text-indigo-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Explainable Risk Scoring</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Transparent 0–100 scoring across tests, secrets, incidents, and rollbacks.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="h-8 w-8 rounded-lg bg-slate-800 text-indigo-400 flex items-center justify-center shrink-0">
                <GitCompareArrows className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Secret-Safe Environment Diffs</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Compare Dev, Staging, and Production without ever exposing credential values.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="h-8 w-8 rounded-lg bg-slate-800 text-indigo-400 flex items-center justify-center shrink-0">
                <RotateCcw className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Simulated Rollback Drills</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Rehearse reversion to the last healthy Production baseline with full audit trails.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          RELEASEGUARD · Enterprise Deployment Risk &amp; Reliability Platform
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-2.5 lg:hidden mb-8">
            <div className="h-9 w-9 rounded-lg bg-slate-900 text-indigo-400 flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">RELEASEGUARD</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 shadow-xs">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-5 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
