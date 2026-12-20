import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, Calendar, MapPin, ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import type { MaintenanceRecord } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Select,
  StatusBadge,
  Badge,
  Button,
  EmptyState,
  PageLoader,
} from '@/components/ui';

export function AssignedTasksPage() {
  const [tasks, setTasks] = useState<MaintenanceRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .listMaintenance({ assignedOnly: true, status: statusFilter })
      .then((res) => setTasks(res.maintenance))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div>
      <PageHeader
        title="Assigned Maintenance Tasks"
        description="Inspect hall details, update task progress, add maintenance notes, and mark work completed."
        actions={
          <div className="w-48">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </div>
        }
      />

      {loading ? (
        <PageLoader message="Loading assigned tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No assigned tasks found"
          description="You currently have no matching maintenance tasks assigned."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tasks.map((t) => (
            <Card key={t.id} className="flex flex-col overflow-hidden transition-shadow hover:shadow-card-hover">
              <div className="flex items-start gap-4 p-5">
                <img
                  src={t.hall_image_url}
                  alt={t.hall_name}
                  className="hidden h-20 w-24 shrink-0 rounded-lg object-cover sm:block bg-slate-100"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={t.status} />
                    <StatusBadge status={t.priority} />
                    {t.is_sample && <Badge tone="slate">Sample</Badge>}
                  </div>
                  <h3 className="text-base font-bold text-navy-900">{t.title}</h3>
                  <p className="flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {t.hall_name} — {t.hall_location}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {formatDate(t.start_date)} – {formatDate(t.end_date)}
                  </p>
                </div>
              </div>
              <CardContent className="mt-auto border-t border-slate-100 bg-slate-50/50 px-5 py-3 flex items-center justify-between">
                <span className="truncate text-xs text-slate-500 pr-3">
                  {t.notes ? `Note: ${t.notes}` : 'No work notes yet.'}
                </span>
                <Link to={`/maintenance/tasks/${t.id}`}>
                  <Button variant="primary" size="sm">
                    Open Task
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
