import { env } from '../config/env.js';

const USER_AGENT = 'CivicHall-CommunityHallBooking/1.0 (academic-project)';

// Short in-memory cache to avoid hammering external APIs on repeated pan/filter
const cache = new Map();
const CACHE_TTL_MS = 1000 * 60 * 3; // 3 minutes

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  if (cache.size > 100) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function buildGoogleMapsSearchUrl(name, lat, lng, placeId) {
  if (placeId && !placeId.startsWith('osm:')) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${encodeURIComponent(placeId)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

// ==============================================================================
// GOOGLE PLACES API (NEW) — Used automatically when GOOGLE_MAPS_API_KEY is set
// ==============================================================================
async function geocodeWithGoogle(query) {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(env.googleMapsApiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google Geocoding API failed (${res.status}).`);
  const data = await res.json();
  if (data.status === 'ZERO_RESULTS') return null;
  if (data.status !== 'OK') {
    throw new Error(data.error_message || `Google Geocoding returned status ${data.status}.`);
  }
  if (!data.results?.length) return null;
  const top = data.results[0];
  return {
    label: top.formatted_address,
    lat: top.geometry.location.lat,
    lng: top.geometry.location.lng,
    provider: 'google_places',
  };
}

async function searchNearbyWithGoogle({ lat, lng, radiusMeters, keyword, category }) {
  const categoryQueries = {
    all: 'community hall banquet hall auditorium convention center',
    community: 'community hall community center town hall',
    banquet: 'banquet hall function hall marriage hall event venue',
    auditorium: 'auditorium civic hall conference hall',
    convention: 'convention center exhibition hall',
  };

  const textQuery = keyword?.trim()
    ? `${keyword.trim()} hall`
    : categoryQueries[category] || categoryQueries.all;

  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': env.googleMapsApiKey,
      'X-Goog-FieldMask': [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.location',
        'places.rating',
        'places.userRatingCount',
        'places.nationalPhoneNumber',
        'places.internationalPhoneNumber',
        'places.websiteUri',
        'places.googleMapsUri',
        'places.photos',
        'places.types',
        'places.regularOpeningHours',
      ].join(','),
    },
    body: JSON.stringify({
      textQuery,
      maxResultCount: 20,
      locationBias: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: Math.min(Math.max(radiusMeters, 500), 50000),
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Places API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const places = (data.places || []).map((p) => {
    const pLat = p.location?.latitude;
    const pLng = p.location?.longitude;
    const photoRef = p.photos?.[0]?.name || null;
    const name = p.displayName?.text || 'Unnamed Venue';

    // Guess sensible facilities from Google place types
    const facilities = ['Parking Available', 'Restrooms'];
    const rawTypes = p.types || [];
    if (rawTypes.includes('banquet_hall')) facilities.push('Banquet Setup');
    if (rawTypes.includes('event_venue')) facilities.push('Event Stage');
    if (rawTypes.includes('community_center')) facilities.push('Public Access');
    if (rawTypes.includes('convention_center')) facilities.push('Large Capacity');

    return {
      external_id: p.id,
      google_place_id: p.id,
      source: 'google_maps',
      name,
      address: p.formattedAddress || 'Address not listed',
      latitude: pLat,
      longitude: pLng,
      distance_km: pLat != null && pLng != null ? haversineKm(lat, lng, pLat, pLng) : null,
      rating: p.rating ?? null,
      user_rating_count: p.userRatingCount ?? null,
      phone: p.nationalPhoneNumber || p.internationalPhoneNumber || '',
      website_url: p.websiteUri || '',
      google_maps_url: p.googleMapsUri || buildGoogleMapsSearchUrl(name, pLat, pLng, p.id),
      image_url: photoRef
        ? `/api/places/photo?ref=${encodeURIComponent(photoRef)}`
        : pickFallbackImage(name, rawTypes.join(' ')),
      types: rawTypes,
      facilities,
      open_now: p.regularOpeningHours?.openNow ?? null,
      weekday_hours: p.regularOpeningHours?.weekdayDescriptions || [],
    };
  });

  // Sort strictly by distance within the requested radius (allow slight slack from locationBias)
  const maxKm = radiusMeters / 1000;
  return places
    .filter((p) => p.distance_km === null || p.distance_km <= maxKm * 1.25)
    .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
}

export async function fetchGooglePlacePhoto(photoName) {
  if (!env.googleMapsApiKey) {
    throw new Error('GOOGLE_MAPS_API_KEY is not configured.');
  }
  // Security: ensure ref strictly matches Google Places v1 photo resource format
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(photoName)) {
    throw new Error('Invalid photo reference.');
  }
  const url = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=900&key=${encodeURIComponent(env.googleMapsApiKey)}`;
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Photo fetch failed (${res.status})`);
  }
  return {
    contentType: res.headers.get('content-type') || 'image/jpeg',
    buffer: Buffer.from(await res.arrayBuffer()),
  };
}

// ==============================================================================
// OPENSTREETMAP LIVE FALLBACK (Free, Real-Time, Zero API Key Required)
// ==============================================================================
async function geocodeWithOsm(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Geocoding service failed (${res.status}).`);
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  return {
    label: data[0].display_name,
    lat: Number(data[0].lat),
    lng: Number(data[0].lon),
    provider: 'openstreetmap',
  };
}

function buildOsmAddress(tags = {}) {
  const parts = [
    tags['addr:housenumber'] && tags['addr:street']
      ? `${tags['addr:housenumber']} ${tags['addr:street']}`
      : tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:state'],
    tags['addr:postcode'],
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : tags['addr:full'] || 'Address details available on map';
}

function pickFallbackImage(name = '', category = '') {
  const lower = `${name} ${category}`.toLowerCase();
  if (lower.includes('garden') || lower.includes('pavilion') || lower.includes('lawn')) return '/images/maple-garden-pavilion.jpg';
  if (lower.includes('seminar') || lower.includes('conference') || lower.includes('lecture')) return '/images/oakwood-seminar-room.jpg';
  if (lower.includes('arena') || lower.includes('sports') || lower.includes('stadium')) return '/images/civic-multipurpose-arena.jpg';
  if (lower.includes('banquet') || lower.includes('lake') || lower.includes('marriage') || lower.includes('wedding')) return '/images/lakeside-banquet-hall.jpg';
  if (lower.includes('art') || lower.includes('studio') || lower.includes('cultural')) return '/images/cedar-arts-studio.jpg';
  return '/images/grand-heritage-hall.jpg';
}

function buildNominatimAddress(item) {
  const a = item.address || {};
  const parts = [
    a.road,
    a.suburb || a.neighbourhood || a.quarter,
    a.city || a.town || a.village || a.state_district,
    a.state,
    a.postcode,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : item.display_name || 'Address details available on map';
}

async function fetchNominatimQuery({ query, lat, lng, radiusKm }) {
  const dLat = radiusKm / 111.0;
  const dLng = radiusKm / (111.0 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
  const left = (lng - dLng).toFixed(5);
  const right = (lng + dLng).toFixed(5);
  const top = (lat + dLat).toFixed(5);
  const bottom = (lat - dLat).toFixed(5);

  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&extratags=1&limit=20&q=${encodeURIComponent(
    query
  )}&viewbox=${left},${top},${right},${bottom}&bounded=1`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function searchNearbyWithOsm({ lat, lng, radiusMeters, keyword, category }) {
  const radiusKm = Math.min(Math.max(radiusMeters / 1000, 1), 35);

  const termsByCategory = {
    all: ['community hall', 'auditorium', 'banquet hall', 'convention center'],
    community: ['community hall', 'town hall', 'community centre'],
    banquet: ['banquet hall', 'function hall', 'kalyana mantapa', 'marriage hall'],
    auditorium: ['auditorium', 'civic hall'],
    convention: ['convention center', 'conference centre'],
  };

  const queries = keyword?.trim()
    ? [keyword.trim(), `${keyword.trim()} hall`]
    : termsByCategory[category] || termsByCategory.all;

  // Query Nominatim sequentially-friendly in small parallel batch (real POI data, zero 502s)
  const batches = await Promise.all(
    queries.map((q) => fetchNominatimQuery({ query: q, lat, lng, radiusKm }))
  );

  const seen = new Set();
  const results = [];

  for (const list of batches) {
    for (const item of list) {
      const name = (item.name || item.display_name?.split(',')[0] || '').trim();
      if (!name || name.length < 3) continue;
      // Filter out overly generic single-word names like just "Hall" or "Auditorium"
      const genericOnly = /^(hall|auditorium|community|banquet|center|centre|venue)$/i.test(name);
      if (genericOnly) continue;

      const pLat = Number(item.lat);
      const pLng = Number(item.lon);
      if (Number.isNaN(pLat) || Number.isNaN(pLng)) continue;

      const dist = haversineKm(lat, lng, pLat, pLng);
      if (dist > radiusKm * 1.15) continue;

      const dedupeKey = `${name.toLowerCase()}:${pLat.toFixed(3)}:${pLng.toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const extra = item.extratags || {};
      const facilities = [];
      if (extra.wheelchair === 'yes') facilities.push('Wheelchair Access');
      if (extra.internet_access === 'wlan' || extra.internet_access === 'yes') facilities.push('High-Speed Wi-Fi');
      if (extra.air_conditioning === 'yes') facilities.push('Central AC');
      if (extra.parking || extra['parking:fee']) facilities.push('Parking Available');
      if (extra.capacity) facilities.push(`Listed Capacity: ${extra.capacity}`);
      if (facilities.length === 0) facilities.push('Public Access', 'Event Space');

      const osmId = `osm:${item.osm_type || 'node'}/${item.osm_id || `${pLat.toFixed(4)}_${pLng.toFixed(4)}`}`;

      results.push({
        external_id: osmId,
        google_place_id: osmId,
        source: 'openstreetmap',
        name,
        address: buildNominatimAddress(item),
        latitude: pLat,
        longitude: pLng,
        distance_km: dist,
        rating: null,
        user_rating_count: null,
        phone: extra.phone || extra['contact:phone'] || '',
        website_url: extra.website || extra['contact:website'] || '',
        google_maps_url: buildGoogleMapsSearchUrl(name, pLat, pLng, osmId),
        image_url: pickFallbackImage(name, item.type || ''),
        types: [item.class, item.type].filter(Boolean),
        facilities,
        listed_capacity: extra.capacity && !Number.isNaN(Number(extra.capacity)) ? Number(extra.capacity) : null,
        open_now: null,
        weekday_hours: extra.opening_hours ? [extra.opening_hours] : [],
      });
    }
  }

  return results.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999)).slice(0, 30);
}

// ==============================================================================
// PUBLIC PLACES SERVICE API
// ==============================================================================
export const placesService = {
  getProviderInfo() {
    return {
      provider: env.placesProvider,
      google_maps_enabled: Boolean(env.googleMapsApiKey),
      label: env.googleMapsApiKey
        ? 'Google Maps Places API (New) — Live'
        : 'OpenStreetMap Live Fallback (Add GOOGLE_MAPS_API_KEY in .env for Google Maps)',
    };
  },

  async testGoogleMapsKey() {
    if (!env.googleMapsApiKey) {
      return {
        ok: false,
        provider: 'openstreetmap',
        message: 'GOOGLE_MAPS_API_KEY is not set in .env yet.',
      };
    }
    try {
      const sample = await searchNearbyWithGoogle({
        lat: 12.9716,
        lng: 77.5946,
        radiusMeters: 5000,
        keyword: '',
        category: 'community',
      });
      return {
        ok: true,
        provider: 'google_places',
        sample_count: sample.length,
        with_photos: sample.filter((p) => p.image_url.startsWith('/api/places/photo')).length,
        message: `Connected to Google Places API (New)! Returned ${sample.length} real hall(s).`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'google_places',
        message: err.message || 'Google Places API connection failed.',
      };
    }
  },

  async geocode(query) {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 2) return null;
    const cacheKey = `geo:${env.placesProvider}:${trimmed.toLowerCase()}`;
    const hit = getCached(cacheKey);
    if (hit) return hit;

    let result = null;
    if (env.googleMapsApiKey) {
      try {
        result = await geocodeWithGoogle(trimmed);
      } catch {
        // Fallback to Nominatim if Geocoding API billing/activation is not yet enabled
        result = await geocodeWithOsm(trimmed);
      }
    } else {
      result = await geocodeWithOsm(trimmed);
    }
    if (result) setCached(cacheKey, result);
    return result;
  },

  async searchNearby({ lat, lng, radiusMeters = 10000, keyword = '', category = 'all' }) {
    const cacheKey = `nearby:${env.placesProvider}:${lat.toFixed(3)}:${lng.toFixed(3)}:${radiusMeters}:${category}:${keyword.toLowerCase()}`;
    const hit = getCached(cacheKey);
    if (hit) return hit;

    let places;
    let usedProvider = env.placesProvider;
    let notice = null;

    if (env.googleMapsApiKey) {
      places = await searchNearbyWithGoogle({ lat, lng, radiusMeters, keyword, category });
      const hasLivePhotos = places.some((p) => p.image_url.startsWith('/api/places/photo'));
      if (!hasLivePhotos) {
        notice =
          'Google Maps Places API (New) is live for real halls, ratings, reviews & coordinates. Enable Billing on your Google Cloud project to unlock Google venue photos.';
      }
    } else {
      places = await searchNearbyWithOsm({ lat, lng, radiusMeters, keyword, category });
      notice =
        'Showing real-time halls from OpenStreetMap (free fallback). Add GOOGLE_MAPS_API_KEY to .env to extract Google Maps ratings, reviews, and live Google photos.';
    }

    const payload = {
      provider: usedProvider,
      google_maps_enabled: Boolean(env.googleMapsApiKey),
      notice,
      center: { lat, lng },
      radius_meters: radiusMeters,
      count: places.length,
      places,
    };
    setCached(cacheKey, payload);
    return payload;
  },
};
