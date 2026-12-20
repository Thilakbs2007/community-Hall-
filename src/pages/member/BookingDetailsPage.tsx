import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  Mail,
  Phone,
  FileText,
  CheckCircle2,
  XCircle,
  Ban,
} from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Booking } from '@/types';
import { formatCurrency, formatDate, formatTime, todayInputDate } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  Badge,
  Button,
  Textarea,
  Label,
  ConfirmDialog,
  PageLoader,
} from '@/components/ui';

export function BookingDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const isAdmin = user?.role === 'admin';
  const backPath = isAdmin ? '/admin/bookings' : '/member/bookings';

  const loadBooking = () => {
    if (!id) return;
    setLoading(true);
    api
      .getBooking(id)
      .then((res) => {
        setBooking(res.booking);
        setAdminNotes(res.booking.admin_notes || '');
      })
      .catch((err) => {
        toast({ title: 'Could not load booking', description: err.message, kind: 'error' });
        navigate(backPath);
      })
      .finally(() => setLoading(false));
  };

  useEffect(loadBooking, [id]);

  const handleAction = async (action: 'approve' | 'reject' | 'cancel' | 'complete') => {
    if (!booking) return;
    setProcessing(true);
    try {
      let res;
      if (action === 'approve') res = await api.approveBooking(booking.id, adminNotes);
      else if (action === 'reject') res = await api.rejectBooking(booking.id, adminNotes);
      else if (action === 'complete') res = await api.completeBooking(booking.id);
      else res = await api.cancelBooking(booking.id);
      setBooking(res.booking);
      setConfirmCancel(false);
      toast({ title: `Booking ${res.booking.status}`, kind: action === 'reject' ? 'info' : 'success' });
    } catch (err: any) {
      toast({ title: 'Action failed', description: err.message, kind: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  if (loading || !booking) return <PageLoader message="Loading booking details..." />;

  const canCancel =
    ['Pending', 'Approved'].includes(booking.status) && booking.booking_date >= todayInputDate();

  return (
    <div>
      <Link
        to={backPath}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Bookings
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={booking.status} />
                    <Badge tone="blue">{booking.event_type}</Badge>
                    {booking.is_sample && <Badge tone="slate">Sample Record</Badge>}
                  </div>
                  <h1 className="mt-2.5 text-2xl font-bold text-navy-900">{booking.event_name}</h1>
                  <p className="mt-1 text-xs text-slate-500">Booking ID: {booking.id}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs text-slate-500">Estimated Fee</p>
                  <p className="text-xl font-bold text-navy-900">{formatCurrency(booking.estimated_cost)}</p>
                  <p className="text-[11px] text-slate-500">{booking.duration_hours} hrs</p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Venue</p>
                    <p className="text-sm font-semibold text-navy-900">{booking.hall_name}</p>
                    <p className="text-xs text-slate-500">{booking.hall_location}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Date</p>
                    <p className="text-sm font-semibold text-navy-900">{formatDate(booking.booking_date)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Time Slot</p>
                    <p className="text-sm font-semibold text-navy-900">
                      {formatTime(booking.start_time)} – {formatTime(booking.end_time)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Attendees</p>
                    <p className="text-sm font-semibold text-navy-900">
                      {booking.attendee_count} / {booking.hall_capacity} max capacity
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Requester Contact</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs text-slate-700">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Full Name</p>
                    <p className="mt-0.5 font-semibold text-navy-900">{booking.full_name}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="inline-flex items-center gap-1 text-slate-500">
                      <Mail className="h-3 w-3" /> Email
                    </p>
                    <p className="mt-0.5 font-semibold text-navy-900 truncate">{booking.email}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="inline-flex items-center gap-1 text-slate-500">
                      <Phone className="h-3 w-3" /> Phone
                    </p>
                    <p className="mt-0.5 font-semibold text-navy-900">{booking.contact_number}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <FileText className="h-3.5 w-3.5" /> Additional Requirements
                </h2>
                <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  {booking.additional_requirements || 'No additional requirements specified.'}
                </p>
              </div>

              {booking.admin_notes && (
                <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
                  <p className="font-bold">Administrator Review Notes</p>
                  <p className="mt-1">{booking.admin_notes}</p>
                  {booking.reviewer_name && (
                    <p className="mt-1.5 text-[11px] text-blue-700">
                      Reviewed by {booking.reviewer_name}
                      {booking.reviewed_at ? ` on ${formatDate(booking.reviewed_at)}` : ''}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Card className="overflow-hidden">
            <img src={booking.hall_image_url} alt={booking.hall_name} className="aspect-[16/10] w-full object-cover" />
            <CardHeader>
              <CardTitle>Booking Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isAdmin && booking.status === 'Pending' && (
                <>
                  <div>
                    <Label htmlFor="adminNotes">Admin Review Notes (Optional)</Label>
                    <Textarea
                      id="adminNotes"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add confirmation details or reason for rejection..."
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="success"
                      className="w-full"
                      loading={processing}
                      onClick={() => handleAction('approve')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Booking
                    </Button>
                    <Button
                      variant="danger"
                      className="w-full"
                      loading={processing}
                      onClick={() => handleAction('reject')}
                    >
                      <XCircle className="h-4 w-4" />
                      Reject Booking
                    </Button>
                  </div>
                </>
              )}

              {isAdmin && booking.status === 'Approved' && (
                <Button
                  variant="accent"
                  className="w-full"
                  loading={processing}
                  onClick={() => handleAction('complete')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark as Completed
                </Button>
              )}

              {canCancel && (
                <Button
                  variant="outline"
                  className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setConfirmCancel(true)}
                >
                  <Ban className="h-4 w-4" />
                  Cancel Booking
                </Button>
              )}

              {!isAdmin && booking.status !== 'Pending' && booking.status !== 'Approved' && (
                <p className="text-xs text-slate-500">
                  This booking is currently <strong>{booking.status}</strong> and cannot be modified.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel This Booking?"
        description="Cancelling will free up this community hall slot for other members immediately."
        confirmLabel="Cancel Booking"
        loading={processing}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => handleAction('cancel')}
      />
    </div>
  );
}
