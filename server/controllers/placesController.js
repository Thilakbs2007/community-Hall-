import { z } from 'zod';
import { db, AppError } from '../services/databaseService.js';
import { fetchGooglePlacePhoto, placesService } from '../services/placesService.js';

export const importPlaceSchema = z.object({
  external_id: z.string().min(1),
  google_place_id: z.string().min(1).optional(),
  source: z.enum(['google_maps', 'openstreetmap']).default('google_maps'),
  name: z.string().trim().min(2),
  address: z.string().trim().min(2),
  latitude: z.number().finite(),
  longitude: z.number().finite(),
  rating: z.number().min(0).max(5).nullable().optional(),
  user_rating_count: z.number().int().min(0).nullable().optional(),
  phone: z.string().optional().default(''),
  website_url: z.string().optional().default(''),
  google_maps_url: z.string().optional().default(''),
  image_url: z.string().optional().default('/images/grand-heritage-hall.jpg'),
  facilities: z.array(z.string()).optional().default([]),
  capacity: z.coerce.number().int().min(1).max(10000).optional(),
  hourly_price: z.coerce.number().min(0).optional(),
});

export const importBulkSchema = z.object({
  places: z.array(importPlaceSchema).min(1).max(25),
});

export async function getPlacesStatus(_req, res) {
  res.json(placesService.getProviderInfo());
}

export async function testPlacesConnection(_req, res) {
  const result = await placesService.testGoogleMapsKey();
  res.json(result);
}

export async function geocodeLocation(req, res) {
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) {
    throw new AppError(400, 'INVALID_QUERY', 'Please enter a city, area, or address to search.');
  }
  const location = await placesService.geocode(q);
  if (!location) {
    throw new AppError(404, 'LOCATION_NOT_FOUND', `Could not find coordinates for "${q}".`);
  }
  res.json({ location });
}

export async function searchNearbyHalls(req, res) {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Number(req.query.radiusKm || 10);
  const keyword = String(req.query.keyword || '').trim();
  const category = String(req.query.category || 'all').trim();

  if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new AppError(400, 'INVALID_COORDS', 'Valid latitude and longitude coordinates are required.');
  }

  const radiusMeters = Math.min(Math.max(radiusKm * 1000, 1000), 50000);
  const result = await placesService.searchNearby({ lat, lng, radiusMeters, keyword, category });

  // Annotate which venues are already imported into CivicHall so UI shows "Book Now" vs "Import".
  // Do NOT fail live nearby search if the DB table isn't migrated yet!
  const byPlaceId = new Map();
  let dbWarning = null;
  try {
    const existingHalls = await db.listHalls({ includeInactive: true });
    existingHalls.forEach((h) => {
      if (h.google_place_id) byPlaceId.set(h.google_place_id, h.id);
      byPlaceId.set(`name:${h.name.toLowerCase()}`, h.id);
    });
  } catch (err) {
    dbWarning = err?.message || 'Database unavailable for import status check.';
  }

  const enriched = result.places.map((p) => ({
    ...p,
    imported_hall_id: byPlaceId.get(p.google_place_id) || byPlaceId.get(`name:${p.name.toLowerCase()}`) || null,
  }));

  res.json({
    ...result,
    places: enriched,
    ...(dbWarning ? { db_warning: dbWarning } : {}),
  });
}

export async function proxyPlacePhoto(req, res) {
  const ref = String(req.query.ref || '');
  if (!ref) {
    throw new AppError(400, 'MISSING_REF', 'Photo reference is required.');
  }
  const { contentType, buffer } = await fetchGooglePlacePhoto(ref);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(buffer);
}

export async function importPlaceAsHall(req, res) {
  const hall = await db.importExternalHall(req.body);
  res.status(201).json({ hall });
}

export async function importBulkPlaces(req, res) {
  const imported = [];
  for (const p of req.body.places) {
    const hall = await db.importExternalHall(p);
    imported.push(hall);
  }
  res.status(201).json({ imported, count: imported.length });
}
