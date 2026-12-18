import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath });

const PLACEHOLDER_PATTERN = /^(your_|<.*>|replace_me|changeme)/i;

/**
 * Returns true when an env value is non-empty and not an unfilled placeholder.
 */
export const isConfiguredValue = (value) => {
  const trimmed = (value || '').trim();
  return Boolean(trimmed) && !PLACEHOLDER_PATTERN.test(trimmed);
};

const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
const ephemeralDevJwtSecret = crypto.randomBytes(32).toString('hex');
const rawAdminPasscode = (process.env.ADMIN_PASSCODE || '').trim();
const rawAllowDemoLogin = (process.env.ALLOW_DEMO_LOGIN || '').trim().toLowerCase();
const isProdEnv = (process.env.NODE_ENV || 'development').trim() === 'production';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: (process.env.NODE_ENV || 'development').trim(),
  isProd: isProdEnv,
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').trim().replace(/\/+$/, ''),
  supabaseUrl: (process.env.SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, ''),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  googleRedirectUri: (
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback'
  ).trim(),
  jwtSecret: isConfiguredValue(rawJwtSecret) ? rawJwtSecret : ephemeralDevJwtSecret,
  jwtConfiguredInEnv: isConfiguredValue(rawJwtSecret),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  cookieName: 'medcentral_session',
  oauthStateCookieName: 'medcentral_oauth_state',
  adminPasscode: isConfiguredValue(rawAdminPasscode) ? rawAdminPasscode : 'MedCentral@2026',
  adminPasscodeConfiguredInEnv: isConfiguredValue(rawAdminPasscode),
  adminCookieName: 'medcentral_admin_session',
  allowDemoLogin: rawAllowDemoLogin === 'true' || (!isProdEnv && rawAllowDemoLogin !== 'false'),
};

/**
 * Summarizes missing/ready environment settings without exposing secret values.
 */
export function getConfigStatus() {
  const hasSupabaseUrl = isConfiguredValue(env.supabaseUrl);
  const hasSupabaseKey =
    isConfiguredValue(env.supabaseServiceRoleKey) || isConfiguredValue(env.supabaseAnonKey);
  const hasGoogleClientId = isConfiguredValue(env.googleClientId);
  const hasGoogleClientSecret = isConfiguredValue(env.googleClientSecret);

  const missingKeys = [];
  if (!hasSupabaseUrl) missingKeys.push('SUPABASE_URL');
  if (!hasSupabaseKey) missingKeys.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!hasGoogleClientId) missingKeys.push('GOOGLE_CLIENT_ID');
  if (!hasGoogleClientSecret) missingKeys.push('GOOGLE_CLIENT_SECRET');
  if (!env.jwtConfiguredInEnv) missingKeys.push('JWT_SECRET');

  return {
    supabaseConfigured: hasSupabaseUrl && hasSupabaseKey,
    usingServiceRoleKey: isConfiguredValue(env.supabaseServiceRoleKey),
    googleOAuthConfigured: hasGoogleClientId && hasGoogleClientSecret,
    googleIdTokenConfigured: hasGoogleClientId,
    jwtConfigured: env.jwtConfiguredInEnv,
    missingKeys,
  };
}
