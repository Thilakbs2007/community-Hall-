-- ==============================================================================
-- CivicHall — Community Hall Booking & Management System
-- Seed Script (supabase/seed.sql)
--
-- IMPORTANT SECURITY NOTE:
-- Create the Auth users first in Supabase Dashboard -> Authentication -> Users
-- (or via Admin API), then replace the UUID placeholders below with their IDs:
--   admin@civichall.local       -> role: 'admin'
--   maya.patel@civichall.local  -> role: 'member'
--   liam.chen@civichall.local   -> role: 'member'
--   carlos.reyes@civichall.local -> role: 'maintenance'
--   priya.nair@civichall.local  -> role: 'maintenance'
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. COMMUNITY HALLS (6 Realistic Sample Venues)
-- ------------------------------------------------------------------------------
INSERT INTO public.halls (id, name, description, location, capacity, image_url, facilities, hourly_price, is_active, is_sample)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Grand Heritage Hall',
    'Our flagship auditorium featuring warm hardwood flooring, elevated stage lighting, acoustic paneling, and ample seating for civic assemblies, cultural performances, graduations, and keynote gatherings.',
    'Civic Center Wing A, Ground Floor',
    350,
    '/images/grand-heritage-hall.jpg',
    ARRAY['Main Stage', 'PA & Wireless Mics', '4K Projector', 'Central AC', 'Wheelchair Access', 'Green Room', 'High-Speed Wi-Fi', 'Parking (80 cars)'],
    120.00,
    TRUE,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Maple Garden Pavilion',
    'Sunlit glass-enclosed pavilion surrounded by landscaped lawns and mature maple trees. Ideal for community receptions, milestone celebrations, networking brunches, and spring exhibitions.',
    'East Park Lawn, Pavilion Drive',
    180,
    '/images/maple-garden-pavilion.jpg',
    ARRAY['Outdoor Terrace', 'Banquet Tables', 'Catering Prep Kitchen', 'Ambient Lighting', 'High-Speed Wi-Fi', 'Wheelchair Access', 'Restrooms'],
    95.00,
    TRUE,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Oakwood Seminar Room',
    'Acoustically treated tiered lecture and conference room tailored for academic workshops, resident association meetings, training bootcamps, and hybrid video conferences.',
    'Civic Center Wing B, Level 2',
    90,
    '/images/oakwood-seminar-room.jpg',
    ARRAY['Dual Projectors', 'Video Conferencing', 'Podium & Mic', 'Whiteboard Wall', 'Central AC', 'High-Speed Wi-Fi', 'Power Outlets'],
    55.00,
    TRUE,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Civic Multipurpose Arena',
    'Expansive indoor hall with polished maple sports flooring, natural skylights, and retractable bleachers suited for community sports tournaments, science fairs, expos, and town halls.',
    'North Recreation Complex',
    500,
    '/images/civic-multipurpose-arena.jpg',
    ARRAY['Retractable Bleachers', 'Scoreboard Display', 'Locker Rooms', 'First Aid Station', 'PA System', 'High-Ceiling Ventilation', 'Parking (150 cars)'],
    150.00,
    TRUE,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Lakeside Banquet Hall',
    'Refined waterfront venue with floor-to-ceiling windows overlooking Mirror Lake, warm pendant chandeliers, and full catering staging for formal dinners and charity galas.',
    'West Waterfront Promenade',
    220,
    '/images/lakeside-banquet-hall.jpg',
    ARRAY['Lakefront View', 'Commercial Kitchen', 'Dance Floor', 'Sound System', 'Central AC', 'Bridal/VIP Suite', 'Valet Drop-off'],
    135.00,
    TRUE,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Cedar Arts Studio',
    'Bright north-lit creative workspace equipped with modular craft tables, gallery hanging rails, sink stations, and flexible lighting for workshops, painting classes, and exhibits.',
    'Arts Quarter Annex, Level 1',
    55,
    '/images/cedar-arts-studio.jpg',
    ARRAY['Natural Skylights', 'Utility Sinks', 'Gallery Rails', 'Modular Tables', 'Track Lighting', 'High-Speed Wi-Fi', 'Storage Lockers'],
    45.00,
    TRUE,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. SAMPLE BOOKINGS & MAINTENANCE (Run after auth users & profiles exist)
