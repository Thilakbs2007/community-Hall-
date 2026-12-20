/**
 * End-to-end API integration test covering all key CivicHall workflows.
 * Run against a running local API server: `npm run test:api`
 */
const BASE = process.env.API_URL || 'http://localhost:3001/api';

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function req(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function futureDate(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function run() {
  console.log('Running CivicHall API verification suite...\n');

  // 1. System status & public halls
  const statusRes = await req('/status');
  assert(statusRes.status === 200, 'GET /status should return 200');
  const hallsRes = await req('/halls');
  assert(hallsRes.status === 200 && hallsRes.data.halls.length >= 5, 'Should return at least 5 seeded halls');
  console.log(`✓ 1. Status (${statusRes.data.mode}) & ${hallsRes.data.halls.length} public halls verified`);

  // 2. User registration & login
  const testEmail = `verify.${Date.now()}@example.com`;
  const regRes = await req('/auth/register', {
    method: 'POST',
    body: { full_name: 'Test Member', email: testEmail, phone: '+1 555 000 1111', password: 'Password123!' },
  });
  assert(regRes.status === 201 && regRes.data.user.role === 'member', 'Registration should create a member');
  const memberToken = regRes.data.token;
  console.log('✓ 2. Member registration & JWT session verified');

  // 3. Admin login
  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'admin@civichall.local', password: 'Admin@123' },
  });
  assert(adminLogin.status === 200 && adminLogin.data.user.role === 'admin', 'Admin login failed');
  const adminToken = adminLogin.data.token;
  console.log('✓ 3. Administrator login verified');

  // 4. Role-based access restriction (member cannot create hall or approve)
  const deniedHall = await req('/halls', {
    method: 'POST',
    token: memberToken,
    body: { name: 'Unauthorized Hall', description: 'Should be blocked by RBAC.', location: 'Nowhere', capacity: 50 },
  });
  assert(deniedHall.status === 403, 'Member must receive 403 creating a hall');
  console.log('✓ 4. Role-based access restriction (RBAC) verified');

  // 5. Admin creates new hall
  const newHallName = `Test Civic Room ${Date.now()}`;
  const createHall = await req('/halls', {
    method: 'POST',
    token: adminToken,
    body: {
      name: newHallName,
      description: 'Automated test community space with AV equipment.',
      location: 'Test Wing, Floor 1',
      capacity: 100,
      facilities: ['Wi-Fi', 'Projector'],
      hourly_price: 60,
      is_active: true,
    },
  });
  assert(createHall.status === 201, 'Admin hall creation failed');
  const hallId = createHall.data.hall.id;
  console.log('✓ 5. Admin hall creation verified');

  // 6. Past date booking rejected
  const pastBooking = await req('/bookings', {
    method: 'POST',
    token: memberToken,
    body: {
      hall_id: hallId,
      full_name: 'Test Member',
      contact_number: '+1 555 000 1111',
      email: testEmail,
      event_name: 'Past Event Test',
      event_type: 'Meeting',
      attendee_count: 20,
      booking_date: '2020-01-10',
      start_time: '10:00',
      end_time: '12:00',
    },
  });
  assert(pastBooking.status === 400 && pastBooking.data.error.code === 'PAST_DATE', 'Past bookings must be rejected');
  console.log('✓ 6. Past-date validation verified');

  // 7. Create valid booking & test overlapping prevention
  const targetDate = futureDate(35);
  const b1 = await req('/bookings', {
    method: 'POST',
    token: memberToken,
    body: {
      hall_id: hallId,
      full_name: 'Test Member',
      contact_number: '+1 555 000 1111',
      email: testEmail,
      event_name: 'Civic Planning Meet',
      event_type: 'Meeting',
      attendee_count: 50,
      booking_date: targetDate,
      start_time: '10:00',
      end_time: '12:00',
    },
  });
  assert(b1.status === 201 && b1.data.booking.status === 'Pending', 'Booking creation should succeed as Pending');

  const overlap = await req('/bookings', {
    method: 'POST',
    token: memberToken,
    body: {
      hall_id: hallId,
      full_name: 'Test Member',
      contact_number: '+1 555 000 1111',
      email: testEmail,
      event_name: 'Overlapping Meet',
      event_type: 'Meeting',
      attendee_count: 30,
      booking_date: targetDate,
      start_time: '11:00',
      end_time: '13:00',
    },
  });
  assert(overlap.status === 409 && overlap.data.error.code === 'TIME_CONFLICT', 'Overlapping booking must return 409');
  console.log('✓ 7. Booking creation & overlapping conflict prevention verified');

  // 8. Admin approves booking
  const approve = await req(`/bookings/${b1.data.booking.id}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { admin_notes: 'Approved in automated verification.' },
  });
  assert(approve.status === 200 && approve.data.booking.status === 'Approved', 'Admin approval failed');
  console.log('✓ 8. Transactional booking approval verified');

  // 9. Maintenance blocks new bookings & staff can update assigned task
  const maintDate = futureDate(45);
  const staffLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'carlos.reyes@civichall.local', password: 'Staff@123' },
  });
  assert(staffLogin.status === 200, 'Staff login failed');

  const mCreate = await req('/maintenance', {
    method: 'POST',
    token: adminToken,
    body: {
      hall_id: hallId,
      assigned_staff_id: staffLogin.data.user.id,
      title: 'Test Electrical Check',
      description: 'Verify breaker box load.',
      start_date: maintDate,
      end_date: maintDate,
      priority: 'High',
    },
  });
  assert(mCreate.status === 201, 'Maintenance creation failed');

  const blocked = await req('/bookings', {
    method: 'POST',
    token: memberToken,
    body: {
      hall_id: hallId,
      full_name: 'Test Member',
      contact_number: '+1 555 000 1111',
      email: testEmail,
      event_name: 'Blocked By Maintenance',
      event_type: 'Workshop',
      attendee_count: 25,
      booking_date: maintDate,
      start_time: '09:00',
      end_time: '11:00',
    },
  });
  assert(blocked.status === 409 && blocked.data.error.code === 'MAINTENANCE_BLOCK', 'Maintenance must block booking');

  const mUpdate = await req(`/maintenance/${mCreate.data.maintenance.id}`, {
    method: 'PUT',
    token: staffLogin.data.token,
    body: { status: 'Completed', notes: 'All circuits verified safe.' },
  });
  assert(mUpdate.status === 200 && mUpdate.data.maintenance.status === 'Completed', 'Staff status update failed');
  console.log('✓ 9. Maintenance scheduling, blocking & staff completion verified');

  // 10. Reject workflow + Analytics check
  const rejectDate = futureDate(50);
  const b2 = await req('/bookings', {
    method: 'POST',
    token: memberToken,
    body: {
      hall_id: hallId,
      full_name: 'Test Member',
      contact_number: '+1 555 000 1111',
      email: testEmail,
      event_name: 'Reject Flow Test',
      event_type: 'Meeting',
      attendee_count: 20,
      booking_date: rejectDate,
      start_time: '14:00',
      end_time: '16:00',
    },
  });
  const rej = await req(`/bookings/${b2.data.booking.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { admin_notes: 'Schedule conflict.' },
  });
  assert(rej.status === 200 && rej.data.booking.status === 'Rejected', 'Rejection failed');

  const analytics = await req('/analytics/admin', { token: adminToken });
  assert(analytics.status === 200 && analytics.data.summary.totalHalls >= 6, 'Admin analytics failed');
  console.log('✓ 10. Rejection workflow & live analytics verified');

  // Cleanup test records so demo workspace stays spotless
  await req(`/bookings/${b1.data.booking.id}/cancel`, { method: 'POST', token: adminToken });
  await req(`/maintenance/${mCreate.data.maintenance.id}`, { method: 'DELETE', token: adminToken });
  await req(`/halls/${hallId}`, { method: 'DELETE', token: adminToken });
  await req(`/users/${regRes.data.user.id}`, { method: 'DELETE', token: adminToken });
  console.log('\n✅ ALL 10 API WORKFLOW ASSERTIONS PASSED & CLEANED UP!\n');
}

run().catch((err) => {
  console.error('\n❌ TEST FAILED:', err.message);
  process.exit(1);
});
