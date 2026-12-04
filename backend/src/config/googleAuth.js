import { OAuth2Client } from 'google-auth-library';
import { env, isConfiguredValue } from './env.js';
import { AppError } from '../utils/AppError.js';

let cachedOAuthClient = null;

function getOAuthClient({ requireSecret = true } = {}) {
  const hasClientId = isConfiguredValue(env.googleClientId);
  const hasClientSecret = isConfiguredValue(env.googleClientSecret);

  if (!hasClientId || (requireSecret && !hasClientSecret)) {
    throw new AppError(
      'Google OAuth is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
      503,
      'GOOGLE_OAUTH_NOT_CONFIGURED'
    );
  }

  if (!cachedOAuthClient) {
    cachedOAuthClient = new OAuth2Client(
      env.googleClientId,
      env.googleClientSecret || undefined,
      env.googleRedirectUri
    );
  }

  return cachedOAuthClient;
}

/**
 * Generates the Google OAuth 2.0 consent URL with CSRF state parameter.
 */
export function buildGoogleAuthUrl(state) {
  const client = getOAuthClient({ requireSecret: true });
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: ['openid', 'email', 'profile'],
    state,
    prompt: 'select_account',
  });
}

/**
 * Verifies a Google ID token and extracts normalized user identity claims.
 */
export async function verifyGoogleIdToken(idToken) {
  if (!idToken) {
    throw new AppError('Google ID token is required.', 400, 'MISSING_GOOGLE_TOKEN');
  }

  const client = getOAuthClient({ requireSecret: false });

  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch (err) {
    throw new AppError(
      'Invalid or expired Google credential.',
      401,
      'INVALID_GOOGLE_TOKEN',
      err.message
    );
  }

  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(
      'Google account response is missing required identity claims.',
      400,
      'INCOMPLETE_GOOGLE_PROFILE'
    );
  }

  if (!payload.email_verified) {
    throw new AppError(
      'Please verify your Google email address before signing in.',
      403,
      'GOOGLE_EMAIL_UNVERIFIED'
    );
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    fullName: payload.name || payload.email.split('@')[0],
    avatarUrl: payload.picture || null,
    emailVerified: Boolean(payload.email_verified),
  };
}

/**
 * Exchanges an OAuth authorization code for tokens and returns the verified Google profile.
 */
export async function exchangeCodeForGoogleProfile(code) {
  if (!code) {
    throw new AppError('Missing Google authorization code.', 400, 'MISSING_AUTH_CODE');
  }

  const client = getOAuthClient({ requireSecret: true });

  let tokens;
  try {
    const response = await client.getToken(code);
    tokens = response.tokens;
  } catch (err) {
    throw new AppError(
      'Failed to exchange Google authorization code. Check GOOGLE_REDIRECT_URI and client credentials.',
      401,
      'GOOGLE_CODE_EXCHANGE_FAILED',
      err.message
    );
  }

  if (!tokens?.id_token) {
    throw new AppError(
      'Google did not return an ID token during OAuth exchange.',
      401,
      'MISSING_GOOGLE_ID_TOKEN'
    );
  }

  return verifyGoogleIdToken(tokens.id_token);
}
