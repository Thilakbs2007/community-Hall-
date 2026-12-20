import { env } from '../config/env.js';
import { verifyDemoToken } from '../utils/crypto.js';
import { db, AppError } from '../services/databaseService.js';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    if (env.mode === 'supabase') {
      const { data, error } = await db.supabase.auth.getUser(token);
      if (error || !data?.user) {
        req.user = null;
        return next();
      }
      req.user = await db.findProfileById(data.user.id);
      return next();
    }

    const decoded = verifyDemoToken(token);
    if (!decoded?.sub) {
      req.user = null;
      return next();
    }
    req.user = await db.findProfileById(decoded.sub);
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

export async function requireAuth(req, res, next) {
  await optionalAuth(req, res, (err) => {
    if (err) return next(err);
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required. Please log in.'));
    }
    return next();
  });
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
    }
    return next();
  };
}
