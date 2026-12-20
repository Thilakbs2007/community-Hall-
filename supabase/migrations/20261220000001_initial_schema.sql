-- ==============================================================================
-- CivicHall — Community Hall Booking & Management System
-- Migration 001: Core Schema, Constraints, Indexes, RLS & Transactional RPCs
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ------------------------------------------------------------------------------
-- 1. TABLES
-- ------------------------------------------------------------------------------

-- Profiles (linked 1:1 with auth.users in Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'maintenance')),
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Community Halls
CREATE TABLE IF NOT EXISTS public.halls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 3),
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0 AND capacity <= 10000),
  image_url TEXT NOT NULL DEFAULT '/images/grand-heritage-hall.jpg',
  facilities TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  hourly_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (hourly_price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bookings
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  event_name TEXT NOT NULL CHECK (char_length(trim(event_name)) >= 3),
  event_type TEXT NOT NULL,
  attendee_count INTEGER NOT NULL CHECK (attendee_count > 0),
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  contact_number TEXT NOT NULL,
  additional_requirements TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled', 'Completed')),
  admin_notes TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- Maintenance Schedules
CREATE TABLE IF NOT EXISTS public.maintenance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  description TEXT NOT NULL DEFAULT '',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Cancelled')),
  notes TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_maintenance_date_range CHECK (end_date >= start_date)
);

-- Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- System Settings (singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  organization_name TEXT NOT NULL DEFAULT 'CivicHall Community Center',
  contact_email TEXT NOT NULL DEFAULT 'admin@civichall.local',
  contact_phone TEXT NOT NULL DEFAULT '+1 (555) 234-5678',
  opening_time TIME NOT NULL DEFAULT '07:00',
  closing_time TIME NOT NULL DEFAULT '22:00',
  max_advance_days INTEGER NOT NULL DEFAULT 180 CHECK (max_advance_days >= 7),
  cancellation_notice_hours INTEGER NOT NULL DEFAULT 24 CHECK (cancellation_notice_hours >= 0),
  require_admin_approval BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. INDEXES
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_bookings_hall_date_status ON public.bookings(hall_id, booking_date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_hall_dates ON public.maintenance(hall_id, start_date, end_date, status);
CREATE INDEX IF NOT EXISTS idx_maintenance_staff ON public.maintenance(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- Prevent overlapping Approved bookings at the database level as an extra guardrail
-- (Pending & Maintenance checks are handled atomically inside RPCs below)
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS no_overlapping_approved_bookings;
ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_approved_bookings
  EXCLUDE USING gist (
    hall_id WITH =,
    booking_date WITH =,
    tsrange(
      (booking_date + start_time)::timestamp,
      (booking_date + end_time)::timestamp,
      '[)'
    ) WITH &&
  )
  WHERE (status = 'Approved');

-- ------------------------------------------------------------------------------
-- 3. UPDATED_AT TRIGGERS & AUTH USER SYNC
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_halls_updated_at ON public.halls;
CREATE TRIGGER trg_halls_updated_at BEFORE UPDATE ON public.halls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_maintenance_updated_at ON public.maintenance;
CREATE TRIGGER trg_maintenance_updated_at BEFORE UPDATE ON public.maintenance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a member profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    'member' -- Always default to least-privilege role on public signup
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 4. HELPER FUNCTIONS FOR RLS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ------------------------------------------------------------------------------
-- 5. TRANSACTIONAL BOOKING CREATION & APPROVAL RPCs
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_booking_safe(
  p_user_id UUID,
  p_hall_id UUID,
  p_full_name TEXT,
  p_email TEXT,
  p_event_name TEXT,
  p_event_type TEXT,
  p_attendee_count INTEGER,
  p_booking_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_contact_number TEXT,
  p_additional_requirements TEXT DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hall public.halls;
  v_conflict_count INTEGER;
  v_maint_count INTEGER;
  v_booking public.bookings;
BEGIN
  -- Serialize concurrent bookings for the same hall & date within this transaction
  PERFORM pg_advisory_xact_lock(hashtext(p_hall_id::TEXT || ':' || p_booking_date::TEXT));

  -- 1. Validate hall exists and is active
  SELECT * INTO v_hall FROM public.halls WHERE id = p_hall_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'HALL_UNAVAILABLE: Selected community hall is not available for booking.';
  END IF;

  -- 2. Validate date and time
  IF p_booking_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'PAST_DATE: Bookings cannot be made for past dates.';
  END IF;

  IF p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'INVALID_TIME: End time must be later than start time.';
  END IF;

  -- 3. Validate capacity
  IF p_attendee_count > v_hall.capacity THEN
    RAISE EXCEPTION 'CAPACITY_EXCEEDED: Attendee count (%) exceeds hall capacity (%).', p_attendee_count, v_hall.capacity;
  END IF;

  -- 4. Check active maintenance overlapping date
  SELECT COUNT(*) INTO v_maint_count
  FROM public.maintenance
  WHERE hall_id = p_hall_id
    AND status IN ('Scheduled', 'In Progress')
    AND p_booking_date BETWEEN start_date AND end_date;

  IF v_maint_count > 0 THEN
    RAISE EXCEPTION 'MAINTENANCE_BLOCK: This hall is scheduled for maintenance on %.', p_booking_date;
  END IF;

  -- 5. Check overlapping Pending or Approved bookings
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.bookings
  WHERE hall_id = p_hall_id
    AND booking_date = p_booking_date
    AND status IN ('Pending', 'Approved')
    AND p_start_time < end_time
    AND p_end_time > start_time;

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'TIME_CONFLICT: The selected time slot conflicts with an existing pending or approved booking.';
  END IF;

  -- 6. Insert booking safely
  INSERT INTO public.bookings (
    user_id, hall_id, full_name, email, event_name, event_type,
    attendee_count, booking_date, start_time, end_time,
    contact_number, additional_requirements, status
  ) VALUES (
    p_user_id, p_hall_id, p_full_name, p_email, p_event_name, p_event_type,
    p_attendee_count, p_booking_date, p_start_time, p_end_time,
    p_contact_number, COALESCE(p_additional_requirements, ''), 'Pending'
  )
  RETURNING * INTO v_booking;

  -- Notify admins
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT id,
         'New Booking Request',
         format('%s requested %s on %s (%s–%s).', p_full_name, v_hall.name, p_booking_date, p_start_time, p_end_time),
         'info'
  FROM public.profiles
  WHERE role = 'admin';

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_booking_safe(
  p_booking_id UUID,
  p_admin_id UUID,
  p_admin_notes TEXT DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
  v_hall public.halls;
  v_conflict_count INTEGER;
  v_maint_count INTEGER;
  v_admin_role TEXT;
BEGIN
  SELECT role INTO v_admin_role FROM public.profiles WHERE id = p_admin_id;
  IF v_admin_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'FORBIDDEN: Only administrators can approve booking requests.';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Booking request not found.';
  END IF;

  IF v_booking.status <> 'Pending' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Only pending bookings can be approved (current: %).', v_booking.status;
  END IF;

  -- Lock the hall+date pair for atomic conflict checking
  PERFORM pg_advisory_xact_lock(hashtext(v_booking.hall_id::TEXT || ':' || v_booking.booking_date::TEXT));

  SELECT * INTO v_hall FROM public.halls WHERE id = v_booking.hall_id;

  IF v_booking.booking_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'PAST_DATE: Cannot approve a booking in the past.';
  END IF;

  -- Check active maintenance
  SELECT COUNT(*) INTO v_maint_count
  FROM public.maintenance
  WHERE hall_id = v_booking.hall_id
    AND status IN ('Scheduled', 'In Progress')
    AND v_booking.booking_date BETWEEN start_date AND end_date;

  IF v_maint_count > 0 THEN
    RAISE EXCEPTION 'MAINTENANCE_BLOCK: Cannot approve because the hall has scheduled maintenance on %.', v_booking.booking_date;
  END IF;

  -- Check overlapping approved bookings
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.bookings
  WHERE hall_id = v_booking.hall_id
    AND booking_date = v_booking.booking_date
    AND status = 'Approved'
    AND id <> v_booking.id
    AND v_booking.start_time < end_time
    AND v_booking.end_time > start_time;

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'TIME_CONFLICT: Another booking is already approved for an overlapping time slot.';
  END IF;

  UPDATE public.bookings
  SET status = 'Approved',
      admin_notes = COALESCE(p_admin_notes, ''),
      reviewed_by = p_admin_id,
      reviewed_at = NOW()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    v_booking.user_id,
    'Booking Approved',
    format('Your booking "%s" at %s on %s has been approved.', v_booking.event_name, v_hall.name, v_booking.booking_date),
    'success'
  );

  RETURN v_booking;
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.halls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY "profiles_update_own_safe" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.current_user_role());

CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.current_user_role() = 'admin');

-- Halls
CREATE POLICY "halls_public_read_active" ON public.halls
  FOR SELECT USING (is_active = TRUE OR public.current_user_role() IN ('admin', 'maintenance'));

CREATE POLICY "halls_admin_manage" ON public.halls
  FOR ALL USING (public.current_user_role() = 'admin');

-- Bookings
CREATE POLICY "bookings_member_select_own" ON public.bookings
  FOR SELECT USING (user_id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY "bookings_member_insert_own" ON public.bookings
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'Pending');

CREATE POLICY "bookings_member_cancel_own" ON public.bookings
  FOR UPDATE USING (user_id = auth.uid() AND status IN ('Pending', 'Approved'))
  WITH CHECK (user_id = auth.uid() AND status = 'Cancelled');

CREATE POLICY "bookings_admin_all" ON public.bookings
  FOR ALL USING (public.current_user_role() = 'admin');

-- Maintenance
CREATE POLICY "maintenance_read_schedule" ON public.maintenance
  FOR SELECT USING (TRUE);

CREATE POLICY "maintenance_staff_update_assigned" ON public.maintenance
  FOR UPDATE USING (assigned_staff_id = auth.uid() AND public.current_user_role() = 'maintenance')
  WITH CHECK (assigned_staff_id = auth.uid());

CREATE POLICY "maintenance_admin_all" ON public.maintenance
  FOR ALL USING (public.current_user_role() = 'admin');

-- Notifications
CREATE POLICY "notifications_own_select" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notifications_admin_insert" ON public.notifications
  FOR INSERT WITH CHECK (public.current_user_role() = 'admin');

-- Settings
CREATE POLICY "settings_public_read" ON public.settings
  FOR SELECT USING (TRUE);

CREATE POLICY "settings_admin_update" ON public.settings
  FOR UPDATE USING (public.current_user_role() = 'admin');
