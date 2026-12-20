import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, ClipboardList, Eye, Ban } from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import type { Booking } from '@/types';
import { formatDate, formatTime, todayInputDate } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Input,
  Select,
  Button,
  StatusBadge,
  Badge,
  EmptyState,
  ConfirmDialog,
  PageLoader,
} from '@/components/ui';

export function MyBookingsPage() {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listBookings({ status: statusFilter, search });
      setBookings(res.bookings);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadBookings, 150);
    return () => clearTimeout(t);
  }, [loadBookings]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.cancelBooking(cancelTarget.id);
      toast({ title: 'Booking cancelled', description: `"${cancelTarget.event_name}" has been cancelled.`, kind: 'info' });
      setCancelTarget(null);
      loadBookings();
    } catch (err: any) {
      toast({ title: 'Could not cancel booking', description: err.message, kind: 'error' });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Bookings"
        description="View pending, approved, rejected, and completed community hall reservations."
        actions={
          <Link to="/member/bookings/new">
            <Button variant="primary">
              <PlusCircle className="h-4 w-4" />
              New Booking
            </Button>
          </Link>
        }
      />

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by event name, hall, or category..."
              className="pl-9"
            />
          </div>
          <div className="sm:col-span-4">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Completed">Completed</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader message="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No bookings found"
          description="You haven't submitted any matching booking requests yet."
          action={
            <Link to="/member/bookings/new">
              <Button size="sm">Create Your First Booking</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {bookings.map((b) => {
              const canCancel =
                ['Pending', 'Approved'].includes(b.status) && b.booking_date >= todayInputDate();
              return (
                <Card key={b.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/member/bookings/${b.id}`}
                        className="font-bold text-navy-900 text-sm hover:text-[#1d63b8]"
                      >
                        {b.event_name}
                      </Link>
                      <p className="text-xs text-slate-500">{b.hall_name} • {b.event_type}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>{formatDate(b.booking_date)} • {formatTime(b.start_time)}–{formatTime(b.end_time)}</span>
                    <span>{b.attendee_count} guests</span>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5">
                    <Link to={`/member/bookings/${b.id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        <Eye className="h-3.5 w-3.5" /> Details
                      </Button>
                    </Link>
                    {canCancel && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => setCancelTarget(b)}
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    )}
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
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Community Hall</th>
                    <th className="px-5 py-3.5">Date &amp; Time</th>
                    <th className="px-5 py-3.5">Attendees</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => {
                    const canCancel =
                      ['Pending', 'Approved'].includes(b.status) && b.booking_date >= todayInputDate();
                    return (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/member/bookings/${b.id}`}
                              className="font-semibold text-navy-900 hover:text-[#1d63b8]"
                            >
                              {b.event_name}
                            </Link>
                            {b.is_sample && <Badge tone="slate">Sample</Badge>}
                          </div>
                          <p className="text-xs text-slate-500">{b.event_type}</p>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-700">{b.hall_name}</td>
                        <td className="px-5 py-4 text-xs">
                          <p className="font-medium text-navy-900">{formatDate(b.booking_date)}</p>
                          <p className="text-slate-500">
                            {formatTime(b.start_time)} – {formatTime(b.end_time)}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-700">{b.attendee_count}</td>
                        <td className="px-5 py-4">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link to={`/member/bookings/${b.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="h-3.5 w-3.5" />
                                Details
                              </Button>
                            </Link>
                            {canCancel && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                onClick={() => setCancelTarget(b)}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel
                              </Button>
                            )}
                          </div>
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
        open={Boolean(cancelTarget)}
        title="Cancel Booking Request?"
        description={`Are you sure you want to cancel "${cancelTarget?.event_name}" scheduled on ${formatDate(cancelTarget?.booking_date)}? This releases the time slot immediately.`}
        confirmLabel="Yes, Cancel Booking"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
