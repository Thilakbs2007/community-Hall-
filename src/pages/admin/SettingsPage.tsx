import { useEffect, useState } from 'react';
import { Save, Database, MapPin, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { PageHeader, Card, CardHeader, CardTitle, CardContent, Label, Input, Button, Badge, PageLoader } from '@/components/ui';

export function SettingsPage() {
  const { mode } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [placesStatus, setPlacesStatus] = useState<{ google_maps_enabled: boolean; label: string } | null>(null);
  const [testingMaps, setTestingMaps] = useState(false);
  const [mapsTestResult, setMapsTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [form, setForm] = useState({
    organization_name: 'CivicHall Community Center',
    contact_email: 'admin@civichall.local',
    contact_phone: '+1 (555) 200-1000',
    opening_time: '07:00',
    closing_time: '22:00',
    max_advance_days: 180,
    cancellation_notice_hours: 24,
    require_admin_approval: true,
  });

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        if (res.settings) {
          setForm({
            organization_name: res.settings.organization_name,
            contact_email: res.settings.contact_email,
            contact_phone: res.settings.contact_phone,
            opening_time: res.settings.opening_time.slice(0, 5),
            closing_time: res.settings.closing_time.slice(0, 5),
            max_advance_days: res.settings.max_advance_days,
            cancellation_notice_hours: res.settings.cancellation_notice_hours,
            require_admin_approval: res.settings.require_admin_approval,
          });
        }
      })
      .finally(() => setLoading(false));
    api.placesStatus().then(setPlacesStatus).catch(() => {});
  }, []);

  const handleTestGoogleMaps = async () => {
    setTestingMaps(true);
    setMapsTestResult(null);
    try {
      const res = await api.testPlacesConnection();
      setMapsTestResult(res);
      toast({
        title: res.ok ? 'Google Maps API Connected' : 'Google Maps Key Needed',
        description: res.message,
        kind: res.ok ? 'success' : 'info',
      });
    } catch (err: any) {
      setMapsTestResult({ ok: false, message: err.message });
    } finally {
      setTestingMaps(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings(form);
      toast({ title: 'System settings saved', kind: 'success' });
    } catch (err: any) {
      toast({ title: 'Save failed', description: err.message, kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader message="Loading system settings..." />;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="System Settings"
        description="Configure community center details, operating hours, and booking policies."
      />

      <Card className="border-slate-200 bg-slate-50/70">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-navy-900" />
            <div>
              <p className="text-sm font-semibold text-navy-900">Active Data Backend</p>
              <p className="text-xs text-slate-500">
                {mode === 'supabase'
                  ? 'Connected to live Supabase PostgreSQL database with RLS and transactional RPCs.'
                  : 'Running in persistent Demo Mode (server/data/store.json). Set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in .env to switch.'}
              </p>
            </div>
          </div>
          <Badge tone={mode === 'supabase' ? 'green' : 'amber'}>
            {mode === 'supabase' ? 'Supabase PostgreSQL' : 'Demo Mode'}
          </Badge>
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-slate-50/70">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5 text-[#1d63b8]" />
              <div>
                <p className="text-sm font-semibold text-navy-900">Google Maps Places API (New)</p>
                <p className="text-xs text-slate-500">
                  {placesStatus?.google_maps_enabled
                    ? 'Active: Extracting real-time hall data, ratings, reviews, and live Google photos.'
                    : 'Not configured yet. Add GOOGLE_MAPS_API_KEY in .env (server-only) and restart the server.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={placesStatus?.google_maps_enabled ? 'green' : 'blue'}>
                {placesStatus?.google_maps_enabled ? 'Google Maps Live' : 'OSM Fallback'}
              </Badge>
              <Button variant="outline" size="sm" onClick={handleTestGoogleMaps} loading={testingMaps}>
                Test Key
              </Button>
            </div>
          </div>

          {mapsTestResult && (
            <div
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                mapsTestResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {mapsTestResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>{mapsTestResult.message}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Booking &amp; Organization Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="orgName">Organization Name</Label>
              <Input
                id="orgName"
                value={form.organization_name}
                onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="orgEmail">Contact Email</Label>
                <Input
                  id="orgEmail"
                  type="email"
                  value={form.contact_email}
                  onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="orgPhone">Contact Phone</Label>
                <Input
                  id="orgPhone"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="openTime">Facility Opening Time</Label>
                <Input
                  id="openTime"
                  type="time"
                  value={form.opening_time}
                  onChange={(e) => setForm({ ...form, opening_time: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="closeTime">Facility Closing Time</Label>
                <Input
                  id="closeTime"
                  type="time"
                  value={form.closing_time}
                  onChange={(e) => setForm({ ...form, closing_time: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="maxDays">Max Advance Booking (Days)</Label>
                <Input
                  id="maxDays"
                  type="number"
                  min={7}
                  max={730}
                  value={form.max_advance_days}
                  onChange={(e) => setForm({ ...form, max_advance_days: Number(e.target.value) })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="cancelHours">Cancellation Notice (Hours)</Label>
                <Input
                  id="cancelHours"
                  type="number"
                  min={0}
                  max={168}
                  value={form.cancellation_notice_hours}
                  onChange={(e) => setForm({ ...form, cancellation_notice_hours: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300"
                checked={form.require_admin_approval}
                onChange={(e) => setForm({ ...form, require_admin_approval: e.target.checked })}
              />
              Require administrator approval before confirming new booking requests
            </label>

            <div className="pt-3 border-t border-slate-100">
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                Save Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
