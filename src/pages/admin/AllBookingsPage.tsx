import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Download, Eye, ClipboardList } from 'lucide-react';
import { api } from '@/services/api';
import type { Booking, Hall } from '@/types';
import { formatDate, formatTime, formatCurrency, exportToCsv } from '@/lib/utils';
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
  PageLoader,
} from '@/components/ui';

export function AllBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [hallFilter, setHallFilter] = useState('All');

  useEffect(() => {
    api.listHalls({ includeInactive: true }).then((res) => setHalls(res.halls));
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listBookings({
        status: statusFilter,
        hallId: hallFilter,
        search,
      });
      setBookings(res.bookings);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, hallFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadBookings, 150);
    return () => clearTimeout(t);
  }, [loadBookings]);

  const handleExport = () => {
    exportToCsv(
      'civichall-bookings.csv',
      bookings.map((b) => ({
        ID: b.id,
        Event: b.event_name,
        Category: b.event_type,
        Hall: b.hall_name,
        Requester: b.full_name,
        Email: b.email,
        Date: b.booking_date,
        Start: b.start_time,
        End: b.end_time,
        Attendees: b.attendee_count,
        Status: b.status,
        EstimatedFee: b.estimated_cost,
        Sample: b.is_sample ? 'Yes' : 'No',
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title="All Bookings & History"
        description="Search, filter, audit, and export complete community hall reservation records."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={bookings.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event, requester, email, or hall..."
              className="pl-9"
            />
          </div>
          <div className="sm:col-span-4">
            <Select value={hallFilter} onChange={(e) => setHallFilter(e.target.value)}>
              <option value="All">All Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Completed">Completed</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader message="Loading booking records..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No matching booking records"
          description="Adjust your search keyword or status filters to view records."
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {bookings.map((b) => (
              <Card key={b.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-navy-900 text-sm">{b.event_name}</p>
                    <p className="text-xs text-slate-500">{b.full_name} • {b.hall_name}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>{formatDate(b.booking_date)} • {formatTime(b.start_time)}–{formatTime(b.end_time)}</span>
                  <span className="font-semibold text-navy-900">{formatCurrency(b.estimated_cost)}</span>
                </div>
                <Link to={`/admin/bookings/${b.id}`} className="block border-t border-slate-100 pt-2.5">
                  <Button variant="outline" size="sm" className="w-full">
                    <Eye className="h-3.5 w-3.5" /> View Booking Details
                  </Button>
                </Link>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Requester</th>
                    <th className="px-5 py-3.5">Hall</th>
                    <th className="px-5 py-3.5">Date &amp; Time</th>
                    <th className="px-5 py-3.5">Fee</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-navy-900">{b.event_name}</span>
                          {b.is_sample && <Badge tone="slate">Sample</Badge>}
                        </div>
                        <p className="text-xs text-slate-500">{b.event_type}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-medium text-navy-900">{b.full_name}</p>
                        <p className="text-slate-500">{b.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">{b.hall_name}</td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-medium text-navy-900">{formatDate(b.booking_date)}</p>
                        <p className="text-slate-500">
                          {formatTime(b.start_time)} – {formatTime(b.end_time)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-navy-900">
                        {formatCurrency(b.estimated_cost)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link to={`/admin/bookings/${b.id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
