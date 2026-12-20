import { z } from 'zod';
import { db } from '../services/databaseService.js';

export const hallSchema = z.object({
  name: z.string().trim().min(3, 'Hall name must be at least 3 characters.'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.'),
  location: z.string().trim().min(3, 'Location is required.'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1.').max(10000),
  image_url: z.string().trim().optional().default('/images/grand-heritage-hall.jpg'),
  facilities: z.array(z.string().trim().min(1)).default([]),
  hourly_price: z.coerce.number().min(0, 'Hourly price cannot be negative.').default(0),
  is_active: z.boolean().optional().default(true),
});

export const updateHallSchema = hallSchema.partial();

export async function listHalls(req, res) {
  const includeInactive = req.user?.role === 'admin' && req.query.includeInactive !== 'false';
  const halls = await db.listHalls({
    search: req.query.search,
    minCapacity: req.query.minCapacity,
    includeInactive,
  });
  res.json({ halls });
}

export async function getHall(req, res) {
  const hall = await db.getHallById(req.params.id);
  res.json({ hall });
}

export async function createHall(req, res) {
  const hall = await db.createHall(req.body);
  res.status(201).json({ hall });
}

export async function updateHall(req, res) {
  const hall = await db.updateHall(req.params.id, req.body);
  res.json({ hall });
}

export async function deleteHall(req, res) {
  const result = await db.deleteHall(req.params.id);
  res.json(result);
}

export async function getHallAvailability(req, res) {
  const { date, start_time, end_time, attendee_count } = req.query;
  const availability = await db.checkAvailability({
    hall_id: req.params.id,
    booking_date: date,
    start_time,
    end_time,
    attendee_count: attendee_count ? Number(attendee_count) : undefined,
  });
  res.json(availability);
}
