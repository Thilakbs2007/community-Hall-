import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm?: number | null;
  rating?: number | null;
  imported?: boolean;
  googleMapsUrl?: string;
}

const createPinIcon = (color: string, size = 28) =>
  L.divIcon({
    className: 'civichall-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(15,41,66,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:${Math.round(size * 0.36)}px;height:${Math.round(size * 0.36)}px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });

const userDotIcon = L.divIcon({
  className: 'civichall-user-pin',
  html: `<div style="width:18px;height:18px;border-radius:50%;background:#1d63b8;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(29,99,184,0.22);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function escapeHtml(input: string) {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function LocationMap({
  center,
  markers,
  selectedId,
  radiusMeters,
  showUserMarker = true,
  heightClass = 'h-[460px]',
  visible = true,
  onSelectMarker,
}: {
  center: { lat: number; lng: number };
  markers: MapMarkerItem[];
  selectedId?: string | null;
  radiusMeters?: number;
  showUserMarker?: boolean;
  heightClass?: string;
  visible?: boolean;
  onSelectMarker?: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Auto-fix Leaflet grey tiles whenever container resizes or switches from hidden tab -> visible
    const observer = new ResizeObserver(() => {
      if (containerRef.current && containerRef.current.offsetWidth > 0) {
        map.invalidateSize({ animate: false });
      }
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-measure & re-fit bounds when becoming visible (e.g. mobile Map tab toggle)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !visible) return;
    const t = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      const bounds: L.LatLngExpression[] = [[center.lat, center.lng]];
      markers.forEach((m) => bounds.push([m.lat, m.lng]));
      if (markers.length > 0) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [44, 44], maxZoom: 15 });
      } else {
        map.setView([center.lat, center.lng], 13);
      }
    }, 80);
    return () => window.clearTimeout(t);
  }, [visible]);

  // Update center, radius circle, and markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerMapRef.current.clear();

    const bounds: L.LatLngExpression[] = [[center.lat, center.lng]];

    if (showUserMarker) {
      if (radiusMeters && radiusMeters > 0) {
        L.circle([center.lat, center.lng], {
          radius: radiusMeters,
          color: '#1d63b8',
          fillColor: '#1d63b8',
          fillOpacity: 0.06,
          weight: 1.5,
          dashArray: '6 5',
        }).addTo(group);
      }

      L.marker([center.lat, center.lng], { icon: userDotIcon })
        .bindPopup('<strong>Search Center / Your Location</strong>')
        .addTo(group);
    }

    markers.forEach((m) => {
      const isSelected = selectedId === m.id;
      const color = isSelected ? '#dc2626' : m.imported ? '#059669' : '#0f2942';
      const marker = L.marker([m.lat, m.lng], {
        icon: createPinIcon(color, isSelected ? 34 : 27),
        zIndexOffset: isSelected ? 1000 : m.imported ? 200 : 0,
      }).addTo(group);

      const ratingLine = m.rating ? `<div style="font-size:11px;color:#b45309;font-weight:600;margin-top:2px;">★ ${m.rating.toFixed(1)} Google Rating</div>` : '';
      const distLine = m.distanceKm != null ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${m.distanceKm.toFixed(1)} km away</div>` : '';
      const mapsLink = m.googleMapsUrl
        ? `<a href="${escapeHtml(m.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:600;color:#1d63b8;text-decoration:underline;">Open in Google Maps →</a>`
        : '';

      marker.bindPopup(
        `<div style="min-width:180px;font-family:Inter,system-ui,sans-serif;">
          <div style="font-weight:700;font-size:13px;color:#0f2942;">${escapeHtml(m.name)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(m.address)}</div>
          ${ratingLine}
          ${distLine}
          ${mapsLink}
        </div>`
      );

      marker.on('click', () => {
        onSelectMarker?.(m.id);
      });

      markerMapRef.current.set(m.id, marker);
      bounds.push([m.lat, m.lng]);
    });

    if (markers.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [44, 44], maxZoom: 15 });
    } else {
      map.setView([center.lat, center.lng], 13);
    }
  }, [center.lat, center.lng, markers, radiusMeters, showUserMarker]);

  // Fly to selected marker smoothly
  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const marker = markerMapRef.current.get(selectedId);
    if (marker) {
      const ll = marker.getLatLng();
      mapRef.current.flyTo(ll, Math.max(mapRef.current.getZoom(), 14), { duration: 0.45 });
      marker.openPopup();
    }
  }, [selectedId]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl border border-slate-200 bg-slate-100 overflow-hidden z-0 ${heightClass}`}
    />
  );
}
