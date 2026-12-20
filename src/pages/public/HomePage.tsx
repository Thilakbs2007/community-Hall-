import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  ShieldCheck,
  Wrench,
  Clock,
  Building2,
  Users,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { api } from '@/services/api';
import type { Hall } from '@/types';
import { HallCard } from '@/components/HallCard';
import { Button, Skeleton } from '@/components/ui';

export function HomePage() {
  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listHalls({ includeInactive: false })
      .then((res) => setHalls(Array.isArray(res?.halls) ? res.halls : []))
      .catch(() => setHalls([]))
      .finally(() => setLoading(false));
  }, []);

  const totalCapacity = halls.reduce((sum, h) => sum + h.capacity, 0);
  const availableCount = halls.filter((h) => h.availability_status === 'Available').length;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 opacity-20">
          <img
            src="/images/grand-heritage-hall.jpg"
            alt="Grand Heritage Hall"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:gap-10 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-blue-100 sm:text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Conflict-Free Community Scheduling
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight sm:mt-5 sm:text-4xl lg:text-5xl">
              Discover &amp; Reserve Community Halls with Complete Transparency
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:mt-4 sm:text-lg">
              CivicHall replaces manual registers with real-time calendar availability, transactional
              double-booking protection, streamlined administrative approvals, and coordinated facility
              maintenance.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
              <Link to="/halls" className="w-full sm:w-auto">
                <Button variant="accent" size="lg" className="w-full sm:w-auto">
                  Browse Community Halls
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/nearby" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full border-white/30 bg-white/10 text-white hover:bg-white/20 sm:w-auto"
                >
                  <MapPin className="h-4 w-4" />
                  Find Halls Near Me
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5">
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <Building2 className="h-5 w-5 text-blue-300 sm:h-6 sm:w-6" />
              <p className="mt-2.5 text-2xl font-bold sm:mt-3 sm:text-3xl">{loading ? '—' : halls.length}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-200 sm:mt-1 sm:text-xs">Active Halls</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <CalendarCheck className="h-5 w-5 text-emerald-300 sm:h-6 sm:w-6" />
              <p className="mt-2.5 text-2xl font-bold sm:mt-3 sm:text-3xl">{loading ? '—' : availableCount}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-200 sm:mt-1 sm:text-xs">Available Today</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <Users className="h-5 w-5 text-amber-300 sm:h-6 sm:w-6" />
              <p className="mt-2.5 text-2xl font-bold sm:mt-3 sm:text-3xl">{loading ? '—' : totalCapacity.toLocaleString()}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-200 sm:mt-1 sm:text-xs">Guest Capacity</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <ShieldCheck className="h-5 w-5 text-sky-300 sm:h-6 sm:w-6" />
              <p className="mt-2.5 text-2xl font-bold sm:mt-3 sm:text-3xl">100%</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-200 sm:mt-1 sm:text-xs">Conflict Guard</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Halls */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-navy-900">Featured Community Halls</h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore modern venues equipped for conferences, cultural gatherings, workshops, and banquets.
            </p>
          </div>
          <Link
            to="/halls"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d63b8] hover:text-navy-900"
          >
            View all halls
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-96 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {halls.slice(0, 6).map((hall) => (
              <HallCard key={hall.id} hall={hall} detailPathPrefix="/halls" bookPath="/member/bookings/new" />
            ))}
          </div>
        )}
      </section>

      {/* Platform Highlights */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-navy-900">How CivicHall Works</h2>
            <p className="mt-2 text-sm text-slate-600">
              Role-based workflows connecting community members, administrators, and maintenance teams.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-white">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">Real-Time Availability</h3>
              <p className="mt-2 text-sm text-slate-600">
                Inspect live monthly and weekly schedules powered by FullCalendar. Pending holds, approved
                reservations, and maintenance windows are checked automatically.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1d63b8] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">Transactional Approval</h3>
              <p className="mt-2 text-sm text-slate-600">
                Backend and PostgreSQL advisory locks prevent overlapping bookings even when two requests
                are submitted or approved simultaneously.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <Wrench className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">Integrated Maintenance</h3>
              <p className="mt-2 text-sm text-slate-600">
                Administrators schedule facility upkeep and assign staff. Blocked dates immediately stop
                conflicting reservations while staff track completion notes.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
