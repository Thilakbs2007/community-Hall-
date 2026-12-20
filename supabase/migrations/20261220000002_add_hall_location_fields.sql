-- ==============================================================================
-- CivicHall — Migration 002: Real-Time Geolocation & Google Maps Place Metadata
-- ==============================================================================

ALTER TABLE public.halls
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS google_place_id TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'google_maps', 'openstreetmap')),
  ADD COLUMN IF NOT EXISTS rating NUMERIC(2, 1),
  ADD COLUMN IF NOT EXISTS user_rating_count INTEGER,
  ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS website_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT DEFAULT '';

-- Ensure each imported external place can only exist once
CREATE UNIQUE INDEX IF NOT EXISTS idx_halls_google_place_id
  ON public.halls(google_place_id)
  WHERE google_place_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_halls_coords
  ON public.halls(latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
