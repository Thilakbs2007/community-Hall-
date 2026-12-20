import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Pencil, Trash2, Users, MapPin, Search } from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import type { Hall } from '@/types';
import { formatCurrency } from '@/lib/utils';
import {
  PageHeader,
  Card,
  CardContent,
  Button,
  Input,
  StatusBadge,
  Badge,
  ConfirmDialog,
  PageLoader,
} from '@/components/ui';

export function HallManagementPage() {
  const { toast } = useToast();
  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Hall | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHalls = () => {
    setLoading(true);
    api
      .listHalls({ includeInactive: true, search })
      .then((res) => setHalls(res.halls))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(loadHalls, 150);
    return () => clearTimeout(t);
  }, [search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteHall(deleteTarget.id);
      toast({ title: 'Hall deleted', description: `${deleteTarget.name} was removed.`, kind: 'success' });
      setDeleteTarget(null);
      loadHalls();
    } catch (err: any) {
      toast({ title: 'Cannot delete hall', description: err.message, kind: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Hall Management"
        description="Create, update, monitor maintenance status, and manage community hall inventory."
        actions={
          <Link to="/admin/halls/new">
            <Button variant="primary">
              <PlusCircle className="h-4 w-4" />
              Add New Hall
            </Button>
          </Link>
        }
      />

      <Card className="mb-5">
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search halls by name, location, or facility..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader message="Loading halls..." />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {halls.map((h) => (
              <Card key={h.id} className="overflow-hidden">
                <div className="flex gap-3 p-3.5">
                  <img
                    src={h.image_url}
                    alt={h.name}
                    className="h-20 w-24 shrink-0 rounded-lg object-cover bg-slate-100"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-bold text-navy-900 text-sm">{h.name}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0" /> {h.location}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <Users className="h-3 w-3 text-slate-400" /> {h.capacity}
                      </span>
                      <span className="font-semibold text-navy-900">
                        {h.hourly_price > 0 ? `${formatCurrency(h.hourly_price)}/hr` : 'Free'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3.5 py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={h.availability_status} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link to={`/admin/halls/${h.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => setDeleteTarget(h)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Hall</th>
                    <th className="px-5 py-3.5">Capacity</th>
                    <th className="px-5 py-3.5">Rate</th>
                    <th className="px-5 py-3.5">Availability</th>
                    <th className="px-5 py-3.5">Maintenance</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {halls.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={h.image_url}
                            alt={h.name}
                            className="h-11 w-16 shrink-0 rounded-md object-cover bg-slate-100"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-navy-900">{h.name}</p>
                              {h.is_sample && <Badge tone="slate">Sample</Badge>}
                            </div>
                            <p className="flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="h-3 w-3" /> {h.location}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-slate-400" /> {h.capacity}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-navy-900">
                        {h.hourly_price > 0 ? `${formatCurrency(h.hourly_price)}/hr` : 'Free'}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={h.availability_status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={h.maintenance_status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link to={`/admin/halls/${h.id}/edit`}>
                            <Button variant="outline" size="sm">
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setDeleteTarget(h)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Community Hall?"
        description={`Delete "${deleteTarget?.name}"? Halls with active Pending or Approved bookings cannot be deleted — deactivate them instead.`}
        confirmLabel="Delete Hall"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
