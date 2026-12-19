import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RiskBadge } from '../components/ui/RiskBadge.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ProtectedRoute } from '../components/auth/ProtectedRoute.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { OverviewPage } from '../pages/OverviewPage.jsx';
import { RegisterPage } from '../pages/RegisterPage.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { dashboardApi, projectsApi } from '../services/endpoints.js';

const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock('../services/endpoints.js', () => ({
  dashboardApi: { summary: vi.fn() },
  projectsApi: { list: vi.fn() },
}));

describe('RELEASEGUARD Frontend Components', () => {
  it('renders RiskBadge classifications and scores', () => {
    const { rerender } = render(<RiskBadge classification="LOW" score={10} />);
    expect(screen.getByText('LOW')).toBeInTheDocument();
    expect(screen.getByText('· 10')).toBeInTheDocument();

    rerender(<RiskBadge classification="CRITICAL" score={95} showIcon />);
    expect(screen.getByText('CRITICAL')).toBeInTheDocument();
    expect(screen.getByText('· 95')).toBeInTheDocument();
  });

  it('renders StatusBadge labels accurately', () => {
    render(
      <>
        <StatusBadge status="Production" />
        <StatusBadge status="DRIFT" />
        <StatusBadge status="CompletedWithWarnings" />
      </>
    );
    expect(screen.getByText('Production')).toBeInTheDocument();
    expect(screen.getByText('Config Drift')).toBeInTheDocument();
    expect(screen.getByText('Simulated (Warnings)')).toBeInTheDocument();
  });

  it('renders LoadingSkeleton, EmptyState, and interactive ErrorState', () => {
    const onRetry = vi.fn();
    render(
      <>
        <LoadingSkeleton rows={2} />
        <EmptyState title="No records" description="Nothing yet." />
        <ErrorState message="Network timeout" onRetry={onRetry} />
      </>
    );
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    expect(screen.getByText('No records')).toBeInTheDocument();
    expect(screen.getByText('Network timeout')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('redirects unauthenticated users via ProtectedRoute', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, loading: false });
    render(
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route
            path="/projects"
            element={
              <ProtectedRoute>
                <div>Protected Projects</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Protected Projects')).not.toBeInTheDocument();
  });

  it('renders protected content when authenticated', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: true, loading: false });
    render(
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route
            path="/projects"
            element={
              <ProtectedRoute>
                <div>Protected Projects</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Protected Projects')).toBeInTheDocument();
  });

  it('validates empty login form before calling login API', () => {
    const loginMock = vi.fn();
    mockUseAuth.mockReturnValue({ login: loginMock, isAuthenticated: false, loading: false });
    render(
      <MemoryRouter>
        <ToastProvider>
          <LoginPage />
        </ToastProvider>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter both your email/i);
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('renders OverviewPage empty state when no projects exist', async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: true, loading: false, canWrite: true });
    dashboardApi.summary.mockResolvedValue({
      success: true,
      data: {
        metrics: { totalProjects: 0, totalDeployments: 0 },
        charts: {},
        recentDeployments: [],
        recentIncidents: [],
        highRiskDeployments: [],
        projectOverview: [],
      },
    });
    projectsApi.list.mockResolvedValue({ success: true, data: { projects: [] } });

    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Welcome to RELEASEGUARD')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create your first project/i })).toBeInTheDocument();
  });

  it('renders populated OverviewPage metrics derived from API response', async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: true, loading: false, canWrite: true });
    dashboardApi.summary.mockResolvedValue({
      success: true,
      data: {
        metrics: {
          totalProjects: 3,
          totalDeployments: 8,
          successfulDeployments: 5,
          failedDeployments: 1,
          inProgressDeployments: 2,
          activeIncidents: 2,
          criticalIncidents: 1,
          averageRiskScore: 42,
          deploymentSuccessRate: 83.3,
        },
        charts: {
          deploymentActivityOverTime: [],
          successVsFailed: [],
          riskDistribution: [],
          incidentsBySeverity: [],
          deploymentsByEnvironment: [],
        },
        recentDeployments: [],
        recentIncidents: [],
        highRiskDeployments: [],
        projectOverview: [],
      },
    });
    projectsApi.list.mockResolvedValue({
      success: true,
      data: { projects: [{ _id: 'p1', name: 'Core API' }] },
    });

    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('83.3%')).toBeInTheDocument();
    expect(screen.getByText('42 / 100')).toBeInTheDocument();
    expect(screen.getByText('Total Projects')).toBeInTheDocument();
    expect(screen.getByText('1 critical unresolved')).toBeInTheDocument();
  });

  it('validates weak password in RegisterPage before calling register API', () => {
    const regMock = vi.fn();
    mockUseAuth.mockReturnValue({ register: regMock, isAuthenticated: false, loading: false });
    render(
      <MemoryRouter>
        <ToastProvider>
          <RegisterPage />
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Alex Doe' } });
    fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: 'alex@company.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(regMock).not.toHaveBeenCalled();
  });

  it('triggers confirm and cancel callbacks in ConfirmationDialog', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmationDialog
        open
        title="Delete project?"
        description="Permanent deletion."
        confirmLabel="Confirm Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
