import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  LayoutDashboard,
  CalendarDays,
  PlusCircle,
  ClipboardList,
  User,
  Users,
  Wrench,
  BarChart3,
  Settings,
  Inbox,
  Menu,
  X,
  Bell,
  LogOut,
  CheckCheck,
  Database,
  Globe,
  MapPin,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import type { NotificationItem } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui';

interface NavLinkItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const ADMIN_NAV: NavLinkItem[] = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Hall Management', to: '/admin/halls', icon: Building2, end: true },
  { label: 'Import Nearby Halls', to: '/admin/nearby', icon: MapPin },
  { label: 'Add New Hall', to: '/admin/halls/new', icon: PlusCircle },
  { label: 'Booking Requests', to: '/admin/requests', icon: Inbox },
  { label: 'All Bookings', to: '/admin/bookings', icon: ClipboardList },
  { label: 'Booking Calendar', to: '/admin/calendar', icon: CalendarDays },
  { label: 'Maintenance', to: '/admin/maintenance', icon: Wrench },
  { label: 'User Management', to: '/admin/users', icon: Users },
  { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

const MEMBER_NAV: NavLinkItem[] = [
  { label: 'Overview', to: '/member', icon: LayoutDashboard, end: true },
  { label: 'Browse Halls', to: '/member/halls', icon: Building2 },
  { label: 'Nearby Halls', to: '/member/nearby', icon: MapPin },
  { label: 'Availability Calendar', to: '/member/calendar', icon: CalendarDays },
  { label: 'New Booking', to: '/member/bookings/new', icon: PlusCircle },
  { label: 'My Bookings', to: '/member/bookings', icon: ClipboardList, end: true },
  { label: 'Profile', to: '/member/profile', icon: User },
];

const MAINTENANCE_NAV: NavLinkItem[] = [
  { label: 'Overview', to: '/maintenance', icon: LayoutDashboard, end: true },
  { label: 'Assigned Tasks', to: '/maintenance/tasks', icon: Wrench },
  { label: 'Maintenance Schedule', to: '/maintenance/schedule', icon: CalendarDays },
];

export function DashboardLayout() {
  const { user, mode, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const navItems =
    user?.role === 'admin'
      ? ADMIN_NAV
      : user?.role === 'maintenance'
      ? MAINTENANCE_NAV
      : MEMBER_NAV;

  const roleLabel =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'maintenance'
      ? 'Maintenance Staff'
      : 'Community Member';

  const loadNotifications = async () => {
    try {
      const res = await api.listNotifications();
      setNotifications(res.notifications);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const markOneRead = async (id: string) => {
    await api.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1d63b8] text-white">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white">CivicHall</span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              {roleLabel}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#1d63b8] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-1">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Globe className="h-4 w-4" />
          Public Portal
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f6f9]">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-navy-950/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full w-64 max-w-[80vw]">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white px-3 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="flex items-center gap-2 lg:hidden">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-navy-900 text-white">
                <Building2 className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight text-navy-900">CivicHall</span>
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <Badge tone="blue">{roleLabel}</Badge>
              {mode === 'demo' && (
                <Badge tone="amber">
                  <Database className="h-3 w-3" />
                  Demo Mode
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-navy-900"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} />
                  <div className="fixed left-3 right-3 top-16 z-30 rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <span className="text-sm font-semibold text-navy-900">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d63b8] hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-500">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markOneRead(n.id)}
                            className={cn(
                              'block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50',
                              !n.is_read && 'bg-blue-50/40'
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-navy-900">{n.title}</span>
                              {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#1d63b8]" />}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                {user?.full_name
                  ?.split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <p className="text-xs font-semibold text-navy-900">{user?.full_name}</p>
                <p className="text-[11px] text-slate-500">{user?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 py-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          <Outlet />
        </main>

        {/* Native-style Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
        >
          <div className="grid h-14 grid-cols-5 items-center">
            {(user?.role === 'admin'
              ? [
                  { label: 'Home', to: '/admin', icon: LayoutDashboard, end: true },
                  { label: 'Requests', to: '/admin/requests', icon: Inbox },
                  { label: 'Halls', to: '/admin/halls', icon: Building2, end: true },
                  { label: 'Nearby', to: '/admin/nearby', icon: MapPin },
                  { label: 'Calendar', to: '/admin/calendar', icon: CalendarDays },
                ]
              : user?.role === 'maintenance'
              ? [
                  { label: 'Home', to: '/maintenance', icon: LayoutDashboard, end: true },
                  { label: 'Tasks', to: '/maintenance/tasks', icon: Wrench },
                  { label: 'Schedule', to: '/maintenance/schedule', icon: CalendarDays },
                  { label: 'Portal', to: '/', icon: Globe, end: true },
                ]
              : [
                  { label: 'Home', to: '/member', icon: LayoutDashboard, end: true },
                  { label: 'Halls', to: '/member/halls', icon: Building2 },
                  { label: 'Nearby', to: '/member/nearby', icon: MapPin },
                  { label: 'Book', to: '/member/bookings/new', icon: PlusCircle },
                  { label: 'Bookings', to: '/member/bookings', icon: ClipboardList, end: true },
                ]
            ).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold transition-colors',
                      isActive ? 'text-[#1d63b8]' : 'text-slate-500 hover:text-navy-900'
                    )
                  }
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
            {user?.role === 'maintenance' && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-slate-500"
              >
                <Menu className="h-4.5 w-4.5" />
                <span>Menu</span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
