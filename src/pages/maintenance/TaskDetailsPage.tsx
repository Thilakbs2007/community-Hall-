import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Save, CheckCircle2 } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { MaintenanceRecord, MaintenanceStatus } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  Badge,
  Label,
  Select,
  Textarea,
  Button,
  PageLoader,
} from '@/components/ui';

export function TaskDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [task, setTask] = useState<MaintenanceRecord | null>(null);
  const [status, setStatus] = useState<MaintenanceStatus>('Scheduled');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    api
      .getMaintenance(id)
      .then((res) => {
        setTask(res.maintenance);
        setStatus(res.maintenance.status);
        setNotes(res.maintenance.notes || '');
      })
      .catch((err) => {
        toast({ title: 'Could not load task', description: err.message, kind: 'error' });
        navigate('/maintenance/tasks');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, toast]);

  const isAuthorized = user?.role === 'admin' || (task && task.assigned_staff_id === user?.id);

  const handleSave = async (nextStatus?: MaintenanceStatus) => {
    if (!task) return;
    setSaving(true);
    try {
      const res = await api.updateMaintenance(task.id, {
        status: nextStatus || status,
        notes,
      });
      setTask(res.maintenance);
      setStatus(res.maintenance.status);
      toast({
        title: `Task updated to ${res.maintenance.status}`,
        description: 'Maintenance notes saved successfully.',
        kind: 'success',
      });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !task) return <PageLoader message="Loading task details..." />;

  return (
    <div className="max-w-4xl">
      <Link
        to="/maintenance/tasks"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Assigned Tasks
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="overflow-hidden">
            <img src={task.hall_image_url} alt={task.hall_name} className="aspect-[16/9] w-full object-cover" />
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={task.status} />
                <StatusBadge status={task.priority} />
                {task.is_sample && <Badge tone="slate">Sample Record</Badge>}
              </div>
              <h1 className="text-2xl font-bold text-navy-900">{task.title}</h1>
              <div className="space-y-2 text-sm text-slate-600">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  <span>
                    <strong className="text-navy-900">{task.hall_name}</strong> — {task.hall_location}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>
                    {formatDate(task.start_date)} to {formatDate(task.end_date)}
                  </span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Task Description</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {task.description || 'No detailed description provided.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Update Task Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isAuthorized && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  You can view this schedule, but only the assigned maintenance staff member or an administrator may edit it.
                </div>
              )}

              <div>
                <Label htmlFor="taskStatus">Task Status</Label>
                <Select
                  id="taskStatus"
                  value={status}
                  disabled={!isAuthorized}
                  onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="taskNotes">Maintenance Notes</Label>
                <Textarea
                  id="taskNotes"
                  value={notes}
                  disabled={!isAuthorized}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record inspection findings, replaced parts, or follow-up requirements..."
                  className="min-h-[130px]"
                />
              </div>

              {isAuthorized && (
                <div className="space-y-2">
                  <Button className="w-full" loading={saving} onClick={() => handleSave()}>
                    <Save className="h-4 w-4" />
                    Save Status &amp; Notes
                  </Button>
                  {task.status !== 'Completed' && (
                    <Button
                      variant="success"
                      className="w-full"
                      loading={saving}
                      onClick={() => handleSave('Completed')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark as Completed
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
