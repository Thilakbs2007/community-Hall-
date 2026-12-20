import { AppError } from '../services/databaseService.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          issues[0]?.message || 'Invalid request payload.',
          issues
        )
      );
    }
    req.body = result.data;
    return next();
  };
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  const status = err?.status || 500;
  const code = err?.code || 'INTERNAL_ERROR';
  const message = err?.message || 'An unexpected server error occurred.';
  if (status >= 500) {
    console.error(`[API Error ${status}]`, err);
  }
  res.status(status).json({
    error: {
      code,
      message,
      ...(err?.details ? { details: err.details } : {}),
    },
  });
}
