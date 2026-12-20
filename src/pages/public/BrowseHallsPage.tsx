import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, Building2 } from 'lucide-react';
import { api } from '@/services/api';
import type { Hall } from '@/types';
import { HallCard } from '@/components/HallCard';
import { Input, Select, PageHeader, EmptyState, Skeleton, Button } from '@/components/ui';

export function BrowseHallsPage({
  embedded = false,
  detailPathPrefix = '/halls',
  bookPath = '/member/bookings/new',
}: {
  embedded?: boolean;
  detailPathPrefix?: string;
  bookPath?: string;
}) {
  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .listHalls({ search, minCapacity: minCapacity || undefined, includeInactive: false })
        .then((res) => setHalls(Array.isArray(res?.halls) ? res.halls : []))
        .catch(() => setHalls([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [search, minCapacity]);

  const filtered =
    statusFilter === 'All' ? halls : halls.filter((h) => h.availability_status === statusFilter);

  const resetFilters = () => {
    setSearch('');
    setMinCapacity('');
    setStatusFilter('All');
  };

  return (
    <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8'}>
      <PageHeader
        title="Browse Community Halls"
        description="Search venues by name, location, facilities, or guest capacity."
      />

      <div className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by hall name, location, or facility..."
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-3">
          <Select value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)}>
            <option value="">Any Capacity</option>
            <option value="50">50+ guests</option>
            <option value="100">100+ guests</option>
            <option value="200">200+ guests</option>
            <option value="300">300+ guests</option>
            <option value="450">450+ guests</option>
          </Select>
        </div>
        <div className="sm:col-span-3">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Under Maintenance">Under Maintenance</option>
          </Select>
        </div>
        <div className="flex sm:col-span-1">
          <Button variant="outline" className="w-full" onClick={resetFilters} title="Reset filters">
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-96 rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No matching community halls"
          description="Try broadening your search keyword, lowering the minimum capacity, or clearing filters."
          action={
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((hall) => (
            <HallCard
              key={hall.id}
              hall={hall}
              detailPathPrefix={detailPathPrefix}
              bookPath={bookPath}
            />
          ))}
        </div>
      )}
    </div>
  );
}
