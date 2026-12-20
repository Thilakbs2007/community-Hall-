import type {
  AdminAnalytics,
  AvailabilityResult,
  Booking,
  CalendarEvent,
  DemoAccount,
  Hall,
  MaintenanceAnalytics,
  MaintenanceRecord,
  MemberAnalytics,
  NearbyPlace,
  NotificationItem,
  PlacesSearchResult,
  SystemSettings,
  UserProfile,
  UserRole,
} from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'civichall_auth_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      res.status || 502,
      'INVALID_API_RESPONSE',
      'API returned a non-JSON response. Please check that the backend server or VITE_API_BASE_URL is configured correctly.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error?.code || 'REQUEST_FAILED',
      data?.error?.message || `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export const api = {
  status: () => request<{ mode: 'supabase' | 'demo'; demoAccounts: DemoAccount[] }>('/status'),

  // Auth
  register: (payload: { full_name: string; email: string; phone?: string; password: string }) =>
    request<{ user: UserProfile; token: string; mode: 'supabase' | 'demo' }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: UserProfile; token: string; mode: 'supabase' | 'demo' }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: UserProfile; mode: 'supabase' | 'demo' }>('/auth/me'),
  updateProfile: (payload: { full_name: string; phone?: string }) =>
    request<{ user: UserProfile }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Halls
  listHalls: (params: { search?: string; minCapacity?: string | number; includeInactive?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.minCapacity) qs.set('minCapacity', String(params.minCapacity));
    if (params.includeInactive !== undefined) qs.set('includeInactive', String(params.includeInactive));
    const q = qs.toString();
    return request<{ halls: Hall[] }>(`/halls${q ? `?${q}` : ''}`);
  },
  getHall: (id: string) => request<{ hall: Hall }>(`/halls/${id}`),
  createHall: (payload: Partial<Hall>) =>
    request<{ hall: Hall }>('/halls', { method: 'POST', body: JSON.stringify(payload) }),
  updateHall: (id: string, payload: Partial<Hall>) =>
    request<{ hall: Hall }>(`/halls/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteHall: (id: string) => request<{ deleted: boolean }>(`/halls/${id}`, { method: 'DELETE' }),

  // Bookings & Availability
  checkAvailability: (payload: {
    hall_id: string;
    booking_date: string;
    start_time?: string;
    end_time?: string;
    attendee_count?: number;
  }) =>
    request<AvailabilityResult>('/bookings/check-availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listBookings: (params: { status?: string; hallId?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.hallId && params.hallId !== 'All') qs.set('hallId', params.hallId);
    if (params.search) qs.set('search', params.search);
    const q = qs.toString();
    return request<{ bookings: Booking[] }>(`/bookings${q ? `?${q}` : ''}`);
  },
  getBooking: (id: string) => request<{ booking: Booking }>(`/bookings/${id}`),
  createBooking: (payload: Record<string, unknown>) =>
    request<{ booking: Booking }>('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  approveBooking: (id: string, admin_notes = '') =>
    request<{ booking: Booking }>(`/bookings/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ admin_notes }),
    }),
  rejectBooking: (id: string, admin_notes = '') =>
    request<{ booking: Booking }>(`/bookings/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ admin_notes }),
    }),
  cancelBooking: (id: string) => request<{ booking: Booking }>(`/bookings/${id}/cancel`, { method: 'POST' }),
  completeBooking: (id: string) => request<{ booking: Booking }>(`/bookings/${id}/complete`, { method: 'POST' }),

  // Maintenance
  listMaintenance: (params: { assignedOnly?: boolean; status?: string; hallId?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.assignedOnly) qs.set('assignedOnly', 'true');
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.hallId && params.hallId !== 'All') qs.set('hallId', params.hallId);
    const q = qs.toString();
    return request<{ maintenance: MaintenanceRecord[] }>(`/maintenance${q ? `?${q}` : ''}`);
  },
  getMaintenance: (id: string) => request<{ maintenance: MaintenanceRecord }>(`/maintenance/${id}`),
  createMaintenance: (payload: Partial<MaintenanceRecord>) =>
    request<{ maintenance: MaintenanceRecord }>('/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMaintenance: (id: string, payload: Partial<MaintenanceRecord>) =>
    request<{ maintenance: MaintenanceRecord }>(`/maintenance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteMaintenance: (id: string) => request<{ deleted: boolean }>(`/maintenance/${id}`, { method: 'DELETE' }),

  // Calendar
  getCalendarEvents: (hallId?: string) => {
    const qs = hallId && hallId !== 'All' ? `?hallId=${encodeURIComponent(hallId)}` : '';
    return request<{ events: CalendarEvent[] }>(`/calendar/events${qs}`);
  },

  // Users
  listUsers: (role?: string) => {
    const qs = role && role !== 'All' ? `?role=${encodeURIComponent(role)}` : '';
    return request<{ users: UserProfile[] }>(`/users${qs}`);
  },
  listStaff: () => request<{ staff: UserProfile[] }>('/users/staff'),
  updateUserRole: (id: string, role: UserRole) =>
    request<{ user: UserProfile }>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  deleteUser: (id: string) => request<{ deleted: boolean }>(`/users/${id}`, { method: 'DELETE' }),

  // Analytics
  getAdminAnalytics: () => request<AdminAnalytics>('/analytics/admin'),
  getMemberAnalytics: () => request<MemberAnalytics>('/analytics/member'),
  getMaintenanceAnalytics: () => request<MaintenanceAnalytics>('/analytics/maintenance'),

  // Notifications
  listNotifications: () => request<{ notifications: NotificationItem[] }>('/notifications'),
  markNotificationRead: (id: string) =>
    request<{ notification: NotificationItem }>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),

  // Settings
  getSettings: () => request<{ settings: SystemSettings }>('/settings'),
  updateSettings: (payload: Omit<SystemSettings, 'id' | 'updated_at'>) =>
    request<{ settings: SystemSettings }>('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Real-time Nearby Places (Google Maps Places API / OpenStreetMap Fallback)
  placesStatus: () =>
    request<{ provider: 'google_places' | 'openstreetmap'; google_maps_enabled: boolean; label: string }>(
      '/places/status'
    ),
  testPlacesConnection: () =>
    request<{ ok: boolean; provider: string; sample_count?: number; with_photos?: number; message: string }>(
      '/places/test',
      { method: 'POST' }
    ),
  geocodeLocation: (q: string) =>
    request<{ location: { label: string; lat: number; lng: number; provider: string } }>(
      `/places/geocode?q=${encodeURIComponent(q)}`
    ),
  searchNearbyPlaces: (params: {
    lat: number;
    lng: number;
    radiusKm?: number;
    keyword?: string;
    category?: string;
  }) => {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      radiusKm: String(params.radiusKm || 10),
    });
    if (params.keyword) qs.set('keyword', params.keyword);
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    return request<PlacesSearchResult>(`/places/nearby?${qs.toString()}`);
  },
  importPlace: (place: Partial<NearbyPlace> & { capacity?: number; hourly_price?: number }) =>
    request<{ hall: Hall }>('/places/import', {
      method: 'POST',
      body: JSON.stringify(place),
    }),
  importBulkPlaces: (places: NearbyPlace[]) =>
    request<{ imported: Hall[]; count: number }>('/places/import-bulk', {
      method: 'POST',
      body: JSON.stringify({ places }),
    }),
};
