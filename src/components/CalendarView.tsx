import { useEffect, useState, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { EventClickArg } from '@fullcalendar/core';
import type { DateClickArg } from '@fullcalendar/interaction';
import { Calendar as CalendarIcon, Clock, MapPin, Users, Wrench, Phone, FileText } from 'lucide-react';
import { api } from '@/services/api';
import type { CalendarEvent, Hall } from '@/types';
import { formatDate, formatTime } from '@/lib/utils';
import { Card, CardContent, Select, Dialog, StatusBadge, Button, PageLoader } from '@/components/ui';

export function CalendarView({
  onSelectAvailableDate,
  initialHallId = 'All',
  isAdmin = false,
  onNavigateToBooking,
}: {
  onSelectAvailableDate?: (dateStr: string, hallId: string) => void;
  initialHallId?: string;
  isAdmin?: boolean;
  onNavigateToBooking?: (bookingId: string) => void;
}) {
  const [halls, setHalls] = useState<Hall[]>([]);
  const [hallId, setHallId] = useState(initialHallId);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, eRes] = await Promise.all([
        api.listHalls({ includeInactive: false }),
        api.getCalendarEvents(hallId),
      ]);
      setHalls(hRes.halls);
      setEvents(eRes.events);
    } finally {
      setLoading(false);
    }
  }, [hallId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEventClick = (info: EventClickArg) => {
    const found = events.find((e) => e.id === info.event.id);
    if (found) setSelectedEvent(found);
  };

  const handleDateClick = (info: DateClickArg) => {
    if (!onSelectAvailableDate) return;
    const dateStr = info.dateStr.slice(0, 10);
    onSelectAvailableDate(dateStr, hallId === 'All' ? '' : hallId);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
              Approved Booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d97706]" />
              Pending Hold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#dc2626]" />
              Active Maintenance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#475569]" />
              Scheduled Maintenance
            </span>
          </div>

          <div className="flex items-center gap-2 sm:w-64">
            <Select value={hallId} onChange={(e) => setHallId(e.target.value)} aria-label="Filter calendar by hall">
              <option value="All">All Community Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <PageLoader message="Loading schedule calendar..." />
          ) : (
            <div className="touch-scroll-x">
              <div className="min-w-[580px]">
                <FullCalendar
                  plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                  initialView="dayGridMonth"
                  headerToolbar={{
                    left: 'prev,next today',
                    center: 'title',
                    right: 'dayGridMonth,timeGridWeek',
                  }}
                  events={events}
                  eventClick={handleEventClick}
                  dateClick={handleDateClick}
                  height="auto"
                  eventDisplay="block"
                  dayMaxEvents={3}
                  slotMinTime="06:00:00"
                  slotMaxTime="23:00:00"
                  selectable={Boolean(onSelectAvailableDate)}
                />
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-400 sm:hidden">
                Swipe left or right to view all days of the calendar
              </p>
            </div>
          )}
          {onSelectAvailableDate && (
            <p className="mt-3 text-xs text-slate-500">
              Tip: Click any available future date on the calendar to start a booking request for that date.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Event Details Modal */}
      <Dialog
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={
          selectedEvent?.extendedProps.kind === 'maintenance'
            ? 'Maintenance Window Details'
            : selectedEvent?.extendedProps.eventName || 'Booking Details'
        }
        description={selectedEvent?.extendedProps.hallName}
      >
        {selectedEvent && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge status={selectedEvent.extendedProps.status} />
              {selectedEvent.extendedProps.kind === 'maintenance' && selectedEvent.extendedProps.priority && (
                <StatusBadge status={selectedEvent.extendedProps.priority} />
              )}
            </div>

            {selectedEvent.extendedProps.kind === 'maintenance' ? (
              <div className="space-y-3 text-sm text-slate-700">
                <div className="flex items-start gap-2.5">
                  <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="font-semibold text-navy-900">{selectedEvent.extendedProps.title}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {selectedEvent.extendedProps.description || 'Scheduled facility maintenance.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-xs">
                  <CalendarIcon className="h-4 w-4 text-slate-400" />
                  <span>
                    {formatDate(selectedEvent.extendedProps.startDate)} —{' '}
                    {formatDate(selectedEvent.extendedProps.endDate)}
                  </span>
                </div>
                <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  Community hall bookings are automatically blocked during active maintenance windows.
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  <span className="font-medium">{selectedEvent.extendedProps.hallName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-slate-400" />
                  <span>{formatDate(selectedEvent.extendedProps.date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span>
                    {formatTime(selectedEvent.extendedProps.startTime)} –{' '}
                    {formatTime(selectedEvent.extendedProps.endTime)}
                  </span>
                </div>

                {selectedEvent.extendedProps.requesterName && (
                  <>
                    <div className="my-2 border-t border-slate-100" />
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-slate-400" />
                      <span>
                        {selectedEvent.extendedProps.requesterName} • {selectedEvent.extendedProps.attendeeCount}{' '}
                        attendees ({selectedEvent.extendedProps.eventType})
                      </span>
                    </div>
                    {selectedEvent.extendedProps.contactNumber && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-slate-400" />
                        <span>{selectedEvent.extendedProps.contactNumber}</span>
                      </div>
                    )}
                    {selectedEvent.extendedProps.additionalRequirements && (
                      <div className="flex items-start gap-2">
                        <FileText className="mt-0.5 h-4 w-4 text-slate-400" />
                        <span className="text-slate-600">{selectedEvent.extendedProps.additionalRequirements}</span>
                      </div>
                    )}
                  </>
                )}

                {!selectedEvent.extendedProps.requesterName && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                    Detailed requester information is visible only to administrators and the booking owner.
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button variant="outline" size="sm" onClick={() => setSelectedEvent(null)}>
                Close
              </Button>
              {isAdmin &&
                selectedEvent.extendedProps.kind === 'booking' &&
                selectedEvent.extendedProps.recordId &&
                onNavigateToBooking && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const id = selectedEvent.extendedProps.recordId!;
                      setSelectedEvent(null);
                      onNavigateToBooking(id);
                    }}
                  >
                    Manage Booking
                  </Button>
                )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
