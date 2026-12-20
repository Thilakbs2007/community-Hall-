# CivicHall — Community Hall Booking & Management System

A full-stack, responsive web application for discovering community halls, checking real-time availability, submitting booking requests, managing administrative approvals, scheduling maintenance, and analyzing hall utilization.

Built as a complete undergraduate engineering project using **React, Vite, TypeScript, Tailwind CSS, FullCalendar, Recharts, React Hook Form + Zod, Node.js, Express.js, and Supabase PostgreSQL**.

---

## Features Overview

### Three Role-Based Portals
- **Community Member**: Register/login, browse and search halls by name/location/capacity, view hall photos & facilities, check availability on a FullCalendar schedule, submit booking requests with live conflict detection, track status (`Pending`, `Approved`, `Rejected`, `Cancelled`, `Completed`), cancel eligible reservations, update profile.
- **Administrator**: Full KPI overview & live Recharts analytics (monthly bookings, status distribution, hall utilization, maintenance stats), add/edit/delete community halls, review pending booking requests with transactional approval/rejection, search/filter/export all booking history to CSV, manage master calendar, schedule maintenance and assign staff, manage user roles, configure organization settings.
- **Maintenance Staff**: View assigned maintenance tasks, inspect hall details & maintenance schedule calendar, update task status (`Scheduled`, `In Progress`, `Completed`, `Cancelled`), add maintenance notes, and mark work completed.

### Booking Conflict & Maintenance Protection
- Prevents double bookings across overlapping time ranges on both **backend and PostgreSQL database**.
- Checks pending requests against both **pending and approved** bookings.
- Automatically blocks bookings during **Scheduled** or **In Progress** maintenance windows.
- Rejects past dates, invalid time ranges (`end_time <= start_time`), and capacity overflows.
- Uses **PostgreSQL `pg_advisory_xact_lock`** + `btree_gist` exclusion constraint inside transactional RPCs (`create_booking_safe`, `approve_booking_safe`) in Supabase mode, and serialized async mutex transactions in Demo Mode.

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Immediately in Persistent Demo Mode (No Setup Needed)
If `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are left blank, the Express API runs in **clearly labelled Demo Mode** backed by a persistent JSON database (`server/data/store.json`) seeded with:
- **6 Community Halls** (with architectural photos in `public/images/`)
- **14 Sample Bookings** across past & upcoming dates and all statuses
- **4 Maintenance Records** (`Scheduled`, `In Progress`, `Completed`)
- **5 Sample Accounts** (1 Admin, 2 Members, 2 Maintenance Staff)

```bash
npm run dev
```
- Frontend (Vite): http://localhost:5173
- Backend API (Express): http://localhost:3001/api

#### Demo Mode Accounts (also clickable on the Login page)
| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@civichall.local` | `Admin@123` |
| Community Member | `maya.patel@civichall.local` | `Member@123` |
| Community Member | `liam.chen@civichall.local` | `Member@123` |
| Maintenance Staff | `carlos.reyes@civichall.local` | `Staff@123` |
| Maintenance Staff | `priya.nair@civichall.local` | `Staff@123` |

> **Note:** Sample records are flagged with `is_sample: true` and displayed with a subtle **Sample** badge throughout the UI to distinguish them from user-created records.

---

## Connecting Real Supabase PostgreSQL

1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run `supabase/migrations/20261220000001_initial_schema.sql`.
   - Creates tables: `profiles`, `halls`, `bookings`, `maintenance`, `notifications`, `settings`.
   - Creates indexes, constraints, `no_overlapping_approved_bookings` exclusion constraint, `handle_new_user()` trigger, Row Level Security (RLS) policies, and transactional RPCs (`create_booking_safe`, `approve_booking_safe`).
3. Create demonstration Auth users in **Authentication → Users** (using strong passwords of your choice):
   - `admin@civichall.local`
   - `maya.patel@civichall.local`
   - `liam.chen@civichall.local`
   - `carlos.reyes@civichall.local`
   - `priya.nair@civichall.local`
