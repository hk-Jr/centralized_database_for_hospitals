import { env } from '../config/env.js';
import { getUserWithProfile, verifySessionToken } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Extracts JWT session token from httpOnly cookie or Authorization Bearer header.
 */
export function extractSessionToken(req) {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

/**
 * Protects routes by validating the session JWT and loading the user from Supabase.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractSessionToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please sign in with Google.', 401, 'UNAUTHORIZED');
  }

  const decoded = verifySessionToken(token);
  const user = await getUserWithProfile(decoded.sub);
  req.user = user;
  next();
});

/**
 * Attaches req.user when a valid session exists, without failing unauthenticated requests.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractSessionToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = verifySessionToken(token);
    req.user = await getUserWithProfile(decoded.sub);
  } catch {
    req.user = null;
  }

  next();
});
