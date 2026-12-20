import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  Clock,
  CheckCircle2,
  CalendarCheck,
  Wrench,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '@/services/api';
import type { AdminAnalytics } from '@/types';
import { formatDate, formatTime } from '@/lib/utils';
import {
  PageHeader,
  StatCard,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  StatusBadge,
  PageLoader,
} from '@/components/ui';

export function AdminOverviewPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAdminAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageLoader message="Computing live dashboard analytics..." />;

  const nonZeroStatuses = data.statusDistribution.filter((s) => s.value > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrator Overview"
        description="Live operational metrics calculated directly from community hall, booking, and maintenance records."
        actions={
          <>
            <Link to="/admin/requests">
              <Button variant="outline">
                <Clock className="h-4 w-4 text-amber-600" />
                Review Requests ({data.summary.pendingRequests})
              </Button>
            </Link>
            <Link to="/admin/halls/new">
              <Button variant="primary">
                <PlusCircle className="h-4 w-4" />
                Add Hall
              </Button>
            </Link>
          </>
        }
      />

      {/* 6 Required Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total Halls" value={data.summary.totalHalls} icon={Building2} tone="navy" />
        <StatCard label="Total Bookings" value={data.summary.totalBookings} icon={ClipboardList} tone="blue" />
        <StatCard label="Pending Requests" value={data.summary.pendingRequests} icon={Clock} tone="amber" />
        <StatCard label="Approved" value={data.summary.approvedBookings} icon={CheckCircle2} tone="green" />
        <StatCard label="Available Halls" value={data.summary.availableHalls} icon={CalendarCheck} tone="green" />
        <StatCard label="Active Maintenance" value={data.summary.activeMaintenance} icon={Wrench} tone="red" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Monthly Booking Statistics</CardTitle>
          </CardHeader>
          <CardContent className="p-3 sm:p-5">
            <div className="h-60 w-full sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyBookings} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="approved" name="Approved / Completed" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="rejected" name="Rejected" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Booking Status Distribution</CardTitle>
          </CardHeader>
          <CardContent className="p-3 sm:p-5">
            <div className="h-60 w-full sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroStatuses.length ? nonZeroStatuses : [{ name: 'No Data', value: 1, color: '#cbd5e1' }]}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {(nonZeroStatuses.length ? nonZeroStatuses : [{ name: 'No Data', value: 1, color: '#cbd5e1' }]).map(
                      (entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      )
                    )}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Hall Utilization (Booked Hours)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.hallUtilization} layout="vertical" margin={{ top: 0, right: 16, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="hours" name="Hours Booked" fill="#1d63b8" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Maintenance Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.maintenanceStats} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="count" name="Tasks" fill="#0f2942" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tables Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Booking Requests</CardTitle>
            <Link to="/admin/requests" className="text-xs font-semibold text-[#1d63b8] hover:underline">
              Manage queue
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentRequests.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">All booking requests have been reviewed.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentRequests.map((req) => (
                  <Link
                    key={req.id}
                    to={`/admin/bookings/${req.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{req.event_name}</p>
                      <p className="text-xs text-slate-500">
                        {req.full_name} • {req.hall_name} • {formatDate(req.booking_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={req.status} />
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Upcoming Approved Events</CardTitle>
            <Link to="/admin/calendar" className="text-xs font-semibold text-[#1d63b8] hover:underline">
              Open calendar
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.upcomingEvents.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No upcoming approved events scheduled.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/admin/bookings/${ev.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{ev.event_name}</p>
                      <p className="text-xs text-slate-500">
                        {ev.hall_name} • {formatDate(ev.booking_date)} ({formatTime(ev.start_time)}–
                        {formatTime(ev.end_time)})
                      </p>
                    </div>
                    <StatusBadge status={ev.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
