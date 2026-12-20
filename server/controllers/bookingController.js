import { z } from 'zod';
import { db } from '../services/databaseService.js';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const availabilityCheckSchema = z.object({
  hall_id: z.string().min(1, 'Please select a community hall.'),
  booking_date: z.string().regex(dateRegex, 'Booking date must be YYYY-MM-DD.'),
  start_time: z.string().regex(timeRegex, 'Start time must be HH:MM.').optional(),
  end_time: z.string().regex(timeRegex, 'End time must be HH:MM.').optional(),
  attendee_count: z.coerce.number().int().min(1).optional(),
});

export const createBookingSchema = z.object({
  hall_id: z.string().min(1, 'Please select a community hall.'),
  full_name: z.string().trim().min(2, 'Full name is required.'),
  contact_number: z.string().trim().min(7, 'Please enter a valid contact number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  event_name: z.string().trim().min(3, 'Event name must be at least 3 characters.'),
  event_type: z.string().trim().min(2, 'Please choose an event category.'),
  attendee_count: z.coerce.number().int().min(1, 'Expected attendees must be at least 1.'),
  booking_date: z.string().regex(dateRegex, 'Booking date must be YYYY-MM-DD.'),
  start_time: z.string().regex(timeRegex, 'Start time must be HH:MM.'),
  end_time: z.string().regex(timeRegex, 'End time must be HH:MM.'),
  additional_requirements: z.string().trim().max(1000).optional().default(''),
});

export const reviewBookingSchema = z.object({
  admin_notes: z.string().trim().max(500).optional().default(''),
});

export async function listBookings(req, res) {
  const bookings = await db.listBookings({
    user: req.user,
    status: req.query.status,
    hallId: req.query.hallId,
    search: req.query.search,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  });
  res.json({ bookings });
}

export async function getBooking(req, res) {
  const booking = await db.getBookingById(req.params.id, req.user);
  res.json({ booking });
}

export async function checkAvailability(req, res) {
  const result = await db.checkAvailability(req.body);
  res.json(result);
}

export async function createBooking(req, res) {
  const booking = await db.createBooking(req.user, req.body);
  res.status(201).json({ booking });
}

export async function approveBooking(req, res) {
  const booking = await db.approveBooking(req.params.id, req.user, req.body.admin_notes);
  res.json({ booking });
}

export async function rejectBooking(req, res) {
  const booking = await db.rejectBooking(req.params.id, req.user, req.body.admin_notes);
  res.json({ booking });
}

export async function cancelBooking(req, res) {
  const booking = await db.cancelBooking(req.params.id, req.user);
  res.json({ booking });
}

export async function completeBooking(req, res) {
  const booking = await db.completeBooking(req.params.id, req.user);
  res.json({ booking });
}
