import { useNavigate } from 'react-router-dom';
import { CalendarView } from '@/components/CalendarView';
import { PageHeader } from '@/components/ui';
import { todayInputDate } from '@/lib/utils';
import { useToast } from '@/contexts/ToastContext';

export function MemberCalendarPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSelectDate = (dateStr: string, hallId: string) => {
    if (dateStr < todayInputDate()) {
      toast({ title: 'Past date selected', description: 'Please choose today or a future date.', kind: 'error' });
      return;
    }
    const qs = new URLSearchParams({ date: dateStr });
    if (hallId) qs.set('hallId', hallId);
    navigate(`/member/bookings/new?${qs.toString()}`);
  };

  return (
    <div>
      <PageHeader
        title="Availability Calendar"
        description="Inspect approved bookings, pending holds, and maintenance blocks across all community halls."
      />
      <CalendarView onSelectAvailableDate={handleSelectDate} />
    </div>
  );
}
