import { Link } from 'react-router-dom';
import { ShieldCheck, Database, Layers, CalendarDays, Wrench, BarChart3, ArrowRight } from 'lucide-react';
import { Card, CardContent, Button } from '@/components/ui';

export function AboutPage() {
  const stack = [
    { label: 'Frontend', items: 'React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons' },
    { label: 'Scheduling & Viz', items: 'FullCalendar (Month/Week), Recharts Analytics' },
    { label: 'Forms & Validation', items: 'React Hook Form + Zod Schema Validation' },
    { label: 'Backend API', items: 'Node.js, Express.js REST API, Role-Based Auth Middleware' },
    { label: 'Database', items: 'Supabase PostgreSQL, Row Level Security (RLS), Advisory-Lock RPCs' },
  ];

  const pillars = [
    {
      icon: ShieldCheck,
      title: 'Role-Based Security',
      text: 'Strict isolation for Administrators, Community Members, and Maintenance Staff enforced across both API routes and PostgreSQL RLS policies.',
    },
    {
      icon: CalendarDays,
      title: 'Transactional Conflict Guard',
      text: 'PostgreSQL exclusion constraints and advisory locks eliminate race conditions when overlapping reservations or approvals arrive concurrently.',
    },
    {
      icon: Wrench,
      title: 'Coordinated Maintenance',
      text: 'Scheduled and in-progress maintenance tasks automatically block member bookings and keep staff updated with assigned task notes.',
    },
    {
      icon: BarChart3,
      title: 'Live Database Analytics',
      text: 'Every KPI card, monthly booking chart, utilization bar graph, and status breakdown is calculated directly from live persisted records.',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 px-3 py-1 text-xs font-semibold text-navy-900">
          <Layers className="h-3.5 w-3.5" />
          Academic Engineering Project
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
          About the CivicHall Management System
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          CivicHall is a full-stack Community Hall Booking &amp; Management platform designed to modernize
          civic venue administration, prevent scheduling conflicts, improve transparency for community
          members, and streamline facility maintenance workflows.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <Card key={p.title}>
              <CardContent className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-900">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-navy-900">{p.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{p.text}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mt-10">
        <CardContent className="p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#1d63b8]" />
            <h2 className="text-lg font-bold text-navy-900">System Architecture &amp; Technology Stack</h2>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {stack.map((row) => (
              <div key={row.label} className="grid gap-2 py-3 sm:grid-cols-12">
                <span className="text-sm font-semibold text-navy-900 sm:col-span-3">{row.label}</span>
                <span className="text-sm text-slate-600 sm:col-span-9">{row.items}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/halls">
              <Button variant="primary">
                Explore Halls
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline">Open Role Dashboard</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
