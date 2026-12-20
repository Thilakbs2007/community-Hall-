import { useEffect, useState, useCallback } from 'react';
import { Trash2, Users } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { UserProfile, UserRole } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Select,
  Badge,
  Button,
  ConfirmDialog,
  PageLoader,
} from '@/components/ui';

export function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listUsers(roleFilter);
      setUsers(res.users);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    try {
      await api.updateUserRole(target.id, role);
      toast({ title: 'Role updated', description: `${target.full_name} is now ${role}.`, kind: 'success' });
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Could not update role', description: err.message, kind: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteUser(deleteTarget.id);
      toast({ title: 'User removed', kind: 'success' });
      setDeleteTarget(null);
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Could not delete user', description: err.message, kind: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        description="Manage community member, maintenance staff, and administrator accounts and roles."
      />

      <Card className="mb-5">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Users className="h-4 w-4 text-slate-400" />
            Showing {users.length} account(s)
          </div>
          <div className="sm:w-56">
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="All">All Roles</option>
              <option value="admin">Administrators</option>
              <option value="member">Community Members</option>
              <option value="maintenance">Maintenance Staff</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader message="Loading user accounts..." />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <Card key={u.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-navy-900 text-sm">{u.full_name}</p>
                        {isSelf && <Badge tone="blue">You</Badge>}
                        {u.is_sample && <Badge tone="slate">Sample</Badge>}
                      </div>
                      <p className="truncate text-xs text-slate-500">{u.email}</p>
                      {u.phone && <p className="text-xs text-slate-500">{u.phone}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isSelf}
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => setDeleteTarget(u)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] text-slate-500">Joined {formatDate(u.created_at)}</span>
                    <Select
                      value={u.role}
                      disabled={isSelf}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      className="h-8 w-36 text-xs"
                    >
                      <option value="member">Member</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="admin">Admin</option>
                    </Select>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Phone</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Joined</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-navy-900">{u.full_name}</span>
                            {isSelf && <Badge tone="blue">You</Badge>}
                            {u.is_sample && <Badge tone="slate">Sample</Badge>}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{u.email}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{u.phone || '—'}</td>
                        <td className="px-5 py-3.5">
                          <Select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                            className="h-8 w-36 text-xs"
                          >
                            <option value="member">Member</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="admin">Admin</option>
                          </Select>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSelf}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setDeleteTarget(u)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Account?"
        description={`Remove "${deleteTarget?.full_name}" (${deleteTarget?.email})? Any assigned maintenance tasks will be unassigned.`}
        confirmLabel="Delete Account"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
