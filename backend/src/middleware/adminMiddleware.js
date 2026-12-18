import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function getAdminSigningKey() {
  return crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`medcentral-central-admin:${env.adminPasscode}`)
    .digest('hex');
}

/**
 * Verifies the submitted passcode against the configured Central Admin passcode in constant time.
 */
export function verifyAdminPasscode(passcode) {
  if (typeof passcode !== 'string' || !passcode) {
    return false;
  }

  const expectedDigest = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(env.adminPasscode, 'utf8')
    .digest();
  const actualDigest = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(passcode, 'utf8')
    .digest();

  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

/**
 * Signs a Central Admin session JWT stored in an httpOnly cookie.
 */
export function signAdminToken() {
  return jwt.sign(
    {
      sub: 'central_admin',
      role: 'central_admin',
      scope: 'central_admin_console',
    },
    getAdminSigningKey(),
    { expiresIn: '12h' }
  );
}

/**
 * Verifies a Central Admin session JWT and ensures it carries the central_admin role claim.
 */
export function verifyAdminToken(token) {
  try {
    const decoded = jwt.verify(token, getAdminSigningKey());
    if (!decoded || decoded.role !== 'central_admin') {
      throw new Error('Invalid admin role claim');
    }
    return decoded;
  } catch (err) {
    throw new AppError(
      'Invalid or expired Central Admin session. Please enter the passcode again.',
      401,
      'ADMIN_UNAUTHORIZED',
      err.message
    );
  }
}

/**
 * Returns consistent httpOnly cookie options for Central Admin sessions.
 */
export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
  };
}

/**
 * Extracts the Central Admin JWT from the httpOnly cookie or optional admin headers.
 */
export function extractAdminToken(req) {
  const cookieToken = req.cookies?.[env.adminCookieName];
  if (cookieToken) return cookieToken;

  const headerToken = req.headers['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

/**
 * Returns true when the incoming request carries a valid Central Admin session token.
 */
export function isAdminRequestAuthenticated(req) {
  const token = extractAdminToken(req);
  if (!token) return false;
  try {
    verifyAdminToken(token);
    return true;
  } catch {
    return false;
  }
}

/**
 * Express middleware restricting routes to authenticated Central Admin sessions.
 */
export function requireAdmin(req, _res, next) {
  const token = extractAdminToken(req);
  if (!token) {
    return next(
      new AppError(
        'Central Admin authentication required. Please enter the admin passcode.',
        401,
        'ADMIN_UNAUTHORIZED'
      )
    );
  }

  try {
    req.admin = verifyAdminToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}
