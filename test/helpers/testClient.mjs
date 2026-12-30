import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '../..');

const require = createRequire(path.join(REPO_ROOT, 'backend/package.json'));
const { createClient } = require('@supabase/supabase-js');

export const { env } = await import(pathToFileURL(path.join(REPO_ROOT, 'backend/src/config/env.js')).href);
export const { getSupabaseClient } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'backend/src/config/supabase.js')).href
);
export const { signSessionToken } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'backend/src/services/authService.js')).href
);

export const BASE_URL = `http://localhost:${env.port}`;
export const supabase = getSupabaseClient();
export const anonSupabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/**
 * Extracts Set-Cookie headers from a Fetch Response object.
 */
export function getSetCookies(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    return res.headers.getSetCookie();
  }
  const raw = res.headers.get('set-cookie');
  return raw ? [raw] : [];
}

/**
 * Parses a named cookie value from an array of Set-Cookie strings.
 */
export function extractCookieValue(setCookies, name) {
  for (const cookieStr of setCookies) {
    const firstPart = cookieStr.split(';')[0];
    const [key, ...rest] = firstPart.split('=');
    if (key.trim() === name) {
      return rest.join('=').trim();
    }
  }
  return null;
}

/**
 * Sends an HTTP request against the running Express API server.
 */
export async function httpReq(method, urlPath, { body, cookies, headers = {}, redirect = 'manual' } = {}) {
  const reqHeaders = { ...headers };
  if (cookies && Object.keys(cookies).length > 0) {
    reqHeaders.Cookie = Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  let payload;
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: reqHeaders,
    body: payload,
    redirect,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return {
    status: res.status,
    headers: res.headers,
    setCookies: getSetCookies(res),
    location: res.headers.get('location') || '',
    json,
    text,
  };
}

/**
 * Creates a temporary un-onboarded user row in Supabase for onboarding and RBAC tests.
 */
export async function createTempUnonboardedUser(ctx) {
  const uid = crypto.randomUUID();
  const { data: user, error } = await supabase
    .from('users')
    .insert({
      id: uid,
      google_id: `test-google-${uid}`,
      email: `test.onboard.${uid.slice(0, 8)}@medcentral.demo`,
      full_name: 'Temp Verification User',
      email_verified: true,
      role: null,
      onboarding_completed: false,
      account_status: 'active',
    })
    .select('*')
    .single();

  if (error) throw error;
  ctx.cleanup.userIds.push(user.id);

  const token = signSessionToken({ id: user.id, email: user.email, role: null });
  return { user, token };
}

/**
 * Creates a shared test execution context tracking results and DB cleanup IDs.
 */
export function createTestContext() {
  const results = [];
  const cleanup = {
    referralIds: [],
    medicalRecordIds: [],
    reportIds: [],
    appointmentIds: [],
    scheduleIds: [],
    hospitalIds: [],
    userIds: [],
  };

  async function runCase(id, moduleName, title, fn) {
    const started = Date.now();
    try {
      const outcome = await fn();
      const durationMs = Date.now() - started;
      const status = outcome?.status || 'PASS';
      const actual = outcome?.actual || 'Passed';
      const remarks = outcome?.remarks || '';
      results.push({ id, module: moduleName, title, status, actual, remarks, durationMs });
      console.log(`[${status}] ${id} (${durationMs}ms) - ${title}`);
      console.log(`       Actual: ${actual}`);
      if (remarks) console.log(`       Remarks: ${remarks}`);
    } catch (err) {
      const durationMs = Date.now() - started;
      const actual = `ERROR: ${err.message}`;
      const remarks = err.stack?.split('\n')[1]?.trim() || '';
      results.push({ id, module: moduleName, title, status: 'FAIL', actual, remarks, durationMs });
      console.log(`[FAIL] ${id} (${durationMs}ms) - ${title}`);
      console.log(`       Actual: ${actual}`);
    }
  }

  async function cleanupAll() {
    for (const id of cleanup.referralIds) {
      await supabase.from('referrals').delete().eq('id', id);
    }
    for (const id of cleanup.medicalRecordIds) {
      await supabase.from('medical_records').delete().eq('id', id);
    }
    for (const id of cleanup.reportIds) {
      await supabase.from('patient_reports').delete().eq('id', id);
    }
    for (const id of cleanup.appointmentIds) {
      await supabase.from('appointments').delete().eq('id', id);
    }
    for (const id of cleanup.scheduleIds) {
      await supabase.from('doctor_schedules').delete().eq('id', id);
    }
    for (const id of cleanup.hospitalIds) {
      await supabase.from('hospitals').delete().eq('id', id);
    }
    for (const id of cleanup.userIds) {
      await supabase.from('auth_audit_logs').delete().eq('user_id', id);
      await supabase.from('patients').delete().eq('user_id', id);
      await supabase.from('doctors').delete().eq('user_id', id);
      await supabase.from('users').delete().eq('id', id);
    }
  }

  return { results, cleanup, runCase, cleanupAll };
}
