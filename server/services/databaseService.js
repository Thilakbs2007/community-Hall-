import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { buildInitialSeedData } from '../data/seedData.js';
import {
  findActiveMaintenanceForDate,
  findConflictingBookings,
  isPastDate,
  normalizeTime,
  timeToMinutes,
  todayIsoDate,
  sanitizeProfile,
} from './bookingLogic.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';

export class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ==============================================================================
// SUPABASE CLIENT (Server-only; never exposes service role key to browser)
// ==============================================================================
const supabase =
  env.mode === 'supabase'
    ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

// ==============================================================================
// PERSISTENT DEMO STORE (Atomic JSON persistence with mutex serialization)
// ==============================================================================
let mutexChain = Promise.resolve();

function withTransaction(fn) {
  const next = mutexChain.then(fn, fn);
  mutexChain = next.catch(() => {});
  return next;
}

function ensureStoreFile() {
  const dir = path.dirname(env.demoStorePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(env.demoStorePath)) {
    const seed = buildInitialSeedData();
    fs.writeFileSync(env.demoStorePath, JSON.stringify(seed, null, 2), 'utf8');
  }
}

function readDemoStore() {
  ensureStoreFile();
  const raw = fs.readFileSync(env.demoStorePath, 'utf8');
  return JSON.parse(raw);
}

