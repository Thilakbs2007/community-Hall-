import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, Clock, CheckCircle2, AlertTriangle, CalendarDays, ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import type { MaintenanceAnalytics } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  PageHeader,
  StatCard,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  StatusBadge,
  Button,
  EmptyState,
  PageLoader,
} from '@/components/ui';

export function MaintenanceOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<MaintenanceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMaintenanceAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageLoader message="Loading maintenance dashboard..." />;

  return (
    <div>
      <PageHeader
        title={`Maintenance Desk — ${user?.full_name.split(' ')[0]}`}
        description="Track assigned maintenance tasks, review hall schedules, and record completed work notes."
        actions={
          <Link to="/maintenance/schedule">
            <Button variant="outline">
              <CalendarDays className="h-4 w-4" />
              View Schedule
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Assigned Tasks" value={data.summary.assignedTotal} icon={Wrench} tone="navy" />
        <StatCard label="In Progress" value={data.summary.inProgress} icon={Clock} tone="amber" />
        <StatCard label="High / Urgent" value={data.summary.urgentCount} icon={AlertTriangle} tone="red" />
        <StatCard label="Completed" value={data.summary.completed} icon={CheckCircle2} tone="green" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Your Active Tasks</CardTitle>
            <Link to="/maintenance/tasks" className="text-xs font-semibold text-[#1d63b8] hover:underline">
              All assigned tasks
            </Link>
          </CardHeader>
          <CardContent>
            {data.activeTasks.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No active assigned tasks"
                description="All your assigned maintenance items are complete."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {data.activeTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/maintenance/tasks/${t.id}`}
                    className="flex items-center justify-between gap-3 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.hall_name} • {formatDate(t.start_date)} – {formatDate(t.end_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={t.priority} />
                      <StatusBadge status={t.status} />
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Facility Maintenance</CardTitle>
          </CardHeader>
          <CardContent>
            {data.upcomingSchedule.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No upcoming maintenance scheduled.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingSchedule.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{m.title}</p>
                      <p className="text-xs text-slate-500">
                        {m.hall_name} • {m.assigned_staff_name} • {formatDate(m.start_date)}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
