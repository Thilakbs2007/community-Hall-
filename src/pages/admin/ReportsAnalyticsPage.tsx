import { useEffect, useState } from 'react';
import { Download, DollarSign, Users, CalendarCheck, Wrench } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '@/services/api';
import type { AdminAnalytics } from '@/types';
import { formatCurrency, exportToCsv } from '@/lib/utils';
import {
  PageHeader,
  StatCard,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  PageLoader,
} from '@/components/ui';

export function ReportsAnalyticsPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAdminAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageLoader message="Generating live reports..." />;

  const handleExportUtilization = () => {
    exportToCsv(
      'civichall-utilization-report.csv',
      data.hallUtilization.map((u) => ({
        Hall: u.fullName,
        ConfirmedBookings: u.bookings,
        TotalHours: u.hours,
        EstimatedRevenueUSD: u.revenue,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Occupancy trends, estimated fee revenue, and maintenance breakdowns computed from live records."
        actions={
          <Button variant="outline" onClick={handleExportUtilization}>
            <Download className="h-4 w-4" />
            Export Utilization CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Estimated Revenue"
          value={formatCurrency(data.summary.estimatedRevenue)}
          sublabel="Approved & completed bookings"
          icon={DollarSign}
          tone="green"
        />
        <StatCard
          label="Completed Events"
          value={data.summary.completedBookings}
          icon={CalendarCheck}
          tone="blue"
        />
        <StatCard
          label="Registered Users"
          value={data.summary.totalUsers}
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Active Maintenance"
          value={data.summary.activeMaintenance}
          icon={Wrench}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>6-Month Booking Volume Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyBookings} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="total" name="Total Requests" stroke="#0f2942" fill="#0f2942" fillOpacity={0.12} strokeWidth={2} />
                  <Area type="monotone" dataKey="approved" name="Approved / Completed" stroke="#059669" fill="#059669" fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Maintenance Tasks by Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.maintenanceByPriority} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="count" name="Maintenance Records" fill="#1d63b8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Hall Utilization Breakdown</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Community Hall</th>
                <th className="px-5 py-3 text-right">Confirmed Bookings</th>
                <th className="px-5 py-3 text-right">Total Hours</th>
                <th className="px-5 py-3 text-right">Estimated Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.hallUtilization.map((row) => (
                <tr key={row.fullName} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-navy-900">{row.fullName}</td>
                  <td className="px-5 py-3 text-right text-slate-700">{row.bookings}</td>
                  <td className="px-5 py-3 text-right text-slate-700">{row.hours} hrs</td>
                  <td className="px-5 py-3 text-right font-semibold text-emerald-700">
                    {formatCurrency(row.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
