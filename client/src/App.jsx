import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './components/auth/ProtectedRoute.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { ProjectDetailPage } from './pages/ProjectDetailPage.jsx';
import { DeploymentsPage } from './pages/DeploymentsPage.jsx';
import { DeploymentDetailPage } from './pages/DeploymentDetailPage.jsx';
import { RiskAssessmentPage } from './pages/RiskAssessmentPage.jsx';
import { EnvironmentsPage } from './pages/EnvironmentsPage.jsx';
import { IncidentsPage } from './pages/IncidentsPage.jsx';
import { RollbacksPage } from './pages/RollbacksPage.jsx';
import { AuditLogsPage } from './pages/AuditLogsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:id" element={<ProjectDetailPage />} />
              <Route path="deployments" element={<DeploymentsPage />} />
              <Route path="deployments/:id" element={<DeploymentDetailPage />} />
              <Route path="risk-assessment" element={<RiskAssessmentPage />} />
              <Route path="environments" element={<EnvironmentsPage />} />
              <Route path="incidents" element={<IncidentsPage />} />
              <Route path="rollbacks" element={<RollbacksPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
