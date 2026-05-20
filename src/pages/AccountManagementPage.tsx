// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  UserPlus,
  LockKeyhole,
  Ban,
  RotateCcw,
  Save,
  Search,
  UserCog,
  XCircle,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type UserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone?: string | null;
  role: string | null;
  status?: string | null;
  is_active?: boolean | null;
  is_approved?: boolean | null;
  permissions?: Record<string, boolean> | null;
  created_at?: string | null;
  updated_at?: string | null;
};

const ROLES = [
  'superadmin',
  'admin',
  'ops',
  'dispatch',
  'finance',
  'warehouse',
  'branch',
  'cs',
  'data_entry',
  'merchant',
  'customer',
  'rider',
  'driver',
  'helper',
];

const PERMISSIONS = [
  'dashboard.view',
  'account.create',
  'account.approve',
  'account.reset_password',
  'account.block',
  'master_data.edit',
  'finance.approve',
  'dispatch.assign',
  'delivery.workflow',
  'data_entry.manage',
  'reports.view',
  'audit.view',
];

export default function AccountManagementPage() {
  const [activeTab, setActiveTab] = useState('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const [createForm, setCreateForm] = useState({
    email: '',
    password: '',
    fullName: '',
    phone: '',
    role: 'rider',
  });

  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    role: 'rider',
    permissions: {} as Record<string, boolean>,
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;

    return users.filter((user) =>
      [
        user.full_name,
        user.email,
        user.role,
        user.phone,
        user.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [users, search]);

  const pendingUsers = useMemo(
    () =>
      users.filter(
        (user) =>
          user.is_approved === false ||
          user.is_active === false ||
          user.status === 'pending_approval' ||
          user.status === 'pending' ||
          user.role === 'pending',
      ),
    [users],
  );

  async function loadUsers() {
    setLoading(true);
    setActionError('');

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setActionError(error.message);
    } else {
      setUsers((data || []) as UserRow[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function selectUser(user: UserRow, nextTab = 'reset') {
    setSelectedUser(user);
    setEditForm({
      fullName: user.full_name || '',
      phone: user.phone || '',
      role: user.role || 'rider',
      permissions: user.permissions || {},
    });
    setActiveTab(nextTab);
    setActionMessage(`Selected ${user.full_name || user.email}`);
    setActionError('');
  }

  async function runRpc(name: string, args: Record<string, unknown>, successMessage: string) {
    setLoading(true);
    setActionError('');
    setActionMessage('');

    const { error } = await supabase.rpc(name as any, args as any);

    if (error) {
      setActionError(error.message);
    } else {
      setActionMessage(successMessage);
      await loadUsers();
    }

    setLoading(false);
  }

  async function saveSelectedUser() {
    if (!selectedUser) {
      setActionError('Please select a user first.');
      return;
    }

    await runRpc(
      'be_update_profile_account',
      {
        p_profile_id: selectedUser.id,
        p_full_name: editForm.fullName,
        p_phone: editForm.phone,
        p_role: editForm.role,
        p_permissions: editForm.permissions,
      },
      'User information saved.',
    );
  }

  async function approveUser(user = selectedUser) {
    if (!user) {
      setActionError('Please select a pending user first.');
      return;
    }

    await runRpc(
      'be_approve_profile_account',
      {
        p_profile_id: user.id,
        p_role: editForm.role || user.role || 'rider',
      },
      'Account approved and activated.',
    );
  }

  async function rejectUser(user = selectedUser) {
    if (!user) {
      setActionError('Please select a pending user first.');
      return;
    }

    await runRpc(
      'be_reject_profile_account',
      {
        p_profile_id: user.id,
      },
      'Account request rejected.',
    );
  }

  async function blockUser() {
    if (!selectedUser) {
      setActionError('Please select a user first.');
      return;
    }

    await runRpc(
      'be_block_profile_account',
      {
        p_profile_id: selectedUser.id,
      },
      'Account blocked. Login will be rejected by portal/app checks.',
    );
  }

  async function unblockUser() {
    if (!selectedUser) {
      setActionError('Please select a user first.');
      return;
    }

    await runRpc(
      'be_unblock_profile_account',
      {
        p_profile_id: selectedUser.id,
      },
      'Account unblocked and activated.',
    );
  }

  async function resetPassword() {
    if (!selectedUser?.email) {
      setActionError('Please select a user with an email first.');
      return;
    }

    setLoading(true);
    setActionError('');
    setActionMessage('');

    const { error } = await supabase.auth.resetPasswordForEmail(selectedUser.email, {
      redirectTo: `${window.location.origin}/#/reset-password`,
    });

    if (error) {
      setActionError(error.message);
    } else {
      setActionMessage(`Password reset email sent to ${selectedUser.email}.`);
    }

    setLoading(false);
  }

  async function createAccount() {
    setLoading(true);
    setActionError('');
    setActionMessage('');

    try {
      const { data, error } = await supabase.functions.invoke('be-admin-accounts', {
        body: {
          action: 'createUser',
          email: createForm.email.trim().toLowerCase(),
          password: createForm.password,
          fullName: createForm.fullName,
          phone: createForm.phone,
          role: createForm.role,
        },
      });

      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      setActionMessage('Account created successfully.');
      setCreateForm({
        email: '',
        password: '',
        fullName: '',
        phone: '',
        role: 'rider',
      });
      await loadUsers();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `${error.message}. If this is an Edge Function error, deploy be-admin-accounts first.`
          : 'Could not create account. Deploy be-admin-accounts Edge Function first.',
      );
    }

    setLoading(false);
  }

  function togglePermission(permission: string) {
    setEditForm((current) => ({
      ...current,
      permissions: {
        ...current.permissions,
        [permission]: !current.permissions?.[permission],
      },
    }));
  }

  function StatusBadge({ user }: { user: UserRow }) {
    const blocked = user.status === 'blocked' || user.status === 'suspended' || user.is_active === false;
    const pending = user.is_approved === false || user.status === 'pending_approval' || user.role === 'pending';

    if (blocked) {
      return <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">blocked</span>;
    }

    if (pending) {
      return <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">pending</span>;
    }

    return <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">active</span>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-black text-slate-950">Account Management</h1>
        <p className="mt-1 text-slate-500">
          Create accounts, approve requests, reset access, block users and assign permissions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {[
          ['users', 'Users'],
          ['create', 'Create Account'],
          ['reset', 'Reset / Block'],
          ['roles', 'Roles & Permissions'],
          ['approvals', `Approvals (${pendingUsers.length})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === id
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(actionMessage || actionError) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            actionError
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {actionError || actionMessage}
        </div>
      )}

      {selectedUser && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          Selected: <strong>{selectedUser.full_name || selectedUser.email}</strong> · Role:{' '}
          <strong>{selectedUser.role || '-'}</strong> · Status:{' '}
          <strong>{selectedUser.status || 'active'}</strong>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users..."
                className="pl-10"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-semibold">{user.full_name || '-'}</td>
                    <td className="px-4 py-3">{user.email || '-'}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border px-3 py-1 text-xs font-bold">
                        {user.role || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{user.phone || '-'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge user={user} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" onClick={() => selectUser(user)}>
                        Select
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-blue-700" />
            <h2 className="text-xl font-black">Create Account</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                value={createForm.email}
                onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
                placeholder="user@britiumexpress.com"
              />
            </div>

            <div className="space-y-2">
              <Label>Temporary Password</Label>
              <Input
                value={createForm.password}
                onChange={(event) => setCreateForm({ ...createForm, password: event.target.value })}
                placeholder="Temporary password"
                type="password"
              />
            </div>

            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input
                value={createForm.fullName}
                onChange={(event) => setCreateForm({ ...createForm, fullName: event.target.value })}
                placeholder="Full name"
              />
            </div>

            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={createForm.phone}
                onChange={(event) => setCreateForm({ ...createForm, phone: event.target.value })}
                placeholder="09..."
              />
            </div>

            <div className="space-y-2">
              <Label>Role</Label>
              <select
                value={createForm.role}
                onChange={(event) => setCreateForm({ ...createForm, role: event.target.value })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button disabled={loading} onClick={createAccount} className="mt-5">
            <UserPlus className="mr-2 h-4 w-4" />
            Create Account
          </Button>
        </div>
      )}

      {activeTab === 'reset' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-blue-700" />
            <h2 className="text-xl font-black">Reset / Block Selected User</h2>
          </div>

          {!selectedUser ? (
            <p className="text-slate-500">Select a user from the Users tab first.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={resetPassword} disabled={loading}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Send Reset Password Email
              </Button>

              <Button variant="destructive" onClick={blockUser} disabled={loading}>
                <Ban className="mr-2 h-4 w-4" />
                Block Account
              </Button>

              <Button onClick={unblockUser} disabled={loading}>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Unblock Account
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <UserCog className="h-5 w-5 text-blue-700" />
            <h2 className="text-xl font-black">Roles & Permissions</h2>
          </div>

          {!selectedUser ? (
            <p className="text-slate-500">Select a user from the Users tab first.</p>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={editForm.fullName}
                    onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={editForm.phone}
                    onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Role</Label>
                  <select
                    value={editForm.role}
                    onChange={(event) => setEditForm({ ...editForm, role: event.target.value })}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-bold">Permissions</h3>
                <div className="grid gap-2 md:grid-cols-3">
                  {PERMISSIONS.map((permission) => (
                    <label
                      key={permission}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={!!editForm.permissions?.[permission]}
                        onChange={() => togglePermission(permission)}
                      />
                      {permission}
                    </label>
                  ))}
                </div>
              </div>

              <Button onClick={saveSelectedUser} disabled={loading}>
                <Save className="mr-2 h-4 w-4" />
                Save Role & Permissions
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-700" />
            <h2 className="text-xl font-black">Pending Account Approvals</h2>
          </div>

          {pendingUsers.length === 0 ? (
            <p className="text-slate-500">No pending account approvals.</p>
          ) : (
            <div className="space-y-3">
              {pendingUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="font-bold">{user.full_name || '-'}</p>
                    <p className="text-sm text-slate-500">{user.email || '-'}</p>
                    <p className="text-xs text-slate-400">Requested role: {user.role || 'pending'}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => selectUser(user, 'roles')}>
                      Edit Role
                    </Button>
                    <Button onClick={() => approveUser(user)}>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                    <Button variant="destructive" onClick={() => rejectUser(user)}>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
