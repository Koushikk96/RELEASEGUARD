import { useState, useEffect, useCallback } from 'react';
import { User, KeyRound, ShieldCheck, Users } from 'lucide-react';
import { authApi, usersApi } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { ROLES } from '../utils/constants.js';
import { formatDate } from '../utils/format.js';

export function SettingsPage() {
  const { user, setUser, isAdmin } = useAuth();
  const toast = useToast();

  // Profile form
  const [name, setName] = useState(user?.name || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Admin users table
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setJobTitle(user?.jobTitle || '');
  }, [user]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    setUsersError('');
    try {
      const res = await usersApi.list();
      setUsers(res.data?.users || []);
    } catch (err) {
      setUsersError(err.message);
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.warning('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({ name: name.trim(), jobTitle: jobTitle.trim() });
      setUser(res.data.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.warning('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      toast.warning('New password must be at least 8 characters with letters and numbers.');
      return;
    }
    setSavingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated and previous sessions revoked.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await usersApi.updateRole(userId, role);
      toast.success(`Role updated to ${role}.`);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleStatusToggle = async (target) => {
    try {
      await usersApi.updateStatus(target._id, !target.isActive);
      toast.success(`${target.name} ${target.isActive ? 'deactivated' : 'activated'}.`);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account profile, password security, and organization access controls."
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-600" />
              Profile Information
            </h2>
            <StatusBadge status={user?.role} size="xs" />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email address</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Job title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {savingProfile ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        {/* Password */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            Change Password
          </h2>
          <p className="text-xs text-slate-500">
            Updating your password automatically increments your session version to revoke older tokens.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Current password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Confirm password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {savingPassword ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* RBAC reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          Role Permissions Matrix
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/60">
            <StatusBadge status="Admin" size="xs" />
            <p className="text-slate-600 mt-2 leading-relaxed">
              Full platform access: manage all users, roles, projects, deployments, environments,
              incidents, rollback simulations, and audit logs.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/60">
            <StatusBadge status="Developer" size="xs" />
            <p className="text-slate-600 mt-2 leading-relaxed">
              Create and manage own or assigned projects, trigger/advance deployments, update
              environment keys, report/resolve incidents, and run rollback simulations.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/60">
            <StatusBadge status="Viewer" size="xs" />
            <p className="text-slate-600 mt-2 leading-relaxed">
              Read-only visibility across assigned projects, deployments, risk assessments,
              environment diffs, incidents, simulation history, and audit events.
            </p>
          </div>
        </div>
      </div>

      {/* Admin user management */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              User &amp; Role Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Admin-only controls. Changing a role or deactivating an account immediately revokes active sessions.
            </p>
          </div>

          {loadingUsers ? (
            <div className="p-6">
              <LoadingSkeleton rows={3} />
            </div>
          ) : usersError ? (
            <div className="p-6">
              <ErrorState message={usersError} onRetry={loadUsers} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 sm:px-6 py-3">User</th>
                    <th className="px-3 py-3 hidden md:table-cell">Title</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 hidden sm:table-cell whitespace-nowrap">Joined</th>
                    <th className="px-4 sm:px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="px-4 sm:px-6 py-3.5">
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-slate-500 break-all">{u.email}</p>
                      </td>
                      <td className="px-3 py-3.5 text-slate-600 hidden md:table-cell">{u.jobTitle || '—'}</td>
                      <td className="px-3 py-3.5">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-slate-500 hidden sm:table-cell whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 text-right whitespace-nowrap">
                        {String(u._id) !== String(user?._id) && (
                          <button
                            type="button"
                            onClick={() => handleStatusToggle(u)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium border ${
                              u.isActive
                                ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
