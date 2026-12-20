import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, Menu, X, LogOut, LayoutDashboard, Database } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn, roleDashboardPath } from '@/lib/utils';
import { Button } from '@/components/ui';

export function PublicLayout() {
  const { user, mode, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Browse Halls', to: '/halls' },
    { label: 'Nearby Halls', to: '/nearby' },
    { label: 'About System', to: '/about' },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f6f9]">
      {mode === 'demo' && (
        <div className="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-medium leading-snug text-amber-900 sm:text-xs">
          <span className="inline-flex flex-wrap items-center justify-center gap-1">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Demo Mode:</strong> Using persistent local sample data.
            </span>
          </span>
        </div>
      )}
      {mode === 'offline' && (
        <div className="border-b border-red-200 bg-red-50 px-3 py-1.5 text-center text-[11px] font-medium leading-snug text-red-900 sm:text-xs">
          <span>
            <strong>API Not Connected:</strong> Backend server is unreachable. Deploy{' '}
            <code className="rounded bg-red-100 px-1 py-0.5 text-[10px]">server/index.js</code> and set{' '}
            <code className="rounded bg-red-100 px-1 py-0.5 text-[10px]">VITE_API_BASE_URL</code>.
          </span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3.5 sm:h-16 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-navy-900">CivicHall</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Booking System
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-navy-50 text-navy-900'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link to={roleDashboardPath(user.role)}>
                  <Button variant="primary" size="sm">
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-navy-50 text-navy-900' : 'text-slate-600'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="my-2 border-t border-slate-100" />
              {user ? (
                <>
                  <Link
                    to={roleDashboardPath(user.role)}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-navy-900 px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Go to Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-slate-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg bg-navy-900 px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-900">CivicHall Booking &amp; Management System</p>
              <p className="text-xs text-slate-500">
                Centralized reservation, conflict prevention &amp; facility maintenance platform.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-500">
            <Link to="/" className="hover:text-navy-900">Home</Link>
            <Link to="/halls" className="hover:text-navy-900">Browse Halls</Link>
            <Link to="/about" className="hover:text-navy-900">About System</Link>
            <Link to="/login" className="hover:text-navy-900">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
