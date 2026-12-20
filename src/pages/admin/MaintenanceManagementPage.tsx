import { useEffect, useState, useCallback } from 'react';
import { PlusCircle, Pencil, Trash2, Wrench, Calendar } from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import type { Hall, MaintenancePriority, MaintenanceRecord, MaintenanceStatus, UserProfile } from '@/types';
import { formatDate, todayInputDate, addDaysInputDate } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Button,
  StatusBadge,
  Badge,
  Dialog,
  ConfirmDialog,
  Label,
  Input,
  Textarea,
  Select,
  EmptyState,
  PageLoader,
} from '@/components/ui';

const emptyForm = {
  hall_id: '',
  assigned_staff_id: '',
  title: '',
  description: '',
  start_date: addDaysInputDate(5),
  end_date: addDaysInputDate(6),
  priority: 'Medium' as MaintenancePriority,
  status: 'Scheduled' as MaintenanceStatus,
  notes: '',
};

export function MaintenanceManagementPage() {
  const { toast } = useToast();
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MaintenanceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, hRes, sRes] = await Promise.all([
        api.listMaintenance({ status: statusFilter }),
        api.listHalls({ includeInactive: true }),
        api.listStaff(),
      ]);
      setRecords(mRes.maintenance);
      setHalls(hRes.halls);
      setStaff(sRes.staff);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      hall_id: halls[0]?.id || '',
      assigned_staff_id: staff[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: MaintenanceRecord) => {
    setEditing(m);
    setForm({
      hall_id: m.hall_id,
      assigned_staff_id: m.assigned_staff_id || '',
      title: m.title,
      description: m.description,
      start_date: m.start_date,
      end_date: m.end_date,
      priority: m.priority,
      status: m.status,
      notes: m.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.hall_id || !form.title.trim()) {
      toast({ title: 'Hall and title are required.', kind: 'error' });
      return;
    }
    if (form.end_date < form.start_date) {
      toast({ title: 'End date must be on or after start date.', kind: 'error' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        assigned_staff_id: form.assigned_staff_id || null,
      };
      if (editing) {
        await api.updateMaintenance(editing.id, payload);
        toast({ title: 'Maintenance schedule updated', kind: 'success' });
      } else {
        const res = await api.createMaintenance(payload);
        const impacted = res.maintenance.impacted_approved_bookings || 0;
        toast({
          title: 'Maintenance scheduled',
          description:
            impacted > 0
              ? `Note: ${impacted} existing approved booking(s) fall within these dates. New bookings are now blocked.`
              : 'New bookings are automatically blocked during these dates.',
          kind: impacted > 0 ? 'info' : 'success',
        });
      }
      setModalOpen(false);
      loadAll();
    } catch (err: any) {
      toast({ title: 'Save failed', description: err.message, kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteMaintenance(deleteTarget.id);
      toast({ title: 'Maintenance record deleted', kind: 'success' });
      setDeleteTarget(null);
      loadAll();
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, kind: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Maintenance Management"
        description="Schedule hall upkeep, assign staff, and automatically block reservations during maintenance windows."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <PlusCircle className="h-4 w-4" />
            Schedule Maintenance
          </Button>
        }
      />

      <Card className="mb-5">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600">
            Active <strong>Scheduled</strong> and <strong>In Progress</strong> tasks automatically block member bookings for the selected hall and dates.
          </p>
          <div className="sm:w-52">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader message="Loading maintenance schedules..." />
      ) : records.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No maintenance schedules"
          description="Schedule preventive inspections or repairs to block halls cleanly."
          action={
            <Button size="sm" onClick={openCreate}>
              Schedule Maintenance
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {records.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={m.status} />
                    <StatusBadge status={m.priority} />
                    {m.is_sample && <Badge tone="slate">Sample</Badge>}
                  </div>
                  <h3 className="text-base font-bold text-navy-900">{m.title}</h3>
                  <p className="text-xs text-slate-600">{m.description || 'No description provided.'}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                    <span className="font-semibold text-navy-900">{m.hall_name}</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(m.start_date)} – {formatDate(m.end_date)}
                    </span>
                    <span>Assigned to: <strong>{m.assigned_staff_name}</strong></span>
                  </div>
                  {m.notes && (
                    <p className="rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                      <strong>Work Notes:</strong> {m.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => openEdit(m)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setDeleteTarget(m)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Maintenance Schedule' : 'Schedule Maintenance'}
        description="Bookings overlapping Scheduled or In Progress windows will be blocked automatically."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="mTitle">Maintenance Title</Label>
            <Input
              id="mTitle"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., HVAC Filter Replacement & Electrical Check"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="mHall">Community Hall</Label>
              <Select
                id="mHall"
                value={form.hall_id}
                onChange={(e) => setForm({ ...form, hall_id: e.target.value })}
                required
              >
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="mStaff">Assign Maintenance Staff</Label>
              <Select
                id="mStaff"
                value={form.assigned_staff_id}
                onChange={(e) => setForm({ ...form, assigned_staff_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.email})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="mStart">Start Date</Label>
              <Input
                id="mStart"
                type="date"
                min={editing ? undefined : todayInputDate()}
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="mEnd">End Date</Label>
              <Input
                id="mEnd"
                type="date"
                min={form.start_date}
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="mPriority">Priority</Label>
              <Select
                id="mPriority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as MaintenancePriority })}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="mStatus">Status</Label>
              <Select
                id="mStatus"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MaintenanceStatus })}
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="mDesc">Description</Label>
            <Textarea
              id="mDesc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Outline inspection items, tools required, or safety restrictions..."
            />
          </div>

          <div>
            <Label htmlFor="mNotes">Internal Notes (Optional)</Label>
            <Input
              id="mNotes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Gate codes, vendor info, follow-up instructions..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Schedule'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Maintenance Record?"
        description={`Remove "${deleteTarget?.title}"? This will lift the maintenance block on ${deleteTarget?.hall_name}.`}
        confirmLabel="Delete Record"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
