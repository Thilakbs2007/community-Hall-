import { useNavigate } from 'react-router-dom';
import { CalendarView } from '@/components/CalendarView';
import { PageHeader } from '@/components/ui';

export function AdminCalendarPage() {
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader
        title="Master Booking Calendar"
        description="View approved reservations, pending holds, and maintenance windows across all halls. Click any booking for full details."
      />
      <CalendarView
        isAdmin
        onNavigateToBooking={(bookingId) => navigate(`/admin/bookings/${bookingId}`)}
      />
    </div>
  );
}
