import crypto from 'node:crypto';
import { env, getConfigStatus } from '../config/env.js';
import { buildGoogleAuthUrl, exchangeCodeForGoogleProfile, verifyGoogleIdToken } from '../config/googleAuth.js';
import { checkSupabaseConnection, getSupabaseClient } from '../config/supabase.js';
import {
  VALID_ROLES,
  completeUserOnboarding,
  getSessionCookieOptions,
  listDemoAccounts,
  listPublicHospitals,
  loginWithDemoAccount,
  recordAuditEvent,
  signSessionToken,
  upsertGoogleUser,
} from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getRequestMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}

function buildFrontendRedirect(params) {
  const url = new URL(env.frontendUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

function timingSafeMatch(expected, actual) {
  if (!expected || !actual) return false;
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(actual, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Reports authentication and database readiness for the frontend login UI.
 */
export const getAuthStatus = asyncHandler(async (_req, res) => {
  const config = getConfigStatus();
  const supabase = await checkSupabaseConnection();

  res.status(200).json({
    ok: true,
    ...config,
    supabase,
  });
});

/**
 * Initiates Google OAuth 2.0 browser redirect with CSRF state protection.
 */
export const startGoogleOAuth = (req, res, next) => {
  try {
    const requestedRole = VALID_ROLES.includes(req.query.role) ? req.query.role : null;
    const state = crypto.randomBytes(24).toString('hex');

    const authUrl = buildGoogleAuthUrl(state);

    res.cookie(
      env.oauthStateCookieName,
      JSON.stringify({ state, role: requestedRole }),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.isProd,
        path: '/api/auth/google',
        maxAge: 10 * 60 * 1000,
      }
    );

    if (req.query.format === 'json') {
      return res.status(200).json({ ok: true, url: authUrl });
    }

    return res.redirect(authUrl);
  } catch (err) {
    if (req.query.format === 'json') {
      return next(err);
    }

    return res.redirect(
      buildFrontendRedirect({
        auth: 'error',
        code: err.code || 'GOOGLE_OAUTH_ERROR',
        message: err.message,
      })
    );
  }
};

/**
 * Handles Google OAuth 2.0 callback, upserts Supabase user, and issues session cookie.
 */
export const handleGoogleCallback = async (req, res) => {
  try {
    if (req.query.error) {
      return res.redirect(
        buildFrontendRedirect({
          auth: 'error',
          code: 'GOOGLE_AUTH_CANCELLED',
          message: String(req.query.error_description || req.query.error),
        })
      );
    }

    const rawStateCookie = req.cookies?.[env.oauthStateCookieName];
    res.clearCookie(env.oauthStateCookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      path: '/api/auth/google',
    });

    let parsedState = null;
    if (rawStateCookie) {
      try {
        parsedState = JSON.parse(rawStateCookie);
      } catch {
        parsedState = null;
      }
    }

    const returnedState = typeof req.query.state === 'string' ? req.query.state : '';
    if (!parsedState || !timingSafeMatch(parsedState.state, returnedState)) {
      throw new AppError(
        'OAuth state verification failed. Please retry signing in with Google.',
        400,
        'INVALID_OAUTH_STATE'
      );
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const googleProfile = await exchangeCodeForGoogleProfile(code);

    const user = await upsertGoogleUser({
      ...googleProfile,
      requestedRole: parsedState.role || null,
      reqMeta: getRequestMeta(req),
    });

    const token = signSessionToken(user);
    res.cookie(env.cookieName, token, getSessionCookieOptions());

    return res.redirect(
      buildFrontendRedirect({
        auth: user.onboardingCompleted ? 'success' : 'onboarding',
      })
    );
  } catch (err) {
    return res.redirect(
      buildFrontendRedirect({
        auth: 'error',
        code: err.code || 'GOOGLE_CALLBACK_ERROR',
        message: err.message || 'Google authentication failed.',
      })
    );
  }
};

/**
 * Verifies a Google ID token sent directly from the frontend (Google Identity Services / One-Tap).
 */
export const loginWithGoogleIdToken = asyncHandler(async (req, res) => {
  const { credential, role } = req.body || {};
  const googleProfile = await verifyGoogleIdToken(credential);

  const user = await upsertGoogleUser({
    ...googleProfile,
    requestedRole: VALID_ROLES.includes(role) ? role : null,
    reqMeta: getRequestMeta(req),
  });

  const token = signSessionToken(user);
  res.cookie(env.cookieName, token, getSessionCookieOptions());

  res.status(200).json({
    ok: true,
    user,
    token,
    needsOnboarding: !user.onboardingCompleted,
  });
});

/**
 * Returns the currently authenticated user and their role profile.
 */
export const getCurrentUser = (req, res) => {
  res.status(200).json({
    ok: true,
    user: req.user,
  });
};

/**
 * Completes role selection & profile onboarding in Supabase and refreshes the session JWT.
 */
export const completeOnboarding = asyncHandler(async (req, res) => {
  const updatedUser = await completeUserOnboarding(
    req.user.id,
    req.body,
    getRequestMeta(req)
  );

  const token = signSessionToken(updatedUser);
  res.cookie(env.cookieName, token, getSessionCookieOptions());

  res.status(200).json({
    ok: true,
    user: updatedUser,
    token,
  });
});

/**
 * Lists hospitals for doctor affiliation selection during onboarding.
 */
export const getHospitalsDirectory = asyncHandler(async (_req, res) => {
  try {
    const hospitals = await listPublicHospitals();
    return res.status(200).json({ ok: true, hospitals });
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED' || err.code === 'SCHEMA_NOT_READY') {
      return res.status(200).json({ ok: true, hospitals: [], setupPending: true });
    }
    throw err;
  }
});

/**
 * Lists seeded Patient and Doctor demo accounts for Test Case login mode.
 */
export const getDemoAccounts = asyncHandler(async (_req, res) => {
  if (!env.allowDemoLogin) {
    return res.status(200).json({ ok: true, enabled: false, accounts: [] });
  }

  try {
    const accounts = await listDemoAccounts();
    return res.status(200).json({ ok: true, enabled: true, accounts });
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED' || err.code === 'SCHEMA_NOT_READY') {
      return res.status(200).json({
        ok: true,
        enabled: env.allowDemoLogin,
        accounts: [],
        setupPending: true,
      });
    }
    throw err;
  }
});

/**
 * Authenticates directly as a seeded @medcentral.demo test account when Test Case mode is enabled.
 */
export const loginDemoAccount = asyncHandler(async (req, res) => {
  const { email } = req.body || {};
  const user = await loginWithDemoAccount({ email }, getRequestMeta(req));

  const token = signSessionToken(user);
  res.cookie(env.cookieName, token, getSessionCookieOptions());

  res.status(200).json({
    ok: true,
    user,
    token,
  });
});

/**
 * Clears the session cookie and records a logout audit event when authenticated.
 */
export const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    try {
      const supabase = getSupabaseClient();
      await recordAuditEvent(supabase, {
        userId: req.user.id,
        eventType: 'logout',
        reqMeta: getRequestMeta(req),
      });
    } catch {
      // Allow logout even if database is unreachable
    }
  }

  const cookieOptions = getSessionCookieOptions();
  delete cookieOptions.maxAge;
  res.clearCookie(env.cookieName, cookieOptions);

  res.status(200).json({
    ok: true,
    message: 'Signed out successfully.',
  });
});
