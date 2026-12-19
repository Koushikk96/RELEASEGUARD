import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingSkeleton } from '../ui/LoadingSkeleton.jsx';
import { Shield } from 'lucide-react';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-slate-800 mb-6">
          <div className="h-9 w-9 rounded-lg bg-slate-900 text-indigo-400 flex items-center justify-center">
            <Shield className="h-5 w-5" />
          </div>
          <span className="font-semibold tracking-tight text-lg">RELEASEGUARD</span>
        </div>
        <div className="w-full max-w-md">
          <LoadingSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
