import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseBrowserConfigured = Boolean(supabaseUrl && supabasePublishableKey);

/**
 * Browser-safe Supabase client (uses ONLY the public publishable/anon key).
 * Privileged operations and transactional RPCs run on the Express backend.
 */
export const supabase = isSupabaseBrowserConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!)
  : null;
