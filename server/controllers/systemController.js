import { z } from 'zod';
import { db } from '../services/databaseService.js';

export const updateRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'maintenance']),
});

export const updateSettingsSchema = z.object({
  organization_name: z.string().trim().min(2),
  contact_email: z.string().trim().email(),
  contact_phone: z.string().trim().min(5),
  opening_time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  closing_time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  max_advance_days: z.coerce.number().int().min(7).max(730),
  cancellation_notice_hours: z.coerce.number().int().min(0).max(168),
  require_admin_approval: z.boolean(),
});

export async function listUsers(req, res) {
  const users = await db.listUsers({ role: req.query.role });
  res.json({ users });
}

export async function listMaintenanceStaff(_req, res) {
  const staff = await db.listUsers({ role: 'maintenance' });
  res.json({ staff });
}

export async function updateUserRole(req, res) {
  const user = await db.updateUserRole(req.params.id, req.body.role, req.user.id);
  res.json({ user });
}

export async function deleteUser(req, res) {
  const result = await db.deleteUser(req.params.id, req.user.id);
  res.json(result);
}

export async function getCalendarEvents(req, res) {
  const events = await db.getCalendarEvents({ hallId: req.query.hallId, user: req.user });
  res.json({ events });
}

export async function getAdminAnalytics(_req, res) {
  const analytics = await db.getAdminAnalytics();
  res.json(analytics);
}

export async function getMemberAnalytics(req, res) {
  const analytics = await db.getMemberAnalytics(req.user);
  res.json(analytics);
}

export async function getMaintenanceAnalytics(req, res) {
  const analytics = await db.getMaintenanceAnalytics(req.user);
  res.json(analytics);
}

export async function listNotifications(req, res) {
  const notifications = await db.listNotifications(req.user.id);
  res.json({ notifications });
}

export async function markNotificationRead(req, res) {
  const notification = await db.markNotificationRead(req.params.id, req.user.id);
  res.json({ notification });
}

export async function markAllNotificationsRead(req, res) {
  const result = await db.markAllNotificationsRead(req.user.id);
  res.json(result);
}

export async function getSettings(_req, res) {
  const settings = await db.getSettings();
  res.json({ settings });
}

export async function updateSettings(req, res) {
  const settings = await db.updateSettings(req.body);
  res.json({ settings });
}
