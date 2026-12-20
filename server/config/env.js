import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const hasSupabaseBackend = Boolean(
  process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
);

const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || '';

export const env = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  googleMapsApiKey,
  placesProvider: googleMapsApiKey ? 'google_places' : 'openstreetmap',
  demoAuthSecret:
    process.env.DEMO_AUTH_SECRET?.trim() || 'civichall-academic-demo-secret-key-rotate-in-prod-2026',
  mode: hasSupabaseBackend ? 'supabase' : 'demo',
  demoStorePath:
    process.env.VERCEL === '1'
      ? path.join('/tmp', 'civichall-store.json')
      : path.join(ROOT_DIR, 'server', 'data', 'store.json'),
};
