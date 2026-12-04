import { env } from '../config/env.js';

/**
 * Handles unmatched API routes with a standardized 404 JSON payload.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

/**
 * Global Express error middleware returning consistent JSON errors without leaking stack traces in production.
 */
export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'An unexpected server error occurred.';

  if (statusCode >= 500) {
    console.error('[MedCentral API Error]', err);
  }

  res.status(statusCode).json({
    ok: false,
    error: {
      code,
      message,
      ...(env.isProd ? {} : { details: err.details || undefined }),
    },
  });
}
