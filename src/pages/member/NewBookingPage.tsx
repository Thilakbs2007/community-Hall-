import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, XCircle, AlertCircle, CalendarCheck, Users, Clock, DollarSign } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { AvailabilityResult, Hall } from '@/types';
import { formatCurrency, formatTime, todayInputDate, addDaysInputDate } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Label,
  Input,
  Textarea,
  Select,
  Button,
  StatusBadge,
} from '@/components/ui';

const EVENT_CATEGORIES = [
  'Community Gathering',
  'Conference',
  'Workshop',
  'Meeting',
  'Banquet',
  'Arts & Culture',
  'Sports & Recreation',
  'Exhibition',
  'Wedding / Reception',
  'Other',
];

const bookingSchema = z
  .object({
    hall_id: z.string().min(1, 'Please select a community hall.'),
    booking_date: z.string().min(1, 'Booking date is required.'),
    start_time: z.string().min(1, 'Start time is required.'),
    end_time: z.string().min(1, 'End time is required.'),
    full_name: z.string().trim().min(2, 'Full name is required.'),
    contact_number: z.string().trim().min(7, 'Valid contact number is required.'),
    email: z.string().trim().email('Valid email address is required.'),
    event_name: z.string().trim().min(3, 'Event name must be at least 3 characters.'),
    event_type: z.string().min(1, 'Please choose an event category.'),
    attendee_count: z.coerce.number().int().min(1, 'Expected attendees must be at least 1.'),
    additional_requirements: z.string().max(1000).optional().default(''),
  })
  .refine((v) => v.booking_date >= todayInputDate(), {
    path: ['booking_date'],
    message: 'Bookings cannot be made in the past.',
  })
  .refine((v) => v.end_time > v.start_time, {
    path: ['end_time'],
    message: 'End time must be later than start time.',
  });

type BookingForm = z.infer<typeof bookingSchema>;

