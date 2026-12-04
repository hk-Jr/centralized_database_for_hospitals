import { getConfigStatus } from '../config/env.js';
import { checkSupabaseConnection } from '../config/supabase.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Returns backend server health, env readiness, and Supabase DB status.
 */
export const getHealth = asyncHandler(async (_req, res) => {
  const config = getConfigStatus();
  const supabase = await checkSupabaseConnection();

  res.status(200).json({
    ok: true,
    service: 'medcentral-backend',
    timestamp: new Date().toISOString(),
    config,
    supabase,
  });
});