4. Elevate roles in SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin', is_sample = TRUE WHERE email = 'admin@civichall.local';
   UPDATE public.profiles SET role = 'maintenance', is_sample = TRUE WHERE email IN ('carlos.reyes@civichall.local', 'priya.nair@civichall.local');
   UPDATE public.profiles SET role = 'member', is_sample = TRUE WHERE email IN ('maya.patel@civichall.local', 'liam.chen@civichall.local');
   ```
5. Run `supabase/seed.sql` in SQL Editor to populate the 6 halls, sample bookings, and maintenance records.
6. Copy `.env.example` to `.env` and fill in your credentials:
   ```env
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # SERVER ONLY!
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
7. Restart the server (`npm run dev`). The API automatically detects Supabase mode and enforces all RLS policies and PostgreSQL transactional RPCs. **The service-role key is never exposed to frontend code.**

---

## Project Structure

```text
├── public/images/                # Community hall architectural photos
├── server/
│   ├── config/env.js             # Environment loader & mode detection
│   ├── controllers/              # Route handlers & Zod schemas
│   ├── data/seedData.js          # Persistent Demo Mode initial seed
│   ├── middleware/               # Auth JWT/RBAC & validation error handling
│   ├── routes/api.js             # Express REST API router
│   ├── services/
│   │   ├── bookingLogic.js       # Overlap & maintenance date checks
│   │   └── databaseService.js    # Unified Supabase + Demo JSON layer
│   ├── tests/runTests.js         # Automated API integration test suite
│   ├── utils/crypto.js           # Node scrypt hashing & HMAC session tokens
│   └── index.js                  # Express entrypoint & static dist serving
├── src/
│   ├── components/               # Reusable UI, HallCard, CalendarView, ProtectedRoute
│   ├── contexts/                 # AuthContext & ToastContext
│   ├── layouts/                  # PublicLayout & DashboardLayout (responsive sidebar)
│   ├── lib/utils.ts              # Formatting, CSV export, class helpers
│   ├── pages/
│   │   ├── public/               # Home, BrowseHalls, HallDetails, Login, Register, About
│   │   ├── member/               # Overview, Calendar, NewBooking, MyBookings, Details, Profile
│   │   ├── admin/                # Overview, Halls, Requests, AllBookings, Calendar, Maintenance, Users, Reports, Settings
│   │   └── maintenance/          # Overview, AssignedTasks, Schedule, TaskDetails
│   ├── services/api.ts           # Typed REST API client
│   └── types/index.ts            # Shared TypeScript interfaces
└── supabase/
    ├── migrations/20261220000001_initial_schema.sql
    └── seed.sql
```

---

## REST API Documentation

All endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/status` | Public | Server backend mode (`supabase` or `demo`) |
| `POST` | `/auth/register` | Public | Register a new Community Member account |
| `POST` | `/auth/login` | Public | Authenticate and receive bearer token |
| `GET` | `/auth/me` | Auth | Current authenticated user profile |
| `PATCH` | `/auth/profile` | Auth | Update full name and contact phone |
| `GET` | `/halls` | Public | List halls (`search`, `minCapacity` filters) |
| `GET` | `/halls/:id` | Public | Hall details + upcoming reserved slots & maintenance |
| `POST` / `PUT` / `DELETE` | `/halls` / `/halls/:id` | Admin | Create, update, or delete community halls |
| `POST` | `/bookings/check-availability` | Public | Live conflict, capacity & maintenance check |
| `GET` | `/bookings` | Auth | Member sees own; Admin sees all with filters |
| `GET` | `/bookings/:id` | Owner / Admin | Single booking details |
| `POST` | `/bookings` | Member / Admin | Create booking safely (`Pending`) |
| `POST` | `/bookings/:id/approve` | Admin | Transactional approval with conflict check |
| `POST` | `/bookings/:id/reject` | Admin | Reject pending request with optional notes |
| `POST` | `/bookings/:id/cancel` | Owner / Admin | Cancel eligible future booking |
| `POST` | `/bookings/:id/complete` | Admin | Mark approved booking as completed |
| `GET` | `/maintenance` | Public | List maintenance schedule (`assignedOnly=true` for staff) |
| `POST` / `DELETE` | `/maintenance` / `/:id` | Admin | Schedule or delete maintenance window |
| `PUT` | `/maintenance/:id` | Admin / Assigned Staff | Update status & work notes |
| `GET` | `/calendar/events` | Public (privacy-aware) | FullCalendar feed merging bookings + maintenance |
| `GET` | `/users`, `/users/staff` | Admin | List accounts or maintenance staff |
| `PATCH` | `/users/:id/role` | Admin | Change user role |
| `DELETE` | `/users/:id` | Admin | Delete user account |
| `GET` | `/analytics/admin` | Admin | Live KPIs, monthly stats, utilization, maintenance metrics |
| `GET` | `/analytics/member` | Member / Admin | Live member summary stats |
| `GET` | `/analytics/maintenance` | Staff / Admin | Live maintenance task stats |
| `GET` / `PATCH` | `/notifications` | Auth | List & mark notifications read |
| `GET` / `PUT` | `/settings` | Public / Admin | Organization & booking rule configuration |

---

## Real-Time Nearby Halls & Google Maps Integration

CivicHall includes a live **Nearby Halls** explorer (`/nearby`, `/member/nearby`, `/admin/nearby`) powered by:
- **Interactive Leaflet map** with GPS **"Use My Location"**, city/landmark geocoding, radius filter (2–30 km), and venue category filters.
- **Google Maps Places API (New)** proxy on the backend (when `GOOGLE_MAPS_API_KEY` is set in `.env`) — extracts real-time hall names, addresses, GPS coordinates, ratings, review counts, phone numbers, websites, opening hours, and photos without exposing the API key to the browser.
- **Free OpenStreetMap Live Fallback** (Overpass API + Nominatim) when `GOOGLE_MAPS_API_KEY` is left blank — works out of the box with zero API keys to discover real community halls, town halls, banquet halls, and auditoriums near any location.
- **Admin One-Click Import**: Administrators can import discovered halls directly into the `halls` database table (deduplicated by `google_place_id`) so members can immediately check availability and book them.

### Enabling Google Maps Places API (New)
1. Open [Google Cloud Console](https://console.cloud.google.com/) and select/create a project.
2. Enable **Places API (New)** and **Geocoding API**.
3. Create an API key (restrict it to your server IP / APIs above).
4. Add it to `.env`:
   ```env
   GOOGLE_MAPS_API_KEY=your-google-maps-api-key
   ```
5. Run `supabase/migrations/20261220000002_add_hall_location_fields.sql` in Supabase SQL Editor (if using Supabase mode) and restart the server.

---

## Automated Testing

Run the end-to-end API integration test suite (covering registration, login, RBAC, hall creation, past-date rejection, overlap prevention, transactional approval, maintenance blocking, staff completion, rejection, and live analytics):

```bash
npm run test:api
```
*(Ensure the API server is running on port 3001 first via `npm run dev:api` or `npm start`.)*

---

## Production Build & Cloud Deployment

1. **Build the frontend:**
   ```bash
   npm run build
   ```
   Outputs optimized static assets to `dist/`.
2. **Single-Service Deployment (Render / Railway / Fly.io):**
   - Set environment variables: `NODE_ENV=production`, `PORT`, `CLIENT_ORIGIN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DEMO_AUTH_SECRET` (if demo).
   - Build command: `npm install && npm run build`
   - Start command: `npm start` (Express serves both `/api/*` and the built React SPA from `dist/`).
3. **Split Deployment (Vercel Frontend + Render/Railway Backend):**
   - Deploy `server/` with `npm start` and set `CLIENT_ORIGIN` to your Vercel domain.
   - Deploy frontend on Vercel with `VITE_API_BASE_URL=https://your-api.example.com/api`.
