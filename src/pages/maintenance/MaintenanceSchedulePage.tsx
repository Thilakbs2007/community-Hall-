import { CalendarView } from '@/components/CalendarView';
import { PageHeader } from '@/components/ui';

export function MaintenanceSchedulePage() {
  return (
    <div>
      <PageHeader
        title="Maintenance Schedule Calendar"
        description="See scheduled maintenance windows alongside hall reservation holds to coordinate facility access."
      />
      <CalendarView />
    </div>
  );
}
