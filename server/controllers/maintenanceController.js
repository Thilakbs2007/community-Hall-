import { z } from 'zod';
import { db } from '../services/databaseService.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createMaintenanceSchema = z.object({
  hall_id: z.string().min(1, 'Please select a community hall.'),
  assigned_staff_id: z.string().nullable().optional(),
  title: z.string().trim().min(3, 'Maintenance title must be at least 3 characters.'),
  description: z.string().trim().max(1000).optional().default(''),
  start_date: z.string().regex(dateRegex, 'Start date must be YYYY-MM-DD.'),
  end_date: z.string().regex(dateRegex, 'End date must be YYYY-MM-DD.'),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
  status: z.enum(['Scheduled', 'In Progress', 'Completed', 'Cancelled']).optional().default('Scheduled'),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const updateMaintenanceSchema = createMaintenanceSchema.partial();

export async function listMaintenance(req, res) {
  const assignedOnly = req.query.assignedOnly === 'true';
  const records = await db.listMaintenance({
    user: req.user,
    assignedOnly,
    status: req.query.status,
    hallId: req.query.hallId,
  });
  res.json({ maintenance: records });
}

export async function getMaintenance(req, res) {
  const record = await db.getMaintenanceById(req.params.id);
  res.json({ maintenance: record });
}

export async function createMaintenance(req, res) {
  const record = await db.createMaintenance(req.body);
  res.status(201).json({ maintenance: record });
}

export async function updateMaintenance(req, res) {
  const record = await db.updateMaintenance(req.params.id, req.body, req.user);
  res.json({ maintenance: record });
}

export async function deleteMaintenance(req, res) {
  const result = await db.deleteMaintenance(req.params.id);
  res.json(result);
}
