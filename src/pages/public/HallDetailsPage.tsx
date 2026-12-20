import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Wrench,
  DollarSign,
  Star,
  Phone,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { api } from '@/services/api';
import type { AvailabilityResult, Hall } from '@/types';
import { LocationMap } from '@/components/LocationMap';
import { formatCurrency, formatDate, formatTime, todayInputDate, addDaysInputDate } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  Badge,
  Button,
  Input,
  Label,
  PageLoader,
} from '@/components/ui';

export function HallDetailsPage({ embedded = false }: { embedded?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hall, setHall] = useState<Hall | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick availability checker
  const [checkDate, setCheckDate] = useState(addDaysInputDate(3));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
  const [mapMode, setMapMode] = useState<'google' | 'pin'>('google');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getHall(id)
      .then((res) => setHall(res.hall))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hall) return;
    setChecking(true);
    setAvailability(null);
    try {
      const res = await api.checkAvailability({
        hall_id: hall.id,
        booking_date: checkDate,
        start_time: startTime,
        end_time: endTime,
      });
      setAvailability(res);
    } finally {
      setChecking(false);
    }
  };

  if (loading) {
    return (
      <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-10'}>
        <PageLoader message="Loading hall details..." />
      </div>
    );
  }

  if (error || !hall) {
    return (
      <div className={embedded ? '' : 'mx-auto max-w-3xl px-4 py-16 text-center'}>
        <h2 className="text-xl font-bold text-navy-900">Hall Not Found</h2>
        <p className="mt-2 text-sm text-slate-600">{error || 'This hall does not exist.'}</p>
        <Button className="mt-4" onClick={() => navigate(embedded ? '/member/halls' : '/halls')}>
          Back to Browse Halls
        </Button>
      </div>
    );
  }

  return (
    <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'}>
      <Link
        to={embedded ? '/member/halls' : '/halls'}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Community Halls
      </Link>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Main Hall Info */}
        <div className="space-y-5 lg:col-span-8 lg:space-y-6">
          <Card className="overflow-hidden">
            <div className="relative aspect-[16/10] w-full bg-slate-100 sm:aspect-[16/9]">
              <img src={hall.image_url} alt={hall.name} className="h-full w-full object-cover" />
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5 sm:left-4 sm:top-4 sm:gap-2">
                <StatusBadge status={hall.availability_status} />
                {hall.is_sample && <Badge tone="navy">Sample Venue</Badge>}
              </div>
            </div>
            <CardContent className="p-4 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-navy-900">{hall.name}</h1>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {hall.location}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
                      <Users className="h-4 w-4 text-slate-400" />
                      Capacity: {hall.capacity} guests
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
                      <DollarSign className="h-4 w-4 text-slate-400" />
                      {hall.hourly_price > 0 ? `${formatCurrency(hall.hourly_price)} / hour` : 'Free Civic Use'}
                    </span>
                    {hall.rating != null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                        {Number(hall.rating).toFixed(1)}
                        {hall.user_rating_count ? ` (${hall.user_rating_count} reviews)` : ''}
                      </span>
                    )}
                  </div>
                  {(hall.phone || hall.website_url || hall.google_maps_url) && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                      {hall.phone && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {hall.phone}
                        </span>
                      )}
                      {hall.website_url && (
                        <a
                          href={hall.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1d63b8] hover:underline"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          Official Website
                        </a>
                      )}
                      {hall.google_maps_url && (
                        <a
                          href={hall.google_maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1d63b8] hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open in Google Maps
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Description</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{hall.description}</p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Facilities &amp; Amenities
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {hall.facilities.map((facility) => (
                    <div
                      key={facility}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      {facility}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Embedded Location Map for Geotagged / Imported Venues */}
          {hall.latitude != null && hall.longitude != null && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-[#1d63b8]" />
                  Venue Location Map
                </CardTitle>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setMapMode('google')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        mapMode === 'google' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'
                      }`}
                    >
                      Google Maps
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapMode('pin')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        mapMode === 'pin' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'
                      }`}
                    >
                      Pin Map
                    </button>
                  </div>
                  {hall.google_maps_url && (
                    <a
                      href={hall.google_maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d63b8] hover:underline"
                    >
                      Directions
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {mapMode === 'google' ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <iframe
                      title={`Google Maps — ${hall.name}`}
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(
                        `${hall.name}, ${hall.latitude},${hall.longitude}`
                      )}&z=16&output=embed`}
                      className="h-[320px] w-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <LocationMap
                    center={{ lat: hall.latitude, lng: hall.longitude }}
                    showUserMarker={false}
                    heightClass="h-[320px]"
                    markers={[
                      {
                        id: hall.id,
                        name: hall.name,
                        address: hall.location,
                        lat: hall.latitude,
                        lng: hall.longitude,
                        rating: hall.rating,
                        imported: true,
                        googleMapsUrl: hall.google_maps_url,
                      },
                    ]}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {/* Upcoming Maintenance & Reserved Slots */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Wrench className="h-4 w-4 text-amber-600" />
                  Upcoming Maintenance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {hall.upcoming_maintenance && hall.upcoming_maintenance.length > 0 ? (
                  hall.upcoming_maintenance.map((m) => (
                    <div key={m.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-amber-950">{m.title}</span>
                        <StatusBadge status={m.status} />
                      </div>
                      <p className="mt-1 text-amber-800">
                        {formatDate(m.start_date)} – {formatDate(m.end_date)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No upcoming maintenance windows scheduled.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-[#1d63b8]" />
                  Upcoming Reserved Slots
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {hall.upcoming_reserved_slots && hall.upcoming_reserved_slots.length > 0 ? (
                  hall.upcoming_reserved_slots.slice(0, 6).map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-navy-900">{formatDate(slot.booking_date)}</p>
                        <p className="text-slate-500">
                          {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                        </p>
                      </div>
                      <StatusBadge status={slot.status} />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No upcoming bookings on file for this hall.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Availability Checker Sidebar */}
        <div className="lg:col-span-4">
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#1d63b8]" />
                Check Availability
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCheck} className="space-y-4">
                <div>
                  <Label htmlFor="checkDate">Booking Date</Label>
                  <Input
                    id="checkDate"
                    type="date"
                    min={todayInputDate()}
                    value={checkDate}
                    onChange={(e) => setCheckDate(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="startTime">Start Time</Label>
                    <Input
                      id="startTime"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="endTime">End Time</Label>
                    <Input
                      id="endTime"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <Button type="submit" variant="outline" className="w-full" loading={checking}>
                  Check Slot Availability
                </Button>
              </form>

              {availability && (
                <div
                  className={`mt-4 rounded-lg border p-3.5 text-xs ${
                    availability.available
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {availability.available ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    )}
                    <div>
                      <p className="font-semibold">
                        {availability.available ? 'Time Slot Available!' : 'Time Slot Unavailable'}
                      </p>
                      <p className="mt-0.5 opacity-90">{availability.reason}</p>
                      {availability.available && availability.estimated_cost !== undefined && (
                        <p className="mt-2 font-semibold">
                          Estimated Fee: {formatCurrency(availability.estimated_cost)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-5 border-t border-slate-100 pt-4">
                <Link
                  to={`/member/bookings/new?hallId=${hall.id}&date=${checkDate}&start=${startTime}&end=${endTime}`}
                >
                  <Button variant="primary" size="lg" className="w-full" disabled={!hall.is_active}>
                    Request Booking for This Hall
                  </Button>
                </Link>
                <p className="mt-2 text-center text-[11px] text-slate-500">
                  Final conflicts are verified transactionally on submission and approval.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