-- ------------------------------------------------------------------------------
-- Example SQL to elevate roles after creating Supabase Auth accounts:
-- UPDATE public.profiles SET role = 'admin', is_sample = TRUE WHERE email = 'admin@civichall.local';
-- UPDATE public.profiles SET role = 'maintenance', is_sample = TRUE WHERE email IN ('carlos.reyes@civichall.local', 'priya.nair@civichall.local');
-- UPDATE public.profiles SET role = 'member', is_sample = TRUE WHERE email IN ('maya.patel@civichall.local', 'liam.chen@civichall.local');

DO $$
DECLARE
  v_admin UUID;
  v_member1 UUID;
  v_member2 UUID;
  v_staff1 UUID;
  v_staff2 UUID;
BEGIN
  SELECT id INTO v_admin FROM public.profiles WHERE role = 'admin' LIMIT 1;
  SELECT id INTO v_member1 FROM public.profiles WHERE email = 'maya.patel@civichall.local' LIMIT 1;
  SELECT id INTO v_member2 FROM public.profiles WHERE email = 'liam.chen@civichall.local' LIMIT 1;
  SELECT id INTO v_staff1 FROM public.profiles WHERE email = 'carlos.reyes@civichall.local' LIMIT 1;
  SELECT id INTO v_staff2 FROM public.profiles WHERE email = 'priya.nair@civichall.local' LIMIT 1;

  IF v_member1 IS NULL OR v_admin IS NULL THEN
    RAISE NOTICE 'Skipping sample bookings/maintenance until demo Auth profiles are created.';
    RETURN;
  END IF;

  v_member2 := COALESCE(v_member2, v_member1);

  -- 10+ Sample Bookings across relative dates so calendar always looks active
  INSERT INTO public.bookings (
    user_id, hall_id, full_name, email, event_name, event_type, attendee_count,
    booking_date, start_time, end_time, contact_number, additional_requirements,
    status, reviewed_by, reviewed_at, is_sample
  ) VALUES
    (v_member1, '11111111-1111-4111-8111-111111111101', 'Maya Patel', 'maya.patel@civichall.local', 'Annual Civic Science Symposium', 'Conference', 240, CURRENT_DATE + 3, '09:00', '13:00', '+1 (555) 310-4412', 'Podium, 2 wireless mics, projector HDMI adapter', 'Approved', v_admin, NOW() - INTERVAL '2 days', TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111102', 'Liam Chen', 'liam.chen@civichall.local', 'Greenway Volunteers Appreciation Brunch', 'Community Gathering', 110, CURRENT_DATE + 4, '10:30', '14:00', '+1 (555) 488-2091', 'Round table layout for 12 tables, access to prep kitchen', 'Approved', v_admin, NOW() - INTERVAL '3 days', TRUE),
    (v_member1, '11111111-1111-4111-8111-111111111103', 'Maya Patel', 'maya.patel@civichall.local', 'Neighborhood Coding Workshop', 'Workshop', 60, CURRENT_DATE + 5, '14:00', '17:30', '+1 (555) 310-4412', 'High-speed Wi-Fi access and extension strips', 'Pending', NULL, NULL, TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111105', 'Liam Chen', 'liam.chen@civichall.local', 'Charity Winter Gala Dinner', 'Banquet', 190, CURRENT_DATE + 8, '18:00', '22:00', '+1 (555) 488-2091', 'Stage lighting warm tone, catering drop-off at 16:30', 'Pending', NULL, NULL, TRUE),
    (v_member1, '11111111-1111-4111-8111-111111111104', 'Maya Patel', 'maya.patel@civichall.local', 'Inter-School Badminton Open', 'Sports & Recreation', 320, CURRENT_DATE + 10, '08:00', '16:00', '+1 (555) 310-4412', 'Bleachers extended, scoreboard calibrated', 'Approved', v_admin, NOW() - INTERVAL '1 day', TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111106', 'Liam Chen', 'liam.chen@civichall.local', 'Watercolor Weekend Collective', 'Arts & Culture', 35, CURRENT_DATE + 12, '11:00', '15:00', '+1 (555) 488-2091', 'Water access and easels along north wall', 'Approved', v_admin, NOW() - INTERVAL '4 days', TRUE),
    (v_member1, '11111111-1111-4111-8111-111111111101', 'Maya Patel', 'maya.patel@civichall.local', 'Town Hall Budget Forum', 'Meeting', 280, CURRENT_DATE + 15, '17:00', '20:00', '+1 (555) 310-4412', 'Microphone stands in aisles for public Q&A', 'Pending', NULL, NULL, TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111103', 'Liam Chen', 'liam.chen@civichall.local', 'First Aid Certification Drive', 'Workshop', 45, CURRENT_DATE + 18, '09:00', '13:00', '+1 (555) 488-2091', 'Open front floor space for CPR mats', 'Rejected', v_admin, NOW() - INTERVAL '2 days', TRUE),
    (v_member1, '11111111-1111-4111-8111-111111111102', 'Maya Patel', 'maya.patel@civichall.local', 'Senior Citizens Tea Social', 'Community Gathering', 75, CURRENT_DATE - 5, '15:00', '17:30', '+1 (555) 310-4412', 'Gentle ramp setup, wheelchair seating clearance', 'Completed', v_admin, NOW() - INTERVAL '10 days', TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111105', 'Liam Chen', 'liam.chen@civichall.local', 'Rotary Club Annual Awards', 'Banquet', 165, CURRENT_DATE - 14, '18:30', '21:30', '+1 (555) 488-2091', 'Audio mixer hookup for live quartet', 'Completed', v_admin, NOW() - INTERVAL '20 days', TRUE),
    (v_member1, '11111111-1111-4111-8111-111111111104', 'Maya Patel', 'maya.patel@civichall.local', 'District Robotics Showcase', 'Exhibition', 410, CURRENT_DATE - 25, '09:00', '16:30', '+1 (555) 310-4412', '12 power drops across main floor', 'Completed', v_admin, NOW() - INTERVAL '32 days', TRUE),
    (v_member2, '11111111-1111-4111-8111-111111111106', 'Liam Chen', 'liam.chen@civichall.local', 'Pottery Glazing Drop-in', 'Arts & Culture', 28, CURRENT_DATE - 3, '13:00', '16:00', '+1 (555) 488-2091', 'Rescheduled due to instructor conflict', 'Cancelled', NULL, NULL, TRUE);

  -- 4 Sample Maintenance Records
  INSERT INTO public.maintenance (
    hall_id, assigned_staff_id, title, description, start_date, end_date, priority, status, notes, is_sample
  ) VALUES
    ('11111111-1111-4111-8111-111111111101', v_staff1, 'Stage Lighting Rig & Dimmer Inspection', 'Quarterly safety check of overhead stage trusses, LED fixtures, and wireless DMX dimmer packs.', CURRENT_DATE + 6, CURRENT_DATE + 7, 'High', 'Scheduled', 'Bring scissor lift clearance checklist and spare DMX cables.', TRUE),
    ('11111111-1111-4111-8111-111111111104', v_staff2, 'HVAC Air Filter Replacement & Calibration', 'Replace MERV-13 rooftop filters and verify airflow sensors across main arena vents.', CURRENT_DATE, CURRENT_DATE + 1, 'Medium', 'In Progress', 'East air handler completed; west unit scheduled tomorrow morning.', TRUE),
    ('11111111-1111-4111-8111-111111111102', v_staff1, 'Glass Façade Seal & Terrace Pressure Wash', 'Inspect perimeter weather sealing and deep-clean exterior stone patio before spring bookings.', CURRENT_DATE + 13, CURRENT_DATE + 14, 'Low', 'Scheduled', 'Weather forecast clear. Coordinate gate unlock at 07:00.', TRUE),
    ('11111111-1111-4111-8111-111111111105', v_staff2, 'Chandelier Cleaning & Electrical Load Test', 'Full polish of main banquet chandeliers and load testing of kitchen circuit breakers.', CURRENT_DATE - 8, CURRENT_DATE - 7, 'Medium', 'Completed', 'All fixtures cleaned; circuit breakers passed thermal inspection.', TRUE);
END $$;
