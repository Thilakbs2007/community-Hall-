import { z } from 'zod';
import { env } from '../config/env.js';
import { db } from '../services/databaseService.js';
import { signDemoToken } from '../utils/crypto.js';

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  phone: z.string().trim().max(30).optional().default(''),
});

export async function getSystemStatus(_req, res) {
  const demoAccounts = env.mode === 'demo' ? await db.listDemoAccounts() : [];
  res.json({
    mode: env.mode,
    demoAccounts,
    timestamp: new Date().toISOString(),
  });
}

export async function register(req, res) {
  const result = await db.registerUser(req.body);
  const token =
    env.mode === 'supabase'
      ? result.token
      : signDemoToken({ sub: result.user.id, role: result.user.role, email: result.user.email });
  res.status(201).json({ user: result.user, token, mode: env.mode });
}

export async function login(req, res) {
  const result = await db.loginUser(req.body);
  const token =
    env.mode === 'supabase'
      ? result.token
      : signDemoToken({ sub: result.user.id, role: result.user.role, email: result.user.email });
  res.json({ user: result.user, token, mode: env.mode });
}

export async function logout(_req, res) {
  res.json({ success: true });
}

export async function me(req, res) {
  res.json({ user: req.user, mode: env.mode });
}

export async function updateProfile(req, res) {
  const updated = await db.updateProfile(req.user.id, req.body);
  res.json({ user: updated });
}
