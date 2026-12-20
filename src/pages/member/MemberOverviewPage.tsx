import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Building2,
  PlusCircle,
  CalendarDays,
  ArrowRight,
} from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import type { MemberAnalytics } from '@/types';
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
  EmptyState,
  PageLoader,
} from '@/components/ui';

export function MemberOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<MemberAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMemberAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageLoader message="Loading your dashboard..." />;

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.full_name.split(' ')[0]}`}
        description="Track your community hall reservations, check availability, and request new bookings."
        actions={
          <>
            <Link to="/member/calendar">
              <Button variant="outline">
                <CalendarDays className="h-4 w-4" />
                Availability Calendar
              </Button>
            </Link>
            <Link to="/member/bookings/new">
              <Button variant="primary">
                <PlusCircle className="h-4 w-4" />
                New Booking
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Bookings" value={data.summary.totalBookings} icon={ClipboardList} tone="navy" />
        <StatCard label="Pending Requests" value={data.summary.pendingRequests} icon={Clock} tone="amber" />
        <StatCard label="Approved" value={data.summary.approvedBookings} icon={CheckCircle2} tone="green" />
        <StatCard label="Available Halls" value={data.summary.availableHalls} icon={Building2} tone="blue" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Upcoming Bookings</CardTitle>
            <Link to="/member/bookings" className="text-xs font-semibold text-[#1d63b8] hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.upcomingBookings.length === 0 ? (
              <EmptyState
                title="No upcoming reservations"
                description="Browse community halls or pick a free date on the calendar to request your next event."
                action={
                  <Link to="/member/bookings/new">
                    <Button size="sm">Request Booking</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingBookings.map((b) => (
                  <div key={b.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link
                        to={`/member/bookings/${b.id}`}
                        className="font-semibold text-navy-900 hover:text-[#1d63b8]"
                      >
                        {b.event_name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {b.hall_name} • {formatDate(b.booking_date)} ({formatTime(b.start_time)} –{' '}
                        {formatTime(b.end_time)})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={b.status} />
                      <Link
                        to={`/member/bookings/${b.id}`}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Booking Status Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: 'Pending Review', count: data.summary.pendingRequests, color: 'bg-amber-500' },
              { label: 'Approved & Confirmed', count: data.summary.approvedBookings, color: 'bg-emerald-500' },
              { label: 'Completed Events', count: data.summary.completedBookings, color: 'bg-indigo-500' },
              { label: 'Rejected Requests', count: data.summary.rejectedBookings, color: 'bg-red-500' },
            ].map((item) => {
              const pct = data.summary.totalBookings
                ? Math.round((item.count / data.summary.totalBookings) * 100)
                : 0;
              return (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-semibold text-navy-900">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-slate-100">
              <Link to="/member/halls">
                <Button variant="outline" className="w-full" size="sm">
                  Explore Community Halls
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
