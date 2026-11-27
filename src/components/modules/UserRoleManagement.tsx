import React, { useState } from 'react';
import { Lock, Plus, Shield } from 'lucide-react';
import { Modal } from '@/src/components/common/Modal';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { ROLE_PERMISSION_MATRICES } from '@/src/services/rbacService';
import { UserAccount, UserRole } from '@/src/types/maritime';
import { formatTimestamp } from '@/src/utils/formatters';

const ROLES: UserRole[] = ['Admin', 'Finance Analyst', 'Operations Analyst', 'Executive'];

export const UserRoleManagement: React.FC = () => {
  const { state, currentUser, addUser, updateUserRole, toggleUserStatus, can } = useMaritime();
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Finance Analyst');
  const [department, setDepartment] = useState('Corporate Finance');
  const [ssoProvider, setSsoProvider] = useState<UserAccount['ssoProvider']>('Microsoft Entra ID');

  const canManageUsers = can('users', 'manage_users');

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    addUser({
      id: `USR-${Math.floor(100 + Math.random() * 899)}`,
      name: name.trim(),
      email: email.trim(),
      role,
      department: department.trim(),
      status: 'Active',
      ssoProvider,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">User Directory, RBAC &amp; Audit Governance</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Manage enterprise SSO accounts, role permissions across modules, and immutable activity logs
          </p>
        </div>

        {canManageUsers ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Provision User</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A6873]">
            <Lock className="h-3.5 w-3.5 text-[#087F83]" />
            <span>Read-only view ({currentUser.role})</span>
          </div>
        )}
      </div>

      {/* User Directory Table */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
          <h3 className="text-sm font-semibold text-[#102F3B]">Enterprise User Accounts</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-3 py-3 font-medium">Department</th>
                <th className="px-3 py-3 font-medium">SSO Provider</th>
                <th className="px-3 py-3 font-medium">Assigned Role</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Last Login</th>
                <th className="px-5 py-3 text-right font-medium">Access Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {state.users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-[#F3F7F7]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[#102F3B]">{u.name}</div>
                    <div className="font-mono text-[11px] text-[#4A6873]">{u.email}</div>
                  </td>
                  <td className="px-3 py-3 text-[#4A6873]">{u.department}</td>
                  <td className="px-3 py-3 text-[#4A6873]">{u.ssoProvider}</td>
                  <td className="px-3 py-3">
                    {canManageUsers ? (
                      <select
                        aria-label={`Change role for ${u.name}`}
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                        className="rounded-lg border border-[#D9E6E5] bg-white px-2.5 py-1 text-xs font-medium text-[#102F3B] focus:border-[#087F83] focus:outline-none"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-medium text-[#102F3B]">{u.role}</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusText status={u.status} />
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#4A6873]">
                    {formatTimestamp(u.lastLoginAt)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {canManageUsers && u.id !== currentUser.id ? (
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u.id)}
                        className="ocean-btn-secondary px-2.5 py-1 text-[11px] font-medium"
                      >
                        {u.status === 'Active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#4A6873]">
                        {u.id === currentUser.id ? 'Current Session' : 'Restricted'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="ocean-card p-6">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#087F83]" />
          <h3 className="text-sm font-semibold text-[#102F3B]">Role-Based Authorization Matrix</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {ROLE_PERMISSION_MATRICES.map((matrix) => (
            <div key={matrix.role} className="ocean-mist-surface rounded-xl p-4">
              <div className="text-xs font-semibold text-[#063F40]">{matrix.role}</div>
              <p className="mt-1 text-xs text-[#4A6873]">{matrix.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                {Object.entries(matrix.modules).map(([mod, actions]) => (
                  <div key={mod} className="flex justify-between border-b border-[#D9E6E5] py-1">
                    <span className="font-mono text-[#4A6873]">{mod}</span>
                    <span className="font-medium text-[#102F3B]">{actions.join(', ')}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
          <h3 className="text-sm font-semibold text-[#102F3B]">System Audit Trail</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-2.5 font-medium">Timestamp</th>
                <th className="px-3 py-2.5 font-medium">Actor</th>
                <th className="px-3 py-2.5 font-medium">Module</th>
                <th className="px-3 py-2.5 font-medium">Action</th>
                <th className="px-5 py-2.5 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {state.auditLogs.slice(0, 15).map((log) => (
                <tr key={log.id} className="transition-colors hover:bg-[#F3F7F7]">
                  <td className="px-5 py-2.5 font-mono text-[11px] text-[#4A6873]">
                    {formatTimestamp(log.timestamp)}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[#102F3B]">
                    {log.actorName} <span className="text-[#4A6873]">({log.actorRole})</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-[#087F83]">{log.module}</td>
                  <td className="px-3 py-2.5 font-medium text-[#102F3B]">{log.action}</td>
                  <td className="px-5 py-2.5 text-[#4A6873]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Provision User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Provision Enterprise User"
        subtitle="Adds a synthetic SSO directory account"
      >
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-[#102F3B]">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nadia Al-Mansoor"
              className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-[#102F3B]">Corporate Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nadia@maritime-intel.example"
              className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#102F3B]">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">SSO Provider</label>
              <select
                value={ssoProvider}
                onChange={(e) => setSsoProvider(e.target.value as UserAccount['ssoProvider'])}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                <option value="Microsoft Entra ID">Microsoft Entra ID</option>
                <option value="Okta Enterprise">Okta Enterprise</option>
                <option value="Google Workspace">Google Workspace</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-[#102F3B]">Department</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#D9E6E5] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="ocean-btn-secondary px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ocean-btn-primary px-4 py-2 font-medium"
            >
              Create Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
