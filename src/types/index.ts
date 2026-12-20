export type UserRole = 'admin' | 'member' | 'maintenance';

export type BookingStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'Completed';

export type MaintenancePriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type MaintenanceStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  is_sample?: boolean;
  created_at?: string;
}

export interface DemoAccount {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface MaintenanceRecord {
  id: string;
  hall_id: string;
  assigned_staff_id: string | null;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  notes?: string;
  is_sample?: boolean;
  created_at?: string;
  hall_name?: string;
  hall_location?: string;
  hall_image_url?: string;
  assigned_staff_name?: string;
  assigned_staff_email?: string | null;
  impacted_approved_bookings?: number;
}

export interface Hall {
  id: string;
  name: string;
  description: string;
  location: string;
  capacity: number;
  image_url: string;
  facilities: string[];
  hourly_price: number;
  is_active: boolean;
  is_sample?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  google_place_id?: string | null;
  source?: 'manual' | 'google_maps' | 'openstreetmap';
  rating?: number | null;
  user_rating_count?: number | null;
  phone?: string;
  website_url?: string;
  google_maps_url?: string;
  created_at?: string;
  availability_status: 'Available' | 'Under Maintenance' | 'Inactive';
  maintenance_status: 'Operational' | 'Maintenance Scheduled' | 'Under Maintenance' | 'Inactive';
  active_maintenance_count: number;
  next_maintenance?: MaintenanceRecord | null;
  upcoming_maintenance?: MaintenanceRecord[];
  upcoming_reserved_slots?: {
    id: string;
    booking_date: string;
    start_time: string;
    end_time: string;
    status: BookingStatus;
    event_type: string;
  }[];
}

export interface Booking {
  id: string;
  user_id: string;
  hall_id: string;
  full_name: string;
  email: string;
  event_name: string;
  event_type: string;
  attendee_count: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  contact_number: string;
  additional_requirements: string;
  status: BookingStatus;
  admin_notes?: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  is_sample?: boolean;
  created_at: string;
  duration_hours: number;
  estimated_cost: number;
  hall_name: string;
  hall_location: string;
  hall_capacity: number;
  hall_image_url: string;
  hall_hourly_price: number;
  reviewer_name?: string | null;
  user_full_name?: string;
}

export interface AvailabilityResult {
  available: boolean;
  reason: string;
  conflicts: { start_time: string; end_time: string; status: BookingStatus }[];
  maintenance: { id: string; title: string; start_date: string; end_date: string; status: string; priority: string }[];
  day_slots: { id: string; start_time: string; end_time: string; status: BookingStatus }[];
  hall_capacity?: number;
  estimated_cost?: number;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
}

export interface SystemSettings {
  id: number;
  organization_name: string;
  contact_email: string;
  contact_phone: string;
  opening_time: string;
  closing_time: string;
  max_advance_days: number;
  cancellation_notice_hours: number;
  require_admin_approval: boolean;
  updated_at?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  allDay: boolean;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  extendedProps: {
    kind: 'booking' | 'maintenance';
    recordId: string | null;
    hallId: string;
    hallName: string;
    status: string;
    date?: string;
    startTime?: string;
    endTime?: string;
    eventName?: string;
    eventType?: string;
    requesterName?: string;
    attendeeCount?: number;
    contactNumber?: string;
    additionalRequirements?: string;
    title?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    priority?: string;
  };
}

export interface AdminAnalytics {
  summary: {
    totalHalls: number;
    availableHalls: number;
    totalBookings: number;
    pendingRequests: number;
    approvedBookings: number;
    completedBookings: number;
    rejectedBookings: number;
    activeMaintenance: number;
    totalUsers: number;
    estimatedRevenue: number;
  };
  monthlyBookings: { month: string; total: number; approved: number; pending: number; rejected: number }[];
  statusDistribution: { name: string; value: number; color: string }[];
  hallUtilization: { name: string; fullName: string; bookings: number; hours: number; revenue: number }[];
  maintenanceStats: { name: string; count: number }[];
  maintenanceByPriority: { name: string; count: number }[];
  recentRequests: Booking[];
  upcomingEvents: Booking[];
}

export interface MemberAnalytics {
  summary: {
    totalBookings: number;
    pendingRequests: number;
    approvedBookings: number;
    completedBookings: number;
    rejectedBookings: number;
    availableHalls: number;
  };
  upcomingBookings: Booking[];
  recentBookings: Booking[];
}

export interface MaintenanceAnalytics {
  summary: {
    assignedTotal: number;
    scheduled: number;
    inProgress: number;
    completed: number;
    urgentCount: number;
    hallsMonitored: number;
  };
  activeTasks: MaintenanceRecord[];
  upcomingSchedule: MaintenanceRecord[];
}

export interface NearbyPlace {
  external_id: string;
  google_place_id: string;
  source: 'google_maps' | 'openstreetmap';
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distance_km: number | null;
  rating: number | null;
  user_rating_count: number | null;
  phone: string;
  website_url: string;
  google_maps_url: string;
  image_url: string;
  types: string[];
  facilities: string[];
  listed_capacity?: number | null;
  open_now: boolean | null;
  weekday_hours: string[];
  imported_hall_id: string | null;
}

export interface PlacesSearchResult {
  provider: 'google_places' | 'openstreetmap';
  google_maps_enabled: boolean;
  notice: string | null;
  center: { lat: number; lng: number };
  radius_meters: number;
  count: number;
  places: NearbyPlace[];
}