export function NewBookingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [halls, setHalls] = useState<Hall[]>([]);
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BookingForm>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      hall_id: searchParams.get('hallId') || '',
      booking_date: searchParams.get('date') || addDaysInputDate(3),
      start_time: searchParams.get('start') || '10:00',
      end_time: searchParams.get('end') || '13:00',
      full_name: user?.full_name || '',
      contact_number: user?.phone || '',
      email: user?.email || '',
      event_name: '',
      event_type: 'Community Gathering',
      attendee_count: 50,
      additional_requirements: '',
    },
  });

  const watchedHallId = watch('hall_id');
  const watchedDate = watch('booking_date');
  const watchedStart = watch('start_time');
  const watchedEnd = watch('end_time');
  const watchedAttendees = watch('attendee_count');

  useEffect(() => {
    api.listHalls({ includeInactive: false }).then((res) => setHalls(res.halls));
  }, []);

  const selectedHall = halls.find((h) => h.id === watchedHallId) || null;

  // Automatically check availability whenever hall/date/time/attendees change
  useEffect(() => {
    if (!watchedHallId || !watchedDate || !watchedStart || !watchedEnd) {
      setAvailability(null);
      return;
    }
    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await api.checkAvailability({
          hall_id: watchedHallId,
          booking_date: watchedDate,
          start_time: watchedStart,
          end_time: watchedEnd,
          attendee_count: Number(watchedAttendees) || undefined,
        });
        setAvailability(res);
      } catch {
        setAvailability(null);
      } finally {
        setChecking(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [watchedHallId, watchedDate, watchedStart, watchedEnd, watchedAttendees]);

  const onSubmit = async (values: BookingForm) => {
    setSubmitError('');
    try {
      const res = await api.createBooking(values);
      toast({
        title: 'Booking request submitted!',
        description: `Status is Pending. Administrators have been notified for "${res.booking.event_name}".`,
        kind: 'success',
      });
      navigate(`/member/bookings/${res.booking.id}`);
    } catch (err: any) {
      setSubmitError(err.message || 'Could not submit booking request.');
      toast({ title: 'Booking blocked', description: err.message, kind: 'error' });
    }
  };

  return (
    <div>
      <PageHeader
        title="New Booking Request"
        description="Select a community hall, verify live availability, and submit your event details for administrator approval."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 lg:col-span-8">
          {submitError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Booking Request Could Not Be Submitted</p>
                <p className="text-xs">{submitError}</p>
              </div>
            </div>
          )}

          {/* Step 1: Hall, Date & Time */}
          <Card>
            <CardHeader>
              <CardTitle>Step 1 — Select Hall, Date &amp; Time Slot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="hall_id">Community Hall</Label>
                <Select id="hall_id" {...register('hall_id')}>
                  <option value="">Choose a community hall...</option>
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (Capacity: {h.capacity} • {formatCurrency(h.hourly_price)}/hr)
                    </option>
                  ))}
                </Select>
                {errors.hall_id && <p className="mt-1 text-xs text-red-600">{errors.hall_id.message}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="booking_date">Booking Date</Label>
                  <Input id="booking_date" type="date" min={todayInputDate()} {...register('booking_date')} />
                  {errors.booking_date && (
                    <p className="mt-1 text-xs text-red-600">{errors.booking_date.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="start_time">Start Time</Label>
                  <Input id="start_time" type="time" {...register('start_time')} />
                  {errors.start_time && (
                    <p className="mt-1 text-xs text-red-600">{errors.start_time.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="end_time">End Time</Label>
                  <Input id="end_time" type="time" {...register('end_time')} />
                  {errors.end_time && <p className="mt-1 text-xs text-red-600">{errors.end_time.message}</p>}
                </div>
              </div>

              {/* Live Availability Banner */}
              {watchedHallId && (
                <div
                  className={`rounded-lg border p-3.5 text-xs transition-colors ${
                    checking
                      ? 'border-slate-200 bg-slate-50 text-slate-600'
                      : availability?.available
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : availability
                      ? 'border-red-200 bg-red-50 text-red-900'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  {checking ? (
                    <p className="font-medium">Checking database for booking conflicts &amp; maintenance windows...</p>
                  ) : availability?.available ? (
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-semibold">Available for Reservation</p>
                        <p className="mt-0.5">{availability.reason}</p>
                      </div>
                    </div>
                  ) : availability ? (
                    <div className="flex items-start gap-2">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div>
                        <p className="font-semibold">Slot Unavailable</p>
                        <p className="mt-0.5">{availability.reason}</p>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Event & Contact Details */}
          <Card>
            <CardHeader>
              <CardTitle>Step 2 — Event &amp; Requester Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="event_name">Event Name</Label>
                  <Input id="event_name" placeholder="e.g., Annual Community Science Fair" {...register('event_name')} />
                  {errors.event_name && (
                    <p className="mt-1 text-xs text-red-600">{errors.event_name.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="event_type">Event Category</Label>
                  <Select id="event_type" {...register('event_type')}>
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input id="full_name" {...register('full_name')} />
                  {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
                </div>
                <div>
                  <Label htmlFor="contact_number">Contact Number</Label>
                  <Input id="contact_number" placeholder="+1 (555) 123-4567" {...register('contact_number')} />
                  {errors.contact_number && (
                    <p className="mt-1 text-xs text-red-600">{errors.contact_number.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="attendee_count">Expected Attendees</Label>
                  <Input id="attendee_count" type="number" min={1} {...register('attendee_count')} />
                  {errors.attendee_count && (
                    <p className="mt-1 text-xs text-red-600">{errors.attendee_count.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <Label htmlFor="additional_requirements">Additional Requirements (Optional)</Label>
                <Textarea
                  id="additional_requirements"
                  placeholder="Audio/visual setup, seating arrangement, wheelchair ramp access, catering drop-off..."
                  {...register('additional_requirements')}
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => navigate('/member/bookings')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full sm:w-auto"
                  loading={isSubmitting}
                  disabled={availability !== null && !availability.available}
                >
                  <CalendarCheck className="h-4 w-4" />
                  Submit Booking Request
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* Live Summary Panel */}
        <div className="space-y-4 lg:col-span-4">
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle>Reservation Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedHall ? (
                <>
                  <img
                    src={selectedHall.image_url}
                    alt={selectedHall.name}
                    className="aspect-[16/9] w-full rounded-lg object-cover"
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-navy-900">{selectedHall.name}</h3>
                      <StatusBadge status={selectedHall.availability_status} />
                    </div>
                    <p className="text-xs text-slate-500">{selectedHall.location}</p>
                  </div>
                  <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Users className="h-3.5 w-3.5" /> Capacity
                      </span>
                      <span className="font-semibold">Max {selectedHall.capacity} guests</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Clock className="h-3.5 w-3.5" /> Slot
                      </span>
                      <span className="font-semibold">
                        {watchedDate} • {formatTime(watchedStart)}–{formatTime(watchedEnd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <DollarSign className="h-3.5 w-3.5" /> Hourly Rate
                      </span>
                      <span className="font-semibold">
                        {selectedHall.hourly_price > 0 ? `${formatCurrency(selectedHall.hourly_price)} / hr` : 'Free'}
                      </span>
                    </div>
                    {availability?.estimated_cost !== undefined && (
                      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
                        <span className="font-semibold text-navy-900">Estimated Total</span>
                        <span className="font-bold text-[#1d63b8]">
                          {formatCurrency(availability.estimated_cost)}
                        </span>
                      </div>
                    )}
                  </div>

                  {availability?.day_slots && availability.day_slots.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Existing Slots on {watchedDate}
                      </p>
                      <div className="space-y-1.5">
                        {availability.day_slots.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="font-medium text-slate-700">
                              {formatTime(s.start_time)} – {formatTime(s.end_time)}
                            </span>
                            <StatusBadge status={s.status} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Select a community hall to view photos, capacity limits, pricing, and existing time slots.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
