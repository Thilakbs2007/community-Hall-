import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Navigation,
  Search,
  Star,
  Phone,
  Globe,
  ExternalLink,
  Download,
  CheckCircle2,
  Building2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { NearbyPlace } from '@/types';
import { LocationMap } from '@/components/LocationMap';
import {
  PageHeader,
  Card,
  CardContent,
  Button,
  Input,
  Select,
  Badge,
  Dialog,
  EmptyState,
} from '@/components/ui';

const CATEGORIES = [
  { value: 'all', label: 'All Halls & Venues' },
  { value: 'community', label: 'Community & Town Halls' },
  { value: 'banquet', label: 'Banquet & Function Halls' },
  { value: 'auditorium', label: 'Auditoriums & Civic Halls' },
  { value: 'convention', label: 'Convention Centers' },
];

export function NearbyHallsPage({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [providerInfo, setProviderInfo] = useState<{
    provider: 'google_places' | 'openstreetmap';
    google_maps_enabled: boolean;
    label: string;
  } | null>(null);

  const [cityQuery, setCityQuery] = useState('');
  const [locationLabel, setLocationLabel] = useState('Bengaluru, India');
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: 12.9716, lng: 77.5946 });
  const [radiusKm, setRadiusKm] = useState(5);
  const [category, setCategory] = useState('all');
  const [keyword, setKeyword] = useState('');

  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [mapPreviewPlace, setMapPreviewPlace] = useState<NearbyPlace | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  useEffect(() => {
    api.placesStatus().then(setProviderInfo).catch(() => {});
  }, []);

  const fetchNearby = useCallback(
    async (lat: number, lng: number, rKm: number, cat: string, kw: string) => {
      setLoading(true);
      setError('');
      try {
        const res = await api.searchNearbyPlaces({ lat, lng, radiusKm: rKm, category: cat, keyword: kw });
        setPlaces(res.places);
        setNotice(res.notice);
        setSelectedId(null);
      } catch (err: any) {
        setError(err.message || 'Could not load nearby halls.');
        setPlaces([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Initial load for default area (or user GPS when clicked)
  useEffect(() => {
    fetchNearby(center.lat, center.lng, radiusKm, category, keyword);
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast({
        title: 'Geolocation unavailable',
        description: 'Your browser does not support GPS location. Search by city name instead.',
        kind: 'error',
      });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(coords);
        setLocationLabel(`My Location (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`);
        setLocating(false);
        toast({ title: 'Location detected!', description: 'Extracting nearby real community halls...', kind: 'success' });
        fetchNearby(coords.lat, coords.lng, radiusKm, category, keyword);
      },
      (err) => {
        setLocating(false);
        toast({
          title: 'Location permission denied',
          description: err.message || 'Please allow location access or search any city above.',
          kind: 'error',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityQuery.trim()) {
      fetchNearby(center.lat, center.lng, radiusKm, category, keyword);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.geocodeLocation(cityQuery.trim());
      const next = { lat: res.location.lat, lng: res.location.lng };
      setCenter(next);
      setLocationLabel(res.location.label);
      await fetchNearby(next.lat, next.lng, radiusKm, category, keyword);
    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'Location search failed.');
    }
  };

  const handleImportOne = async (place: NearbyPlace) => {
    setImportingId(place.external_id);
    try {
      const res = await api.importPlace({
        ...place,
        capacity: place.listed_capacity || 200,
        hourly_price: 100,
      });
      setPlaces((prev) =>
        prev.map((p) => (p.external_id === place.external_id ? { ...p, imported_hall_id: res.hall.id } : p))
      );
      toast({
        title: 'Hall imported into CivicHall!',
        description: `"${place.name}" is now live for booking and conflict checks.`,
        kind: 'success',
      });
    } catch (err: any) {
      toast({ title: 'Import failed', description: err.message, kind: 'error' });
    } finally {
      setImportingId(null);
    }
  };

  const handleImportAll = async () => {
    const unimported = places.filter((p) => !p.imported_hall_id).slice(0, 15);
    if (!unimported.length) return;
    setBulkImporting(true);
    try {
      await api.importBulkPlaces(unimported);
      toast({
        title: `Imported ${unimported.length} real halls`,
        description: 'They are now available in Browse Halls and Hall Management.',
        kind: 'success',
      });
      await fetchNearby(center.lat, center.lng, radiusKm, category, keyword);
    } catch (err: any) {
      toast({ title: 'Bulk import failed', description: err.message, kind: 'error' });
    } finally {
      setBulkImporting(false);
    }
  };

  const unimportedCount = places.filter((p) => !p.imported_hall_id).length;

  return (
    <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'}>
      <PageHeader
        title="Nearby Real Community Halls"
        description={`Discover real-time community halls, banquet halls, and auditoriums near ${locationLabel}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="accent" onClick={handleUseMyLocation} loading={locating}>
              <Navigation className="h-4 w-4" />
              Use My Location
            </Button>
            {isAdmin && unimportedCount > 0 && (
              <Button variant="primary" onClick={handleImportAll} loading={bulkImporting}>
                <Download className="h-4 w-4" />
                Import All ({Math.min(unimportedCount, 15)})
              </Button>
            )}
          </div>
        }
      />

      {/* Provider Status Banner */}
      {providerInfo && (
        <div
          className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            providerInfo.google_maps_enabled
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
        >
          <span className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>
              <strong>Live Data Source:</strong>{' '}
              {providerInfo.google_maps_enabled
                ? 'Google Maps Places API (New) — extracting live addresses, ratings, reviews, and photos.'
                : notice ||
                  'OpenStreetMap Live (free real-time data). Set GOOGLE_MAPS_API_KEY in .env to switch to Google Maps Places API (New).'}
            </span>
          </span>
          <Badge tone={providerInfo.google_maps_enabled ? 'green' : 'blue'}>
            {providerInfo.google_maps_enabled ? 'Google Maps Live' : 'OSM Live Fallback'}
          </Badge>
        </div>
      )}

      {/* Search Controls */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <form onSubmit={handleCitySearch} className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="City, neighborhood, or landmark..."
                className="pl-9"
              />
            </div>
            <div className="md:col-span-2">
              <Select
                value={String(radiusKm)}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setRadiusKm(next);
                  fetchNearby(center.lat, center.lng, next, category, keyword);
                }}
              >
                <option value="2">Within 2 km</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="20">Within 20 km</option>
                <option value="30">Within 30 km</option>
              </Select>
            </div>
            <div className="md:col-span-3">
              <Select
                value={category}
                onChange={(e) => {
                  const next = e.target.value;
                  setCategory(next);
                  fetchNearby(center.lat, center.lng, radiusKm, next, keyword);
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Filter name..."
              />
            </div>
            <div className="md:col-span-1">
              <Button type="submit" variant="primary" className="w-full" loading={loading}>
                Go
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Nearby Search Failed</p>
            <p className="text-xs">{error}</p>
          </div>
        </div>
      )}

      {/* Mobile List / Map View Switcher */}
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-card lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView('list')}
          className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileView === 'list' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          List ({places.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileView('map')}
          className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileView === 'map' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Map View
        </button>
      </div>

      {/* Split Interactive Map & Live Venues List */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`${mobileView === 'map' ? 'block' : 'hidden'} lg:col-span-6 lg:block`}>
          <div className="sticky top-20 space-y-2">
            <LocationMap
              center={center}
              radiusMeters={radiusKm * 1000}
              selectedId={selectedId}
              visible={mobileView === 'map'}
              heightClass="h-[420px] sm:h-[480px] lg:h-[620px]"
              onSelectMarker={(id) => setSelectedId(id)}
              markers={places.map((p) => ({
                id: p.external_id,
                name: p.name,
                address: p.address,
                lat: p.latitude,
                lng: p.longitude,
                distanceKm: p.distance_km,
                rating: p.rating,
                imported: Boolean(p.imported_hall_id),
                googleMapsUrl: p.google_maps_url,
              }))}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
              <span className="flex flex-wrap items-center gap-3 sm:gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1d63b8]" /> You
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-navy-900" /> Venue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Bookable
                </span>
              </span>
              <span>{places.length} found</span>
            </div>
          </div>
        </div>

        <div className={`space-y-3 ${mobileView === 'list' ? 'block' : 'hidden'} lg:col-span-6 lg:block`}>
          {loading ? (
            <Card>
              <CardContent className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="h-7 w-7 animate-spin text-[#1d63b8]" />
                <p className="text-sm font-medium">
                  Extracting live halls within {radiusKm} km...
                </p>
              </CardContent>
            </Card>
          ) : places.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No nearby halls found"
              description="Try expanding the search radius, changing the venue category, or searching a larger city center."
            />
          ) : (
            places.map((p) => {
              const isSelected = selectedId === p.external_id;
              return (
                <Card
                  key={p.external_id}
                  onClick={() => setSelectedId(p.external_id)}
                  className={`cursor-pointer overflow-hidden transition-all ${
                    isSelected ? 'ring-2 ring-[#1d63b8] shadow-card-hover' : 'hover:shadow-card-hover'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row">
                    <div className="relative aspect-[16/9] sm:aspect-auto sm:w-40 shrink-0 bg-slate-100">
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      {p.distance_km != null && (
                        <span className="absolute bottom-2 left-2 rounded-md bg-navy-900/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {p.distance_km.toFixed(1)} km
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-navy-900">{p.name}</h3>
                          <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-500">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="line-clamp-2">{p.address}</span>
                          </p>
                        </div>
                        {p.imported_hall_id ? (
                          <Badge tone="green">
                            <CheckCircle2 className="h-3 w-3" /> In CivicHall
                          </Badge>
                        ) : (
                          <Badge tone={p.source === 'google_maps' ? 'navy' : 'blue'}>
                            {p.source === 'google_maps' ? 'Google Maps' : 'OSM Live'}
                          </Badge>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        {p.rating != null && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                            {p.rating.toFixed(1)}
                            {p.user_rating_count ? (
                              <span className="font-normal text-slate-500">({p.user_rating_count})</span>
                            ) : null}
                          </span>
                        )}
                        {p.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {p.phone}
                          </span>
                        )}
                        {p.website_url && (
                          <a
                            href={p.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[#1d63b8] hover:underline"
                          >
                            <Globe className="h-3 w-3" /> Website
                          </a>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setMapPreviewPlace(p)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:text-[#1d63b8]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Map View
                          </button>
                          <a
                            href={p.google_maps_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d63b8] hover:text-navy-900"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Google Maps
                          </a>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {p.imported_hall_id ? (
                            <Link to={`/member/bookings/new?hallId=${p.imported_hall_id}`}>
                              <Button variant="success" size="sm">
                                Book Hall
                              </Button>
                            </Link>
                          ) : isAdmin ? (
                            <Button
                              variant="primary"
                              size="sm"
                              loading={importingId === p.external_id}
                              onClick={() => handleImportOne(p)}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Import Hall
                            </Button>
                          ) : (
                            <Link to="/login">
                              <span className="text-[11px] font-medium text-slate-500 hover:text-navy-900">
                                Admin can import
                              </span>
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
      {/* Embedded Google Maps Live Preview Modal */}
      <Dialog
        open={Boolean(mapPreviewPlace)}
        onClose={() => setMapPreviewPlace(null)}
        title={mapPreviewPlace?.name || 'Google Maps Preview'}
        description={mapPreviewPlace?.address}
        maxWidth="max-w-3xl"
      >
        {mapPreviewPlace && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <iframe
                title={`Google Map — ${mapPreviewPlace.name}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  `${mapPreviewPlace.name}, ${mapPreviewPlace.latitude},${mapPreviewPlace.longitude}`
                )}&z=16&output=embed`}
                className="h-[420px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Coordinates: {mapPreviewPlace.latitude.toFixed(5)}, {mapPreviewPlace.longitude.toFixed(5)}
              </span>
              <a
                href={mapPreviewPlace.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="primary" size="sm">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Full Google Maps
                </Button>
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
