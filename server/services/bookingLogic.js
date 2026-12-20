/**
 * Shared domain validation and conflict-checking logic used across booking,
 * approval, availability, and maintenance workflows.
 */

export function normalizeTime(t) {
  if (!t) return '';
  return String(t).slice(0, 5);
}

export function timeToMinutes(t) {
  const [h, m] = normalizeTime(t).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function timesOverlap(startA, endA, startB, endB) {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && a2 > b1;
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateInRange(targetDate, startDate, endDate) {
  return targetDate >= startDate && targetDate <= endDate;
}

export function dateRangesOverlap(startA, endA, startB, endB) {
  return startA <= endB && endA >= startB;
}

export function isPastDate(dateStr) {
  return dateStr < todayIsoDate();
}

export function isPastDateTime(dateStr, startTime) {
  const today = todayIsoDate();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return timeToMinutes(startTime) <= nowMinutes;
}

export function findActiveMaintenanceForDate(maintenanceList, hallId, dateStr) {
  return maintenanceList.filter(
    (m) =>
      m.hall_id === hallId &&
      ['Scheduled', 'In Progress'].includes(m.status) &&
      dateInRange(dateStr, m.start_date, m.end_date)
  );
}

export function findConflictingBookings(bookings, hallId, dateStr, startTime, endTime, statuses, excludeId = null) {
  return bookings.filter(
    (b) =>
      b.hall_id === hallId &&
      b.booking_date === dateStr &&
      statuses.includes(b.status) &&
      (excludeId ? b.id !== excludeId : true) &&
      timesOverlap(startTime, endTime, b.start_time, b.end_time)
  );
}

export function sanitizeProfile(profile) {
  if (!profile) return null;
  const { password_hash, ...safe } = profile;
  return safe;
}