function writeDemoStore(data) {
  ensureStoreFile();
  const tmpPath = `${env.demoStorePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, env.demoStorePath);
}

function mapPgError(error) {
  const msg = String(error?.message || 'Database error');
  if (msg.includes('HALL_UNAVAILABLE')) return new AppError(400, 'HALL_UNAVAILABLE', msg.split('HALL_UNAVAILABLE:').pop().trim());
  if (msg.includes('PAST_DATE')) return new AppError(400, 'PAST_DATE', msg.split('PAST_DATE:').pop().trim());
  if (msg.includes('INVALID_TIME')) return new AppError(400, 'INVALID_TIME', msg.split('INVALID_TIME:').pop().trim());
  if (msg.includes('CAPACITY_EXCEEDED')) return new AppError(400, 'CAPACITY_EXCEEDED', msg.split('CAPACITY_EXCEEDED:').pop().trim());
  if (msg.includes('MAINTENANCE_BLOCK')) return new AppError(409, 'MAINTENANCE_BLOCK', msg.split('MAINTENANCE_BLOCK:').pop().trim());
  if (msg.includes('TIME_CONFLICT') || error?.code === '23P01') {
    return new AppError(409, 'TIME_CONFLICT', msg.includes('TIME_CONFLICT:') ? msg.split('TIME_CONFLICT:').pop().trim() : 'The selected time slot conflicts with an existing booking.');
  }
  if (msg.includes('FORBIDDEN')) return new AppError(403, 'FORBIDDEN', msg.split('FORBIDDEN:').pop().trim());
  if (msg.includes('NOT_FOUND')) return new AppError(404, 'NOT_FOUND', msg.split('NOT_FOUND:').pop().trim());
  if (msg.includes('INVALID_STATUS')) return new AppError(409, 'INVALID_STATUS', msg.split('INVALID_STATUS:').pop().trim());
  if (error?.code === '23505') return new AppError(409, 'DUPLICATE', 'A record with that unique value already exists.');
  if (error?.code === '23503') return new AppError(409, 'REFERENCED', 'This record cannot be deleted because it is referenced by existing bookings or tasks.');
  return new AppError(500, 'DATABASE_ERROR', msg);
}

// Helper to compute hall runtime status (Available / Under Maintenance / Inactive)
function enrichHall(hall, maintenanceList) {
  const today = todayIsoDate();
  const activeMaint = maintenanceList.filter(
    (m) =>
      m.hall_id === hall.id &&
      ['Scheduled', 'In Progress'].includes(m.status) &&
      m.end_date >= today
  );
  const underMaintenanceToday = activeMaint.some(
    (m) => today >= m.start_date && today <= m.end_date
  );
  return {
    ...hall,
    hourly_price: Number(hall.hourly_price ?? 0),
    facilities: Array.isArray(hall.facilities) ? hall.facilities : [],
    maintenance_status: !hall.is_active
      ? 'Inactive'
      : underMaintenanceToday
      ? 'Under Maintenance'
      : activeMaint.length > 0
      ? 'Maintenance Scheduled'
      : 'Operational',
    availability_status: !hall.is_active
      ? 'Inactive'
      : underMaintenanceToday
      ? 'Under Maintenance'
      : 'Available',
    active_maintenance_count: activeMaint.length,
    next_maintenance: activeMaint.sort((a, b) => a.start_date.localeCompare(b.start_date))[0] || null,
  };
}

function enrichBooking(booking, hallsById, profilesById) {
  const hall = hallsById.get(booking.hall_id);
  const reviewer = booking.reviewed_by ? profilesById.get(booking.reviewed_by) : null;
  const user = profilesById.get(booking.user_id);
  const startMin = timeToMinutes(booking.start_time);
  const endMin = timeToMinutes(booking.end_time);
  const durationHours = startMin >= 0 && endMin > startMin ? Number(((endMin - startMin) / 60).toFixed(2)) : 0;
  const estimatedCost = hall ? Number((durationHours * Number(hall.hourly_price || 0)).toFixed(2)) : 0;
  return {
    ...booking,
    start_time: normalizeTime(booking.start_time),
    end_time: normalizeTime(booking.end_time),
    duration_hours: durationHours,
    estimated_cost: estimatedCost,
    hall_name: hall?.name || 'Unknown Hall',
    hall_location: hall?.location || '',
    hall_capacity: hall?.capacity || 0,
    hall_image_url: hall?.image_url || '/images/grand-heritage-hall.jpg',
    hall_hourly_price: Number(hall?.hourly_price || 0),
    reviewer_name: reviewer?.full_name || null,
    user_full_name: user?.full_name || booking.full_name,
  };
}

function enrichMaintenance(record, hallsById, profilesById) {
  const hall = hallsById.get(record.hall_id);
  const staff = record.assigned_staff_id ? profilesById.get(record.assigned_staff_id) : null;
  return {
    ...record,
    hall_name: hall?.name || 'Unknown Hall',
    hall_location: hall?.location || '',
    hall_image_url: hall?.image_url || '/images/grand-heritage-hall.jpg',
    assigned_staff_name: staff?.full_name || 'Unassigned',
    assigned_staff_email: staff?.email || null,
  };
}

// ==============================================================================
// PUBLIC UNIFIED API
// ==============================================================================
export const db = {
  mode: env.mode,
  supabase,

  // ----------------------------------------------------------------------------
  // AUTH & PROFILES
  // ----------------------------------------------------------------------------
  async listDemoAccounts() {
    if (env.mode !== 'demo') return [];
    const store = readDemoStore();
    return store.profiles.filter((p) => p.is_sample).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      role: p.role,
    }));
  },

  async findProfileById(id) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw mapPgError(error);
      return data;
    }
    const store = readDemoStore();
    return sanitizeProfile(store.profiles.find((p) => p.id === id) || null);
  },

  async registerUser({ full_name, email, phone, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (env.mode === 'supabase') {
      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: full_name.trim(), phone: phone || '' },
      });
      if (authErr) throw new AppError(400, 'REGISTER_FAILED', authErr.message);

      // Ensure profile exists with member role
      const { data: profile, error: profErr } = await supabase
        .from('profiles')
        .upsert(
          {
            id: authData.user.id,
            full_name: full_name.trim(),
            email: normalizedEmail,
            phone: phone || '',
            role: 'member',
            is_sample: false,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();
      if (profErr) throw mapPgError(profErr);

      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInErr) throw new AppError(500, 'SESSION_FAILED', signInErr.message);

      return { user: profile, token: signInData.session.access_token };
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      if (store.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
      }
      const newProfile = {
        id: crypto.randomUUID(),
        full_name: full_name.trim(),
        email: normalizedEmail,
        phone: (phone || '').trim(),
        role: 'member',
        password_hash: hashPassword(password),
        is_sample: false,
        created_at: new Date().toISOString(),
      };
      store.profiles.push(newProfile);
      store.notifications.push({
        id: crypto.randomUUID(),
        user_id: newProfile.id,
        title: 'Welcome to CivicHall',
        message: 'Your community member account is ready. Browse available halls to submit your first booking request.',
        type: 'success',
        is_read: false,
        created_at: new Date().toISOString(),
      });
      writeDemoStore(store);
      return { user: sanitizeProfile(newProfile) };
    });
  },

  async loginUser({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (env.mode === 'supabase') {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data?.user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }
      const profile = await this.findProfileById(data.user.id);
      if (!profile) {
        throw new AppError(404, 'PROFILE_NOT_FOUND', 'User profile not found.');
      }
      return { user: profile, token: data.session.access_token };
    }

    const store = readDemoStore();
    const user = store.profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    return { user: sanitizeProfile(user) };
  },

  async updateProfile(userId, { full_name, phone }) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: full_name.trim(), phone: (phone || '').trim() })
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw mapPgError(error);
      return data;
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const profile = store.profiles.find((p) => p.id === userId);
      if (!profile) throw new AppError(404, 'NOT_FOUND', 'Profile not found.');
      profile.full_name = full_name.trim();
      profile.phone = (phone || '').trim();
      profile.updated_at = new Date().toISOString();
      writeDemoStore(store);
      return sanitizeProfile(profile);
    });
  },

  async listUsers({ role } = {}) {
    if (env.mode === 'supabase') {
      let query = supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (role) query = query.eq('role', role);
      const { data, error } = await query;
      if (error) throw mapPgError(error);
      return data;
    }
    const store = readDemoStore();
    let list = store.profiles.map(sanitizeProfile);
    if (role) list = list.filter((p) => p.role === role);
    return list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  },

  async updateUserRole(targetId, role, actingAdminId) {
    if (targetId === actingAdminId && role !== 'admin') {
      throw new AppError(400, 'SELF_DEMOTION', 'You cannot remove your own administrator role.');
    }
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('profiles')
        .update({ role })
        .eq('id', targetId)
        .select('*')
        .single();
      if (error) throw mapPgError(error);
      return data;
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const target = store.profiles.find((p) => p.id === targetId);
      if (!target) throw new AppError(404, 'NOT_FOUND', 'User not found.');
      target.role = role;
      target.updated_at = new Date().toISOString();
      writeDemoStore(store);
      return sanitizeProfile(target);
    });
  },

  async deleteUser(targetId, actingAdminId) {
    if (targetId === actingAdminId) {
      throw new AppError(400, 'SELF_DELETE', 'You cannot delete your own account.');
    }
    if (env.mode === 'supabase') {
      const { error } = await supabase.auth.admin.deleteUser(targetId);
      if (error) throw mapPgError(error);
      return { deleted: true };
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const idx = store.profiles.findIndex((p) => p.id === targetId);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'User not found.');
      store.profiles.splice(idx, 1);
      // Unassign maintenance tasks assigned to deleted user
      store.maintenance.forEach((m) => {
        if (m.assigned_staff_id === targetId) m.assigned_staff_id = null;
      });
      writeDemoStore(store);
      return { deleted: true };
    });
  },

  // ----------------------------------------------------------------------------
  // HALLS
  // ----------------------------------------------------------------------------
  async listHalls({ search, minCapacity, includeInactive = false } = {}) {
    let halls, maintenanceList;
    if (env.mode === 'supabase') {
      const [hRes, mRes] = await Promise.all([
        supabase.from('halls').select('*').order('name', { ascending: true }),
        supabase.from('maintenance').select('*'),
      ]);
      if (hRes.error) throw mapPgError(hRes.error);
      if (mRes.error) throw mapPgError(mRes.error);
      halls = hRes.data;
      maintenanceList = mRes.data;
    } else {
      const store = readDemoStore();
      halls = [...store.halls].sort((a, b) => a.name.localeCompare(b.name));
      maintenanceList = store.maintenance;
    }

    let result = halls.map((h) => enrichHall(h, maintenanceList));
    if (!includeInactive) result = result.filter((h) => h.is_active);
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.location.toLowerCase().includes(q) ||
          h.description.toLowerCase().includes(q) ||
          h.facilities.some((f) => f.toLowerCase().includes(q))
      );
    }
    if (minCapacity && Number(minCapacity) > 0) {
      result = result.filter((h) => h.capacity >= Number(minCapacity));
    }
    return result;
  },

  async getHallById(id) {
    let hall, maintenanceList, bookingsList;
    if (env.mode === 'supabase') {
      const [hRes, mRes, bRes] = await Promise.all([
        supabase.from('halls').select('*').eq('id', id).maybeSingle(),
        supabase.from('maintenance').select('*').eq('hall_id', id).order('start_date', { ascending: true }),
        supabase
          .from('bookings')
          .select('id, booking_date, start_time, end_time, status, event_type')
          .eq('hall_id', id)
          .in('status', ['Approved', 'Pending'])
          .gte('booking_date', todayIsoDate())
          .order('booking_date', { ascending: true }),
      ]);
      if (hRes.error) throw mapPgError(hRes.error);
      hall = hRes.data;
      maintenanceList = mRes.data || [];
      bookingsList = bRes.data || [];
    } else {
      const store = readDemoStore();
      hall = store.halls.find((h) => h.id === id) || null;
      maintenanceList = store.maintenance
        .filter((m) => m.hall_id === id)
        .sort((a, b) => a.start_date.localeCompare(b.start_date));
      const today = todayIsoDate();
      bookingsList = store.bookings
        .filter((b) => b.hall_id === id && ['Approved', 'Pending'].includes(b.status) && b.booking_date >= today)
        .sort((a, b) => a.booking_date.localeCompare(b.booking_date))
        .map((b) => ({
          id: b.id,
          booking_date: b.booking_date,
          start_time: normalizeTime(b.start_time),
          end_time: normalizeTime(b.end_time),
          status: b.status,
          event_type: b.event_type,
        }));
    }
    if (!hall) throw new AppError(404, 'NOT_FOUND', 'Community hall not found.');
    return {
      ...enrichHall(hall, maintenanceList),
      upcoming_maintenance: maintenanceList.filter(
        (m) => ['Scheduled', 'In Progress'].includes(m.status) && m.end_date >= todayIsoDate()
      ),
      upcoming_reserved_slots: bookingsList,
    };
  },

  async createHall(payload) {
    const clean = {
      name: payload.name.trim(),
      description: payload.description.trim(),
      location: payload.location.trim(),
      capacity: Number(payload.capacity),
      image_url: payload.image_url?.trim() || '/images/grand-heritage-hall.jpg',
      facilities: payload.facilities || [],
      hourly_price: Number(payload.hourly_price ?? 0),
      is_active: payload.is_active ?? true,
      is_sample: false,
    };
    if (env.mode === 'supabase') {
      const { data, error } = await supabase.from('halls').insert(clean).select('*').single();
      if (error) throw mapPgError(error);
      return enrichHall(data, []);
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      if (store.halls.some((h) => h.name.toLowerCase() === clean.name.toLowerCase())) {
        throw new AppError(409, 'DUPLICATE_NAME', 'A community hall with this name already exists.');
      }
      const created = { id: crypto.randomUUID(), ...clean, source: 'manual', created_at: new Date().toISOString() };
      store.halls.push(created);
      writeDemoStore(store);
      return enrichHall(created, store.maintenance);
    });
  },

  async importExternalHall(place) {
    const placeId = place.google_place_id || place.external_id;
    const clean = {
      name: place.name.trim(),
      description: `Verified real-world venue discovered via ${
        place.source === 'google_maps' ? 'Google Maps Places' : 'OpenStreetMap'
      }. Located at ${place.address}. Contact venue administrators to confirm setup requirements and availability.`,
      location: place.address.trim(),
      capacity: Number(place.capacity || 200),
      image_url: place.image_url?.trim() || '/images/grand-heritage-hall.jpg',
      facilities: place.facilities?.length ? place.facilities : ['Public Access', 'Event Space'],
      hourly_price: Number(place.hourly_price ?? 100),
      is_active: true,
      is_sample: false,
      latitude: place.latitude,
      longitude: place.longitude,
      google_place_id: placeId,
      source: place.source || 'google_maps',
      rating: place.rating ?? null,
      user_rating_count: place.user_rating_count ?? null,
      phone: place.phone || '',
      website_url: place.website_url || '',
      google_maps_url:
        place.google_maps_url ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.latitude},${place.longitude}`)}`,
    };

    if (env.mode === 'supabase') {
      const { data: existing } = await supabase
        .from('halls')
        .select('*')
        .eq('google_place_id', placeId)
        .maybeSingle();
      if (existing) return enrichHall(existing, []);

      const { data, error } = await supabase.from('halls').insert(clean).select('*').single();
      if (error) throw mapPgError(error);
      return enrichHall(data, []);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const existing = store.halls.find(
        (h) => h.google_place_id === placeId || h.name.toLowerCase() === clean.name.toLowerCase()
      );
      if (existing) {
        // Refresh external metadata while keeping local admin customizations
        existing.latitude = clean.latitude;
        existing.longitude = clean.longitude;
        existing.google_place_id = clean.google_place_id;
        existing.source = clean.source;
        existing.rating = clean.rating ?? existing.rating;
        existing.user_rating_count = clean.user_rating_count ?? existing.user_rating_count;
        existing.phone = clean.phone || existing.phone || '';
        existing.website_url = clean.website_url || existing.website_url || '';
        existing.google_maps_url = clean.google_maps_url;
        writeDemoStore(store);
        return enrichHall(existing, store.maintenance);
      }

      const created = { id: crypto.randomUUID(), ...clean, created_at: new Date().toISOString() };
      store.halls.push(created);
      writeDemoStore(store);
      return enrichHall(created, store.maintenance);
    });
  },

  async updateHall(id, payload) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('halls')
        .update({
          ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
          ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
          ...(payload.location !== undefined ? { location: payload.location.trim() } : {}),
          ...(payload.capacity !== undefined ? { capacity: Number(payload.capacity) } : {}),
          ...(payload.image_url !== undefined ? { image_url: payload.image_url.trim() || '/images/grand-heritage-hall.jpg' } : {}),
          ...(payload.facilities !== undefined ? { facilities: payload.facilities } : {}),
          ...(payload.hourly_price !== undefined ? { hourly_price: Number(payload.hourly_price) } : {}),
          ...(payload.is_active !== undefined ? { is_active: Boolean(payload.is_active) } : {}),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw mapPgError(error);
      return enrichHall(data, []);
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const hall = store.halls.find((h) => h.id === id);
      if (!hall) throw new AppError(404, 'NOT_FOUND', 'Community hall not found.');
      if (
        payload.name &&
        store.halls.some((h) => h.id !== id && h.name.toLowerCase() === payload.name.trim().toLowerCase())
      ) {
        throw new AppError(409, 'DUPLICATE_NAME', 'Another hall with this name already exists.');
      }
      Object.assign(hall, {
        ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
        ...(payload.location !== undefined ? { location: payload.location.trim() } : {}),
        ...(payload.capacity !== undefined ? { capacity: Number(payload.capacity) } : {}),
        ...(payload.image_url !== undefined ? { image_url: payload.image_url.trim() || '/images/grand-heritage-hall.jpg' } : {}),
        ...(payload.facilities !== undefined ? { facilities: payload.facilities } : {}),
        ...(payload.hourly_price !== undefined ? { hourly_price: Number(payload.hourly_price) } : {}),
        ...(payload.is_active !== undefined ? { is_active: Boolean(payload.is_active) } : {}),
        updated_at: new Date().toISOString(),
      });
      writeDemoStore(store);
      return enrichHall(hall, store.maintenance);
    });
  },

  async deleteHall(id) {
    if (env.mode === 'supabase') {
      const { error } = await supabase.from('halls').delete().eq('id', id);
      if (error) throw mapPgError(error);
      return { deleted: true };
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const idx = store.halls.findIndex((h) => h.id === id);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'Community hall not found.');
      const activeBookings = store.bookings.filter(
        (b) => b.hall_id === id && ['Pending', 'Approved'].includes(b.status)
      );
      if (activeBookings.length > 0) {
        throw new AppError(
          409,
          'HALL_HAS_BOOKINGS',
          `Cannot delete hall while ${activeBookings.length} active booking(s) exist. Set the hall to Inactive instead.`
        );
      }
      store.halls.splice(idx, 1);
      store.maintenance = store.maintenance.filter((m) => m.hall_id !== id);
      writeDemoStore(store);
      return { deleted: true };
    });
  },

  // ----------------------------------------------------------------------------
  // AVAILABILITY CHECK
  // ----------------------------------------------------------------------------
  async checkAvailability({ hall_id, booking_date, start_time, end_time, attendee_count, exclude_booking_id }) {
    let hall, bookings, maintenanceList;
    if (env.mode === 'supabase') {
      const [hRes, bRes, mRes] = await Promise.all([
        supabase.from('halls').select('*').eq('id', hall_id).maybeSingle(),
        supabase.from('bookings').select('*').eq('hall_id', hall_id).eq('booking_date', booking_date).in('status', ['Pending', 'Approved']),
        supabase.from('maintenance').select('*').eq('hall_id', hall_id).in('status', ['Scheduled', 'In Progress']),
      ]);
      if (hRes.error) throw mapPgError(hRes.error);
      if (bRes.error) throw mapPgError(bRes.error);
      if (mRes.error) throw mapPgError(mRes.error);
      hall = hRes.data;
      bookings = bRes.data;
      maintenanceList = mRes.data;
    } else {
      const store = readDemoStore();
      hall = store.halls.find((h) => h.id === hall_id) || null;
      bookings = store.bookings.filter(
        (b) => b.hall_id === hall_id && b.booking_date === booking_date && ['Pending', 'Approved'].includes(b.status)
      );
      maintenanceList = store.maintenance.filter((m) => m.hall_id === hall_id);
    }

    if (!hall) {
      return { available: false, reason: 'Selected community hall was not found.', conflicts: [], maintenance: [], day_slots: [] };
    }
    if (!hall.is_active) {
      return { available: false, reason: 'This community hall is currently inactive and unavailable for booking.', conflicts: [], maintenance: [], day_slots: [] };
    }
    if (booking_date && isPastDate(booking_date)) {
      return { available: false, reason: 'Bookings cannot be scheduled for past dates.', conflicts: [], maintenance: [], day_slots: [] };
    }

    const activeMaint = booking_date ? findActiveMaintenanceForDate(maintenanceList, hall_id, booking_date) : [];
    const daySlots = bookings.map((b) => ({
      id: b.id,
      start_time: normalizeTime(b.start_time),
      end_time: normalizeTime(b.end_time),
      status: b.status,
    }));

    if (activeMaint.length > 0) {
      return {
        available: false,
        reason: `Hall is blocked for maintenance: "${activeMaint[0].title}" (${activeMaint[0].start_date} to ${activeMaint[0].end_date}).`,
        conflicts: [],
        maintenance: activeMaint.map((m) => ({ id: m.id, title: m.title, start_date: m.start_date, end_date: m.end_date, status: m.status, priority: m.priority })),
        day_slots: daySlots,
      };
    }

    if (attendee_count && Number(attendee_count) > hall.capacity) {
      return {
        available: false,
        reason: `Attendee count (${attendee_count}) exceeds ${hall.name}'s maximum capacity of ${hall.capacity}.`,
        conflicts: [],
        maintenance: [],
        day_slots: daySlots,
      };
    }

    if (start_time && end_time) {
      if (timeToMinutes(end_time) <= timeToMinutes(start_time)) {
        return {
          available: false,
          reason: 'End time must be later than start time.',
          conflicts: [],
          maintenance: [],
          day_slots: daySlots,
        };
      }
      const conflicts = findConflictingBookings(bookings, hall_id, booking_date, start_time, end_time, ['Pending', 'Approved'], exclude_booking_id);
      if (conflicts.length > 0) {
        const hasApproved = conflicts.some((c) => c.status === 'Approved');
        return {
          available: false,
          reason: hasApproved
            ? 'The selected time slot conflicts with an already approved booking.'
            : 'The selected time slot conflicts with another pending booking request awaiting review.',
          conflicts: conflicts.map((c) => ({
            start_time: normalizeTime(c.start_time),
            end_time: normalizeTime(c.end_time),
            status: c.status,
          })),
          maintenance: [],
          day_slots: daySlots,
        };
      }
    }

    const durationHours =
      start_time && end_time ? Number(((timeToMinutes(end_time) - timeToMinutes(start_time)) / 60).toFixed(2)) : 0;

    return {
      available: true,
      reason: 'This hall and time slot are available for booking.',
      conflicts: [],
      maintenance: [],
      day_slots: daySlots,
      hall_capacity: hall.capacity,
      estimated_cost: Number((durationHours * Number(hall.hourly_price || 0)).toFixed(2)),
    };
  },

  // ----------------------------------------------------------------------------
  // BOOKINGS
  // ----------------------------------------------------------------------------
  async listBookings({ user, status, hallId, search, fromDate, toDate } = {}) {
    let bookings, halls, profiles;
    if (env.mode === 'supabase') {
      const [bRes, hRes, pRes] = await Promise.all([
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('halls').select('*'),
        supabase.from('profiles').select('id, full_name, email, role'),
      ]);
      if (bRes.error) throw mapPgError(bRes.error);
      if (hRes.error) throw mapPgError(hRes.error);
      if (pRes.error) throw mapPgError(pRes.error);
      bookings = bRes.data;
      halls = hRes.data;
      profiles = pRes.data;
    } else {
      const store = readDemoStore();
      bookings = [...store.bookings].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      halls = store.halls;
      profiles = store.profiles.map(sanitizeProfile);
    }

    const hallsById = new Map(halls.map((h) => [h.id, h]));
    const profilesById = new Map(profiles.map((p) => [p.id, p]));

    let list = bookings.map((b) => enrichBooking(b, hallsById, profilesById));

    // Role-based scoping: members ONLY see their own bookings
    if (user?.role === 'member') {
      list = list.filter((b) => b.user_id === user.id);
    } else if (user?.role === 'maintenance') {
      // Maintenance staff have no access to personal member booking details
      return [];
    }

    if (status && status !== 'All') list = list.filter((b) => b.status === status);
    if (hallId && hallId !== 'All') list = list.filter((b) => b.hall_id === hallId);
    if (fromDate) list = list.filter((b) => b.booking_date >= fromDate);
    if (toDate) list = list.filter((b) => b.booking_date <= toDate);
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.event_name.toLowerCase().includes(q) ||
          b.full_name.toLowerCase().includes(q) ||
          b.email.toLowerCase().includes(q) ||
          b.hall_name.toLowerCase().includes(q) ||
          b.event_type.toLowerCase().includes(q)
      );
    }

    return list;
  },

  async getBookingById(id, user) {
    let booking, halls, profiles;
    if (env.mode === 'supabase') {
      const [bRes, hRes, pRes] = await Promise.all([
        supabase.from('bookings').select('*').eq('id', id).maybeSingle(),
        supabase.from('halls').select('*'),
        supabase.from('profiles').select('id, full_name, email, role'),
      ]);
      if (bRes.error) throw mapPgError(bRes.error);
      booking = bRes.data;
      halls = hRes.data || [];
      profiles = pRes.data || [];
    } else {
      const store = readDemoStore();
      booking = store.bookings.find((b) => b.id === id) || null;
      halls = store.halls;
      profiles = store.profiles.map(sanitizeProfile);
    }
    if (!booking) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
    if (user.role !== 'admin' && booking.user_id !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this booking.');
    }
    const hallsById = new Map(halls.map((h) => [h.id, h]));
    const profilesById = new Map(profiles.map((p) => [p.id, p]));
    return enrichBooking(booking, hallsById, profilesById);
  },

  async createBooking(user, payload) {
    const start_time = normalizeTime(payload.start_time);
    const end_time = normalizeTime(payload.end_time);

    if (isPastDate(payload.booking_date)) {
      throw new AppError(400, 'PAST_DATE', 'Bookings cannot be made for past dates.');
    }
    if (timeToMinutes(end_time) <= timeToMinutes(start_time)) {
      throw new AppError(400, 'INVALID_TIME', 'End time must be later than start time.');
    }

    if (env.mode === 'supabase') {
      const { data, error } = await supabase.rpc('create_booking_safe', {
        p_user_id: user.id,
        p_hall_id: payload.hall_id,
        p_full_name: payload.full_name.trim(),
        p_email: payload.email.trim().toLowerCase(),
        p_event_name: payload.event_name.trim(),
        p_event_type: payload.event_type.trim(),
        p_attendee_count: Number(payload.attendee_count),
        p_booking_date: payload.booking_date,
        p_start_time: start_time,
        p_end_time: end_time,
        p_contact_number: payload.contact_number.trim(),
        p_additional_requirements: (payload.additional_requirements || '').trim(),
      });
      if (error) throw mapPgError(error);
      return this.getBookingById(data.id, user);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const hall = store.halls.find((h) => h.id === payload.hall_id && h.is_active);
      if (!hall) {
        throw new AppError(400, 'HALL_UNAVAILABLE', 'Selected community hall is not available for booking.');
      }
      if (Number(payload.attendee_count) > hall.capacity) {
        throw new AppError(
          400,
          'CAPACITY_EXCEEDED',
          `Attendee count (${payload.attendee_count}) exceeds ${hall.name}'s capacity (${hall.capacity}).`
        );
      }

      const maint = findActiveMaintenanceForDate(store.maintenance, payload.hall_id, payload.booking_date);
      if (maint.length > 0) {
        throw new AppError(
          409,
          'MAINTENANCE_BLOCK',
          `This hall is blocked for maintenance on ${payload.booking_date}: "${maint[0].title}".`
        );
      }

      const conflicts = findConflictingBookings(
        store.bookings,
        payload.hall_id,
        payload.booking_date,
        start_time,
        end_time,
        ['Pending', 'Approved']
      );
      if (conflicts.length > 0) {
        const hasApproved = conflicts.some((c) => c.status === 'Approved');
        throw new AppError(
          409,
          'TIME_CONFLICT',
          hasApproved
            ? 'The selected time slot conflicts with an already approved booking.'
            : 'The selected time slot conflicts with an existing pending booking request.'
        );
      }

      const created = {
        id: crypto.randomUUID(),
        user_id: user.id,
        hall_id: payload.hall_id,
        full_name: payload.full_name.trim(),
        email: payload.email.trim().toLowerCase(),
        event_name: payload.event_name.trim(),
        event_type: payload.event_type.trim(),
        attendee_count: Number(payload.attendee_count),
        booking_date: payload.booking_date,
        start_time,
        end_time,
        contact_number: payload.contact_number.trim(),
        additional_requirements: (payload.additional_requirements || '').trim(),
        status: 'Pending',
        admin_notes: '',
        reviewed_by: null,
        reviewed_at: null,
        is_sample: false,
        created_at: new Date().toISOString(),
      };
      store.bookings.push(created);

      // Notify all admins
      store.profiles
        .filter((p) => p.role === 'admin')
        .forEach((admin) => {
          store.notifications.push({
            id: crypto.randomUUID(),
            user_id: admin.id,
            title: 'New Booking Request',
            message: `${created.full_name} requested ${hall.name} on ${created.booking_date} (${start_time}–${end_time}).`,
            type: 'info',
            is_read: false,
            created_at: new Date().toISOString(),
          });
        });

      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichBooking(created, hallsById, profilesById);
    });
  },

  async approveBooking(id, adminUser, adminNotes = '') {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase.rpc('approve_booking_safe', {
        p_booking_id: id,
        p_admin_id: adminUser.id,
        p_admin_notes: adminNotes || '',
      });
      if (error) throw mapPgError(error);
      return this.getBookingById(data.id, adminUser);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const booking = store.bookings.find((b) => b.id === id);
      if (!booking) throw new AppError(404, 'NOT_FOUND', 'Booking request not found.');
      if (booking.status !== 'Pending') {
        throw new AppError(409, 'INVALID_STATUS', `Only pending requests can be approved (current status: ${booking.status}).`);
      }
      if (isPastDate(booking.booking_date)) {
        throw new AppError(400, 'PAST_DATE', 'Cannot approve a booking scheduled in the past.');
      }
      const hall = store.halls.find((h) => h.id === booking.hall_id);
      if (!hall || !hall.is_active) {
        throw new AppError(400, 'HALL_UNAVAILABLE', 'This hall is no longer active for bookings.');
      }

      const maint = findActiveMaintenanceForDate(store.maintenance, booking.hall_id, booking.booking_date);
      if (maint.length > 0) {
        throw new AppError(
          409,
          'MAINTENANCE_BLOCK',
          `Cannot approve: hall is blocked by maintenance "${maint[0].title}" on ${booking.booking_date}.`
        );
      }

      const conflicts = findConflictingBookings(
        store.bookings,
        booking.hall_id,
        booking.booking_date,
        booking.start_time,
        booking.end_time,
        ['Approved'],
        booking.id
      );
      if (conflicts.length > 0) {
        throw new AppError(
          409,
          'TIME_CONFLICT',
          'Another booking is already approved for an overlapping time slot.'
        );
      }

      booking.status = 'Approved';
      booking.admin_notes = (adminNotes || '').trim();
      booking.reviewed_by = adminUser.id;
      booking.reviewed_at = new Date().toISOString();
      booking.updated_at = new Date().toISOString();

      store.notifications.push({
        id: crypto.randomUUID(),
        user_id: booking.user_id,
        title: 'Booking Approved',
        message: `Your booking "${booking.event_name}" at ${hall.name} on ${booking.booking_date} (${booking.start_time}–${booking.end_time}) has been approved.`,
        type: 'success',
        is_read: false,
        created_at: new Date().toISOString(),
      });

      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichBooking(booking, hallsById, profilesById);
    });
  },

  async rejectBooking(id, adminUser, adminNotes = '') {
    if (env.mode === 'supabase') {
      const { data: existing, error: fetchErr } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle();
      if (fetchErr) throw mapPgError(fetchErr);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
      if (existing.status !== 'Pending') {
        throw new AppError(409, 'INVALID_STATUS', `Only pending requests can be rejected (current: ${existing.status}).`);
      }
      const { error } = await supabase
        .from('bookings')
        .update({
          status: 'Rejected',
          admin_notes: (adminNotes || '').trim(),
          reviewed_by: adminUser.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', id);
      if (error) throw mapPgError(error);
      await supabase.from('notifications').insert({
        user_id: existing.user_id,
        title: 'Booking Rejected',
        message: `Your booking "${existing.event_name}" on ${existing.booking_date} was rejected.${adminNotes ? ` Note: ${adminNotes}` : ''}`,
        type: 'error',
      });
      return this.getBookingById(id, adminUser);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const booking = store.bookings.find((b) => b.id === id);
      if (!booking) throw new AppError(404, 'NOT_FOUND', 'Booking request not found.');
      if (booking.status !== 'Pending') {
        throw new AppError(409, 'INVALID_STATUS', `Only pending requests can be rejected (current status: ${booking.status}).`);
      }
      booking.status = 'Rejected';
      booking.admin_notes = (adminNotes || '').trim();
      booking.reviewed_by = adminUser.id;
      booking.reviewed_at = new Date().toISOString();
      booking.updated_at = new Date().toISOString();

      store.notifications.push({
        id: crypto.randomUUID(),
        user_id: booking.user_id,
        title: 'Booking Rejected',
        message: `Your booking "${booking.event_name}" on ${booking.booking_date} was rejected.${booking.admin_notes ? ` Reason: ${booking.admin_notes}` : ''}`,
        type: 'error',
        is_read: false,
        created_at: new Date().toISOString(),
      });

      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichBooking(booking, hallsById, profilesById);
    });
  },

  async cancelBooking(id, user) {
    if (env.mode === 'supabase') {
      const { data: existing, error: fetchErr } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle();
      if (fetchErr) throw mapPgError(fetchErr);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
      if (user.role !== 'admin' && existing.user_id !== user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings.');
      }
      if (!['Pending', 'Approved'].includes(existing.status)) {
        throw new AppError(409, 'INVALID_STATUS', `Cannot cancel a booking with status "${existing.status}".`);
      }
      if (existing.booking_date < todayIsoDate()) {
        throw new AppError(400, 'PAST_DATE', 'Past bookings cannot be cancelled.');
      }
      const { error } = await supabase.from('bookings').update({ status: 'Cancelled' }).eq('id', id);
      if (error) throw mapPgError(error);
      return this.getBookingById(id, user);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const booking = store.bookings.find((b) => b.id === id);
      if (!booking) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
      if (user.role !== 'admin' && booking.user_id !== user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings.');
      }
      if (!['Pending', 'Approved'].includes(booking.status)) {
        throw new AppError(409, 'INVALID_STATUS', `Cannot cancel a booking with status "${booking.status}".`);
      }
      if (isPastDate(booking.booking_date)) {
        throw new AppError(400, 'PAST_DATE', 'Past bookings cannot be cancelled.');
      }
      booking.status = 'Cancelled';
      booking.updated_at = new Date().toISOString();
      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichBooking(booking, hallsById, profilesById);
    });
  },

  async completeBooking(id, adminUser) {
    if (env.mode === 'supabase') {
      const { data: existing, error: fetchErr } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle();
      if (fetchErr) throw mapPgError(fetchErr);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
      if (existing.status !== 'Approved') {
        throw new AppError(409, 'INVALID_STATUS', 'Only approved bookings can be marked completed.');
      }
      const { error } = await supabase.from('bookings').update({ status: 'Completed' }).eq('id', id);
      if (error) throw mapPgError(error);
      return this.getBookingById(id, adminUser);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const booking = store.bookings.find((b) => b.id === id);
      if (!booking) throw new AppError(404, 'NOT_FOUND', 'Booking not found.');
      if (booking.status !== 'Approved') {
        throw new AppError(409, 'INVALID_STATUS', 'Only approved bookings can be marked completed.');
      }
      booking.status = 'Completed';
      booking.updated_at = new Date().toISOString();
      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichBooking(booking, hallsById, profilesById);
    });
  },

  // ----------------------------------------------------------------------------
  // MAINTENANCE
  // ----------------------------------------------------------------------------
  async listMaintenance({ user, assignedOnly = false, status, hallId } = {}) {
    let records, halls, profiles;
    if (env.mode === 'supabase') {
      const [mRes, hRes, pRes] = await Promise.all([
        supabase.from('maintenance').select('*').order('start_date', { ascending: true }),
        supabase.from('halls').select('*'),
        supabase.from('profiles').select('id, full_name, email, role'),
      ]);
      if (mRes.error) throw mapPgError(mRes.error);
      if (hRes.error) throw mapPgError(hRes.error);
      if (pRes.error) throw mapPgError(pRes.error);
      records = mRes.data;
      halls = hRes.data;
      profiles = pRes.data;
    } else {
      const store = readDemoStore();
      records = [...store.maintenance].sort((a, b) => a.start_date.localeCompare(b.start_date));
      halls = store.halls;
      profiles = store.profiles.map(sanitizeProfile);
    }

    const hallsById = new Map(halls.map((h) => [h.id, h]));
    const profilesById = new Map(profiles.map((p) => [p.id, p]));
    let list = records.map((m) => enrichMaintenance(m, hallsById, profilesById));

    if (assignedOnly && user) {
      list = list.filter((m) => m.assigned_staff_id === user.id);
    }
    if (status && status !== 'All') list = list.filter((m) => m.status === status);
    if (hallId && hallId !== 'All') list = list.filter((m) => m.hall_id === hallId);
    return list;
  },

  async getMaintenanceById(id) {
    const list = await this.listMaintenance();
    const record = list.find((m) => m.id === id);
    if (!record) throw new AppError(404, 'NOT_FOUND', 'Maintenance record not found.');
    return record;
  },

  async createMaintenance(payload) {
    if (payload.end_date < payload.start_date) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'End date must be on or after start date.');
    }

    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('maintenance')
        .insert({
          hall_id: payload.hall_id,
          assigned_staff_id: payload.assigned_staff_id || null,
          title: payload.title.trim(),
          description: (payload.description || '').trim(),
          start_date: payload.start_date,
          end_date: payload.end_date,
          priority: payload.priority || 'Medium',
          status: payload.status || 'Scheduled',
          notes: (payload.notes || '').trim(),
          is_sample: false,
        })
        .select('*')
        .single();
      if (error) throw mapPgError(error);
      if (data.assigned_staff_id) {
        await supabase.from('notifications').insert({
          user_id: data.assigned_staff_id,
          title: 'New Maintenance Task Assigned',
          message: `Task "${data.title}" (${data.start_date} to ${data.end_date}) has been assigned to you.`,
          type: 'info',
        });
      }
      return this.getMaintenanceById(data.id);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const hall = store.halls.find((h) => h.id === payload.hall_id);
      if (!hall) throw new AppError(404, 'NOT_FOUND', 'Selected hall not found.');

      const created = {
        id: crypto.randomUUID(),
        hall_id: payload.hall_id,
        assigned_staff_id: payload.assigned_staff_id || null,
        title: payload.title.trim(),
        description: (payload.description || '').trim(),
        start_date: payload.start_date,
        end_date: payload.end_date,
        priority: payload.priority || 'Medium',
        status: payload.status || 'Scheduled',
        notes: (payload.notes || '').trim(),
        is_sample: false,
        created_at: new Date().toISOString(),
      };
      store.maintenance.push(created);

      if (created.assigned_staff_id) {
        store.notifications.push({
          id: crypto.randomUUID(),
          user_id: created.assigned_staff_id,
          title: 'New Maintenance Task Assigned',
          message: `Task "${created.title}" at ${hall.name} (${created.start_date} to ${created.end_date}) has been assigned to you.`,
          type: 'info',
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }

      // Warn admins if any approved bookings already sit inside this maintenance window
      const impactedCount = store.bookings.filter(
        (b) =>
          b.hall_id === payload.hall_id &&
          b.status === 'Approved' &&
          b.booking_date >= payload.start_date &&
          b.booking_date <= payload.end_date
      ).length;

      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return { ...enrichMaintenance(created, hallsById, profilesById), impacted_approved_bookings: impactedCount };
    });
  },

  async updateMaintenance(id, payload, user) {
    if (env.mode === 'supabase') {
      const { data: existing, error: fetchErr } = await supabase.from('maintenance').select('*').eq('id', id).maybeSingle();
      if (fetchErr) throw mapPgError(fetchErr);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Maintenance task not found.');
      if (user.role === 'maintenance' && existing.assigned_staff_id !== user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only update maintenance tasks assigned to you.');
      }
      const updates =
        user.role === 'maintenance'
          ? {
              ...(payload.status !== undefined ? { status: payload.status } : {}),
              ...(payload.notes !== undefined ? { notes: payload.notes.trim() } : {}),
            }
          : {
              ...(payload.hall_id !== undefined ? { hall_id: payload.hall_id } : {}),
              ...(payload.assigned_staff_id !== undefined ? { assigned_staff_id: payload.assigned_staff_id || null } : {}),
              ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
              ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
              ...(payload.start_date !== undefined ? { start_date: payload.start_date } : {}),
              ...(payload.end_date !== undefined ? { end_date: payload.end_date } : {}),
              ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
              ...(payload.status !== undefined ? { status: payload.status } : {}),
              ...(payload.notes !== undefined ? { notes: payload.notes.trim() } : {}),
            };
      const { error } = await supabase.from('maintenance').update(updates).eq('id', id);
      if (error) throw mapPgError(error);
      return this.getMaintenanceById(id);
    }

    return withTransaction(async () => {
      const store = readDemoStore();
      const record = store.maintenance.find((m) => m.id === id);
      if (!record) throw new AppError(404, 'NOT_FOUND', 'Maintenance task not found.');
      if (user.role === 'maintenance' && record.assigned_staff_id !== user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only update maintenance tasks assigned to you.');
      }
      if (user.role === 'maintenance') {
        if (payload.status !== undefined) record.status = payload.status;
        if (payload.notes !== undefined) record.notes = payload.notes.trim();
      } else {
        const nextStart = payload.start_date ?? record.start_date;
        const nextEnd = payload.end_date ?? record.end_date;
        if (nextEnd < nextStart) {
          throw new AppError(400, 'INVALID_DATE_RANGE', 'End date must be on or after start date.');
        }
        Object.assign(record, {
          ...(payload.hall_id !== undefined ? { hall_id: payload.hall_id } : {}),
          ...(payload.assigned_staff_id !== undefined ? { assigned_staff_id: payload.assigned_staff_id || null } : {}),
          ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
          ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
          start_date: nextStart,
          end_date: nextEnd,
          ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
          ...(payload.status !== undefined ? { status: payload.status } : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes.trim() } : {}),
        });
      }
      record.updated_at = new Date().toISOString();

      if (payload.status === 'Completed' && user.role === 'maintenance') {
        store.profiles
          .filter((p) => p.role === 'admin')
          .forEach((admin) => {
            store.notifications.push({
              id: crypto.randomUUID(),
              user_id: admin.id,
              title: 'Maintenance Completed',
              message: `${user.full_name} marked "${record.title}" as Completed.`,
              type: 'success',
              is_read: false,
              created_at: new Date().toISOString(),
            });
          });
      }

      writeDemoStore(store);
      const hallsById = new Map(store.halls.map((h) => [h.id, h]));
      const profilesById = new Map(store.profiles.map((p) => [p.id, sanitizeProfile(p)]));
      return enrichMaintenance(record, hallsById, profilesById);
    });
  },

  async deleteMaintenance(id) {
    if (env.mode === 'supabase') {
      const { error } = await supabase.from('maintenance').delete().eq('id', id);
      if (error) throw mapPgError(error);
      return { deleted: true };
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const idx = store.maintenance.findIndex((m) => m.id === id);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'Maintenance record not found.');
      store.maintenance.splice(idx, 1);
      writeDemoStore(store);
      return { deleted: true };
    });
  },

  // ----------------------------------------------------------------------------
  // NOTIFICATIONS & SETTINGS
  // ----------------------------------------------------------------------------
  async listNotifications(userId) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) throw mapPgError(error);
      return data;
    }
    const store = readDemoStore();
    return store.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      .slice(0, 40);
  },

  async markNotificationRead(id, userId) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw mapPgError(error);
      return data;
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      const n = store.notifications.find((item) => item.id === id && item.user_id === userId);
      if (n) n.is_read = true;
      writeDemoStore(store);
      return n || null;
    });
  },

  async markAllNotificationsRead(userId) {
    if (env.mode === 'supabase') {
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId);
      if (error) throw mapPgError(error);
      return { success: true };
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      store.notifications.forEach((n) => {
        if (n.user_id === userId) n.is_read = true;
      });
      writeDemoStore(store);
      return { success: true };
    });
  },

  async getSettings() {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
      if (error) throw mapPgError(error);
      return data;
    }
    const store = readDemoStore();
    return store.settings;
  },

  async updateSettings(payload) {
    if (env.mode === 'supabase') {
      const { data, error } = await supabase
        .from('settings')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .select('*')
        .single();
      if (error) throw mapPgError(error);
      return data;
    }
    return withTransaction(async () => {
      const store = readDemoStore();
      store.settings = { ...store.settings, ...payload, id: 1, updated_at: new Date().toISOString() };
      writeDemoStore(store);
      return store.settings;
    });
  },

  // ----------------------------------------------------------------------------
  // CALENDAR FEED (Privacy-aware)
  // ----------------------------------------------------------------------------
  async getCalendarEvents({ hallId, user } = {}) {
    let halls, bookings, maintenanceList;
    if (env.mode === 'supabase') {
      const [hRes, bRes, mRes] = await Promise.all([
        supabase.from('halls').select('id, name, location'),
        supabase.from('bookings').select('*').in('status', ['Approved', 'Pending']),
        supabase.from('maintenance').select('*').in('status', ['Scheduled', 'In Progress']),
      ]);
      halls = hRes.data || [];
      bookings = bRes.data || [];
      maintenanceList = mRes.data || [];
    } else {
      const store = readDemoStore();
      halls = store.halls;
      bookings = store.bookings.filter((b) => ['Approved', 'Pending'].includes(b.status));
      maintenanceList = store.maintenance.filter((m) => ['Scheduled', 'In Progress'].includes(m.status));
    }

    const hallsById = new Map(halls.map((h) => [h.id, h]));
    if (hallId && hallId !== 'All') {
      bookings = bookings.filter((b) => b.hall_id === hallId);
      maintenanceList = maintenanceList.filter((m) => m.hall_id === hallId);
    }

    const events = [];

    for (const b of bookings) {
      const hallName = hallsById.get(b.hall_id)?.name || 'Hall';
      const isAdmin = user?.role === 'admin';
      const isOwner = user && b.user_id === user.id;
      const showDetails = isAdmin || isOwner;
      const isApproved = b.status === 'Approved';

      events.push({
        id: `booking-${b.id}`,
        title: showDetails ? `${b.event_name} (${hallName})` : `${isApproved ? 'Reserved' : 'Pending Hold'} — ${hallName}`,
        start: `${b.booking_date}T${normalizeTime(b.start_time)}:00`,
        end: `${b.booking_date}T${normalizeTime(b.end_time)}:00`,
        allDay: false,
        backgroundColor: isApproved ? '#059669' : '#d97706',
        borderColor: isApproved ? '#047857' : '#b45309',
        textColor: '#ffffff',
        extendedProps: {
          kind: 'booking',
          recordId: showDetails ? b.id : null,
          hallId: b.hall_id,
          hallName,
          status: b.status,
          startTime: normalizeTime(b.start_time),
          endTime: normalizeTime(b.end_time),
          date: b.booking_date,
          ...(showDetails
            ? {
                eventName: b.event_name,
                eventType: b.event_type,
                requesterName: b.full_name,
                attendeeCount: b.attendee_count,
                contactNumber: b.contact_number,
                additionalRequirements: b.additional_requirements,
              }
            : { eventName: isApproved ? 'Reserved Slot' : 'Pending Request' }),
        },
      });
    }

    // FullCalendar all-day end date is exclusive -> add 1 day
    for (const m of maintenanceList) {
      const hallName = hallsById.get(m.hall_id)?.name || 'Hall';
      const exclusiveEnd = new Date(`${m.end_date}T00:00:00`);
      exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
      const y = exclusiveEnd.getFullYear();
      const mo = String(exclusiveEnd.getMonth() + 1).padStart(2, '0');
      const d = String(exclusiveEnd.getDate()).padStart(2, '0');

      events.push({
        id: `maint-${m.id}`,
        title: `Maintenance: ${m.title} (${hallName})`,
        start: m.start_date,
        end: `${y}-${mo}-${d}`,
        allDay: true,
        backgroundColor: m.status === 'In Progress' ? '#dc2626' : '#475569',
        borderColor: m.status === 'In Progress' ? '#b91c1c' : '#334155',
        textColor: '#ffffff',
        extendedProps: {
          kind: 'maintenance',
          recordId: m.id,
          hallId: m.hall_id,
          hallName,
          title: m.title,
          description: m.description,
          startDate: m.start_date,
          endDate: m.end_date,
          priority: m.priority,
          status: m.status,
        },
      });
    }

    return events;
  },

  // ----------------------------------------------------------------------------
  // ANALYTICS (100% computed from actual stored records)
  // ----------------------------------------------------------------------------
  async getAdminAnalytics() {
    const [halls, bookings, maintenance, users] = await Promise.all([
      this.listHalls({ includeInactive: true }),
      this.listBookings({ user: { role: 'admin' } }),
      this.listMaintenance({ user: { role: 'admin' } }),
      this.listUsers(),
    ]);

    const today = todayIsoDate();
    const activeMaintenanceRecords = maintenance.filter((m) => ['Scheduled', 'In Progress'].includes(m.status));
    const hallsUnderMaintenanceToday = new Set(
      activeMaintenanceRecords.filter((m) => today >= m.start_date && today <= m.end_date).map((m) => m.hall_id)
    );

    const summary = {
      totalHalls: halls.length,
      availableHalls: halls.filter((h) => h.is_active && !hallsUnderMaintenanceToday.has(h.id)).length,
      totalBookings: bookings.length,
      pendingRequests: bookings.filter((b) => b.status === 'Pending').length,
      approvedBookings: bookings.filter((b) => b.status === 'Approved').length,
      completedBookings: bookings.filter((b) => b.status === 'Completed').length,
      rejectedBookings: bookings.filter((b) => b.status === 'Rejected').length,
      activeMaintenance: activeMaintenanceRecords.length,
      totalUsers: users.length,
      estimatedRevenue: Number(
        bookings
          .filter((b) => ['Approved', 'Completed'].includes(b.status))
          .reduce((acc, b) => acc + Number(b.estimated_cost || 0), 0)
          .toFixed(2)
      ),
    };

    // Monthly booking stats for the last 6 months (including current month)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      const inMonth = bookings.filter((b) => b.booking_date.startsWith(key));
      months.push({
        month: label,
        total: inMonth.length,
        approved: inMonth.filter((b) => ['Approved', 'Completed'].includes(b.status)).length,
        pending: inMonth.filter((b) => b.status === 'Pending').length,
        rejected: inMonth.filter((b) => b.status === 'Rejected').length,
      });
    }

    // Status distribution
    const statusOrder = ['Approved', 'Pending', 'Completed', 'Rejected', 'Cancelled'];
    const statusColors = {
      Approved: '#059669',
      Pending: '#d97706',
      Completed: '#2563eb',
      Rejected: '#dc2626',
      Cancelled: '#64748b',
    };
    const statusDistribution = statusOrder.map((name) => ({
      name,
      value: bookings.filter((b) => b.status === name).length,
      color: statusColors[name],
    }));

    // Hall utilization
    const hallUtilization = halls
      .map((h) => {
        const hb = bookings.filter((b) => b.hall_id === h.id && ['Approved', 'Completed'].includes(b.status));
        const totalHours = Number(hb.reduce((acc, b) => acc + Number(b.duration_hours || 0), 0).toFixed(1));
        return {
          name: h.name.replace('Hall', '').replace('Community', '').trim(),
          fullName: h.name,
          bookings: hb.length,
          hours: totalHours,
          revenue: Number(hb.reduce((acc, b) => acc + Number(b.estimated_cost || 0), 0).toFixed(0)),
        };
      })
      .sort((a, b) => b.bookings - a.bookings);

    // Maintenance statistics
    const maintStatusOrder = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];
    const maintenanceStats = maintStatusOrder.map((status) => ({
      name: status,
      count: maintenance.filter((m) => m.status === status).length,
    }));

    const maintenanceByPriority = ['Low', 'Medium', 'High', 'Urgent'].map((priority) => ({
      name: priority,
      count: maintenance.filter((m) => m.priority === priority).length,
    }));

    const recentRequests = bookings
      .filter((b) => b.status === 'Pending')
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      .slice(0, 6);

    const upcomingEvents = bookings
      .filter((b) => b.status === 'Approved' && b.booking_date >= today)
      .sort((a, b) => a.booking_date.localeCompare(b.booking_date))
      .slice(0, 6);

    return {
      summary,
      monthlyBookings: months,
      statusDistribution,
      hallUtilization,
      maintenanceStats,
      maintenanceByPriority,
      recentRequests,
      upcomingEvents,
    };
  },

  async getMemberAnalytics(user) {
    const [bookings, halls] = await Promise.all([
      this.listBookings({ user }),
      this.listHalls({ includeInactive: false }),
    ]);
    const today = todayIsoDate();
    return {
      summary: {
        totalBookings: bookings.length,
        pendingRequests: bookings.filter((b) => b.status === 'Pending').length,
        approvedBookings: bookings.filter((b) => b.status === 'Approved').length,
        completedBookings: bookings.filter((b) => b.status === 'Completed').length,
        rejectedBookings: bookings.filter((b) => b.status === 'Rejected').length,
        availableHalls: halls.filter((h) => h.availability_status === 'Available').length,
      },
      upcomingBookings: bookings
        .filter((b) => ['Approved', 'Pending'].includes(b.status) && b.booking_date >= today)
        .sort((a, b) => a.booking_date.localeCompare(b.booking_date))
        .slice(0, 5),
      recentBookings: bookings.slice(0, 5),
    };
  },

  async getMaintenanceAnalytics(user) {
    const [allTasks, myTasks, halls] = await Promise.all([
      this.listMaintenance({ user }),
      this.listMaintenance({ user, assignedOnly: true }),
      this.listHalls({ includeInactive: false }),
    ]);
    const today = todayIsoDate();
    return {
      summary: {
        assignedTotal: myTasks.length,
        scheduled: myTasks.filter((t) => t.status === 'Scheduled').length,
        inProgress: myTasks.filter((t) => t.status === 'In Progress').length,
        completed: myTasks.filter((t) => t.status === 'Completed').length,
        urgentCount: myTasks.filter((t) => ['High', 'Urgent'].includes(t.priority) && t.status !== 'Completed').length,
        hallsMonitored: halls.length,
      },
      activeTasks: myTasks
        .filter((t) => ['Scheduled', 'In Progress'].includes(t.status))
        .sort((a, b) => a.start_date.localeCompare(b.start_date))
        .slice(0, 6),
      upcomingSchedule: allTasks
        .filter((t) => t.end_date >= today && ['Scheduled', 'In Progress'].includes(t.status))
        .slice(0, 6),
    };
  },
};
