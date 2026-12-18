import { createClient } from '@supabase/supabase-js';
import { env, isConfiguredValue } from './env.js';
import { AppError } from '../utils/AppError.js';

let cachedClient = null;

/**
 * Returns the configured Supabase client for server-side database operations.
 * Prefers SUPABASE_SERVICE_ROLE_KEY so RLS-protected tables work from Express.
 */
export function getSupabaseClient() {
  if (cachedClient) return cachedClient;

  const hasUrl = isConfiguredValue(env.supabaseUrl);
  const key = isConfiguredValue(env.supabaseServiceRoleKey)
    ? env.supabaseServiceRoleKey
    : isConfiguredValue(env.supabaseAnonKey)
      ? env.supabaseAnonKey
      : '';

  if (!hasUrl || !key) {
    throw new AppError(
      'Supabase database connection is not configured yet. Please add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
      503,
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  cachedClient = createClient(env.supabaseUrl, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedClient;
}

/**
 * Verifies live Supabase connectivity and checks whether the centralized schema exists.
 */
export async function checkSupabaseConnection() {
  if (
    !isConfiguredValue(env.supabaseUrl) ||
    (!isConfiguredValue(env.supabaseServiceRoleKey) && !isConfiguredValue(env.supabaseAnonKey))
  ) {
    return {
      configured: false,
      connected: false,
      schemaReady: false,
      message: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
    };
  }

  try {
    const supabase = getSupabaseClient();
    const tablesToCheck = [
      'users',
      'hospitals',
      'doctors',
      'patients',
      'auth_audit_logs',
      'doctor_schedules',
      'appointments',
      'medical_records',
      'referrals',
      'patient_reports',
    ];
    const missingTables = [];

    for (const table of tablesToCheck) {
      // Use a regular GET (.limit(1)) because PostgREST HEAD requests can return 204 even when a table is missing.
      const { error } = await supabase.from(table).select('id').limit(1);

      if (!error) continue;

      if (error.code === '42P01' || error.code === 'PGRST205') {
        missingTables.push(table);
        continue;
      }

      return {
        configured: true,
        connected: false,
        schemaReady: false,
        message: error.message || 'Failed to query Supabase.',
      };
    }

    if (missingTables.length > 0) {
      return {
        configured: true,
        connected: true,
        schemaReady: false,
        missingTables,
        message: `Connected to Supabase, but missing table(s): ${missingTables.join(', ')}. Execute backend/supabase/phase4_centralized_rearch.sql (or schema.sql) in Supabase SQL Editor.`,
      };
    }

    return {
      configured: true,
      connected: true,
      schemaReady: true,
      message: 'Connected to Supabase PostgreSQL and all centralized hospital tables are ready.',
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      schemaReady: false,
      message: err.message || 'Unable to connect to Supabase.',
    };
  }
}
