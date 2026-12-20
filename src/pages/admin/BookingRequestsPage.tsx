import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Eye, Inbox, Calendar, Clock, Users } from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import type { Booking } from '@/types';
import { formatDate, formatTime, formatCurrency } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Button,
  StatusBadge,
  Badge,
  Dialog,
  Textarea,
  Label,
  EmptyState,
  PageLoader,
} from '@/components/ui';

export function BookingRequestsPage() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<{ booking: Booking; action: 'approve' | 'reject' } | null>(null);
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listBookings({ status: 'Pending' });
      setRequests(res.bookings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const submitDecision = async () => {
    if (!active) return;
    setProcessing(true);
    try {
      if (active.action === 'approve') {
        await api.approveBooking(active.booking.id, notes);
        toast({
          title: 'Booking Approved',
          description: `"${active.booking.event_name}" is now confirmed and blocks overlapping slots.`,
          kind: 'success',
        });
      } else {
        await api.rejectBooking(active.booking.id, notes);
        toast({
          title: 'Booking Rejected',
          description: `Requester has been notified of the decision.`,
          kind: 'info',
        });
      }
      setActive(null);
      setNotes('');
      loadRequests();
    } catch (err: any) {
      toast({ title: 'Decision blocked', description: err.message, kind: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pending Booking Requests"
        description="Review incoming reservation requests. Approval runs a transactional conflict and maintenance check."
      />

      {loading ? (
        <PageLoader message="Loading pending requests..." />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Queue is clear!"
          description="There are no pending booking requests waiting for review."
          action={
            <Link to="/admin/bookings">
              <Button variant="outline" size="sm">
                View All Bookings
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4">
          {requests.map((b) => (
            <Card key={b.id} className="transition-shadow hover:shadow-card-hover">
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <img
                    src={b.hall_image_url}
                    alt={b.hall_name}
                    className="hidden h-20 w-28 shrink-0 rounded-lg object-cover sm:block bg-slate-100"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={b.status} />
                      <Badge tone="blue">{b.event_type}</Badge>
                      {b.is_sample && <Badge tone="slate">Sample</Badge>}
                    </div>
                    <h3 className="text-base font-bold text-navy-900">{b.event_name}</h3>
                    <p className="text-xs font-medium text-slate-600">
                      {b.hall_name} • Requested by <span className="text-navy-900">{b.full_name}</span> ({b.email})
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {formatDate(b.booking_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {formatTime(b.start_time)} – {formatTime(b.end_time)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> {b.attendee_count} / {b.hall_capacity}
                      </span>
                      <span className="font-semibold text-navy-900">{formatCurrency(b.estimated_cost)}</span>
                    </div>
                    {b.additional_requirements && (
                      <p className="pt-1 text-xs text-slate-500">
                        <strong>Notes:</strong> {b.additional_requirements}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <Link to={`/admin/bookings/${b.id}`}>
                    <Button variant="outline" size="sm">
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Button>
                  </Link>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => {
                      setNotes('');
                      setActive({ booking: b, action: 'approve' });
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setNotes('');
                      setActive({ booking: b, action: 'reject' });
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.action === 'approve' ? 'Approve Booking Request' : 'Reject Booking Request'}
        description={
          active
            ? `${active.booking.event_name} — ${active.booking.hall_name} (${formatDate(active.booking.booking_date)})`
            : ''
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            {active?.action === 'approve'
              ? 'Approving will atomically verify there are no conflicting approved reservations or active maintenance blocks for this time slot.'
              : 'Please provide an optional reason so the community member understands why the request was declined.'}
          </p>
          <div>
            <Label htmlFor="decisionNotes">
              {active?.action === 'approve' ? 'Confirmation Notes (Optional)' : 'Reason for Rejection (Recommended)'}
            </Label>
            <Textarea
              id="decisionNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                active?.action === 'approve'
                  ? 'e.g., AV check scheduled 30 min prior to start.'
                  : 'e.g., Venue reserved for civic assembly or capacity layout mismatch.'
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActive(null)} disabled={processing}>
              Cancel
            </Button>
            <Button
              variant={active?.action === 'approve' ? 'success' : 'danger'}
              loading={processing}
              onClick={submitDecision}
            >
              {active?.action === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
