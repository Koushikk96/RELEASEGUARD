import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Rocket,
  ShieldAlert,
  GitCompareArrows,
  AlertOctagon,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronRight,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { dashboardApi } from '../services/endpoints.js';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { initials, cn } from '../utils/format.js';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/deployments', label: 'Deployments', icon: Rocket },
  { to: '/risk-assessment', label: 'Risk Assessment', icon: ShieldAlert },
  { to: '/environments', label: 'Environments', icon: GitCompareArrows },
  { to: '/incidents', label: 'Incidents', icon: AlertOctagon },
  { to: '/rollbacks', label: 'Rollbacks', icon: RotateCcw },
  { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_LABELS = {
  '': 'Overview',
  projects: 'Projects',
  deployments: 'Deployments',
  'risk-assessment': 'Risk Assessment',
  environments: 'Environments',
  incidents: 'Incidents',
  rollbacks: 'Rollbacks',
  'audit-logs': 'Audit Logs',
  settings: 'Settings',
};

function buildBreadcrumbs(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return [{ label: 'Overview', to: '/' }];
  const crumbs = [{ label: 'Home', to: '/' }];
  segments.forEach((seg, idx) => {
    const to = '/' + segments.slice(0, idx + 1).join('/');
    const label = ROUTE_LABELS[seg] || (seg.length === 24 ? 'Details' : seg);
    crumbs.push({ label, to });
  });
  return crumbs;
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState({ highRisk: [], incidents: [], count: 0 });

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    dashboardApi
      .summary({ range: '30d' })
      .then((res) => {
        if (!active) return;
        const payload = res.data || {};
        const highRisk = (payload.highRiskDeployments || []).slice(0, 3);
        const critical = (payload.recentIncidents || [])
          .filter((i) => ['Open', 'Investigating'].includes(i.status))
          .slice(0, 3);
        setAlerts({
          highRisk,
          incidents: critical,
          count: highRisk.length + critical.length,
        });
      })
      .catch(() => {
        // Silent in header notification badge; pages surface full error state.
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const handleClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info('You have been signed out.');
    navigate('/login');
  };

  const breadcrumbs = buildBreadcrumbs(location.pathname);

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300 border-r border-slate-800">
      <div
        className={cn(
          'flex items-center h-16 px-4 border-b border-slate-800/80 shrink-0',
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        )}
      >
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shrink-0">
            <Shield className="h-4.5 w-4.5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-tight text-white">
                RELEASEGUARD
              </span>
              <span className="block text-[10px] text-slate-400 uppercase tracking-widest">
                Risk Platform
              </span>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Primary">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                collapsed && !isMobile && 'justify-center px-2',
                isActive
                  ? 'bg-indigo-600/20 text-white ring-1 ring-inset ring-indigo-500/35'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'h-4.5 w-4.5 shrink-0',
                    isActive ? 'text-indigo-400' : 'text-slate-400 group-hover:text-slate-200'
                  )}
                />
                {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-800/80 shrink-0">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={cn(
              'w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors',
              collapsed && 'justify-center px-2'
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">
            <SidebarContent isMobile />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0 overflow-hidden">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span key={crumb.to} className="flex items-center gap-1.5 min-w-0">
                    {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                    {isLast ? (
                      <span className="font-semibold text-slate-900 truncate">{crumb.label}</span>
                    ) : (
                      <Link
                        to={crumb.to}
                        className="text-slate-500 hover:text-slate-800 truncate hidden sm:inline"
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="View alerts"
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <Bell className="h-4.5 w-4.5" />
                {alerts.count > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                      Active Signals
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {alerts.count} item{alerts.count === 1 ? '' : 's'}
                    </span>
                  </div>
                  {alerts.count === 0 ? (
                    <p className="px-4 py-6 text-xs text-slate-500 text-center">
                      No high-risk deployments or open incidents right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {alerts.highRisk.map((dep) => (
                        <button
                          key={dep._id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(`/deployments/${dep._id}`);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {dep.project?.name || 'Project'} · {dep.version}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {dep.environment} deployment flagged
                            </p>
                          </div>
                          <RiskBadge classification={dep.risk?.classification} score={dep.risk?.score} />
                        </button>
                      ))}
                      {alerts.incidents.map((inc) => (
                        <button
                          key={inc._id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/incidents');
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {inc.title}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {inc.project?.name || 'Project'} · {inc.status}
                            </p>
                          </div>
                          <StatusBadge status={inc.severity} size="xs" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            {/* User profile menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg pl-1.5 pr-2.5 py-1 hover:bg-slate-100 transition-colors"
              >
                <div className="h-8 w-8 rounded-full bg-slate-900 text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials(user?.name)}
                </div>
                <div className="hidden sm:block text-left min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate max-w-[140px]">
                    {user?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight">{user?.role}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    <div className="mt-2">
                      <StatusBadge status={user?.role} size="xs" />
                    </div>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <UserIcon className="h-3.5 w-3.5" />
                      Account &amp; Settings
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
