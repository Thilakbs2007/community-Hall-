import { Link } from 'react-router-dom';
import { MapPin, Users, ArrowRight, Wrench, Star, ExternalLink } from 'lucide-react';
import type { Hall } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Card, StatusBadge, Badge } from '@/components/ui';

export function HallCard({
  hall,
  detailPathPrefix = '/halls',
  bookPath,
}: {
  hall: Hall;
  detailPathPrefix?: string;
  bookPath?: string;
}) {
  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={hall.image_url}
          alt={hall.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <StatusBadge status={hall.availability_status} />
          {hall.is_sample && <Badge tone="navy" className="bg-navy-900/80 backdrop-blur-sm">Sample</Badge>}
          {hall.source === 'google_maps' && (
            <Badge tone="green" className="bg-emerald-700/90 text-white border-transparent backdrop-blur-sm">
              Google Maps
            </Badge>
          )}
          {hall.source === 'openstreetmap' && (
            <Badge tone="blue" className="bg-blue-700/90 text-white border-transparent backdrop-blur-sm">
              Live Map
            </Badge>
          )}
        </div>
        <div className="absolute bottom-3 right-3 rounded-lg bg-navy-900/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          {hall.hourly_price > 0 ? `${formatCurrency(hall.hourly_price)} / hr` : 'Free Civic Use'}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-bold text-navy-900 group-hover:text-[#1d63b8] transition-colors">
            {hall.name}
          </h3>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {hall.location}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Up to {hall.capacity} guests
          </span>
          {hall.rating != null && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              {Number(hall.rating).toFixed(1)}
              {hall.user_rating_count ? ` (${hall.user_rating_count})` : ''}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-2 text-sm text-slate-600">{hall.description}</p>

        {hall.facilities?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {hall.facilities.slice(0, 3).map((facility) => (
              <span
                key={facility}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
              >
                {facility}
              </span>
            ))}
            {hall.facilities.length > 3 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                +{hall.facilities.length - 3} more
              </span>
            )}
          </div>
        )}

        {hall.maintenance_status === 'Maintenance Scheduled' && hall.next_maintenance && (
          <div className="mt-3 flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
            <Wrench className="h-3.5 w-3.5 shrink-0" />
            Maintenance planned: {hall.next_maintenance.start_date}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-4 mt-4">
          <div className="flex items-center gap-3">
            <Link
              to={`${detailPathPrefix}/${hall.id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d63b8] hover:text-navy-900"
            >
              View Details
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            {hall.google_maps_url && (
              <a
                href={hall.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-navy-900"
                title="Open in Google Maps"
              >
                <ExternalLink className="h-3 w-3" />
                Map
              </a>
            )}
          </div>
          {bookPath && hall.is_active && (
            <Link
              to={`${bookPath}?hallId=${hall.id}`}
              className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
            >
              Book Hall
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
