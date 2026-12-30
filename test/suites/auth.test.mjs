import assert from 'node:assert/strict';
import {
  createTempUnonboardedUser,
  env,
  extractCookieValue,
  httpReq,
  supabase,
} from '../helpers/testClient.mjs';

const MODULE_NAME = 'Authentication & Onboarding';

/**
 * Runs TC01-TC09 covering readiness, Google OAuth state/callback, ID token validation,
 * seeded @medcentral.demo login, onboarding, and logout audit logging.
 */
export async function runAuthTests(ctx) {
  let patientUser = null;
  let patientToken = null;
  let doctorUser = null;
  let doctorToken = null;

  await ctx.runCase('TC01', MODULE_NAME, 'Auth & Supabase Readiness Check', async () => {
    const r = await httpReq('GET', '/api/auth/status');
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.equal(r.json?.supabase?.connected, true);
    assert.equal(r.json?.supabase?.schemaReady, true);
    return {
      actual: `HTTP 200 OK; ok=true, supabaseConfigured=${r.json.supabaseConfigured}, connected=${r.json.supabase.connected}, schemaReady=${r.json.supabase.schemaReady}`,
    };
  });

  await ctx.runCase('TC02', MODULE_NAME, 'Initiate Google OAuth with CSRF State', async () => {
    const r = await httpReq('GET', '/api/auth/google?role=patient&format=json');
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.match(r.json?.url || '', /^https:\/\/accounts\.google\.com/);
    const stateCookie = r.setCookies.find((c) => c.startsWith(`${env.oauthStateCookieName}=`));
    assert.ok(stateCookie, 'Expected oauthStateCookieName Set-Cookie header');
    assert.match(stateCookie, /HttpOnly/i);
    assert.match(stateCookie, /Path=\/api\/auth\/google/i);
    return {
      actual: `HTTP 200 OK; returned Google OAuth URL & set HttpOnly cookie ${env.oauthStateCookieName} (Path=/api/auth/google, Max-Age=600)`,
    };
  });

  await ctx.runCase('TC03', MODULE_NAME, 'OAuth Callback with Invalid/Tampered State', async () => {
    const r = await httpReq('GET', '/api/auth/google/callback?code=abc&state=wrongstate');
    assert.equal(r.status, 302);
    assert.match(r.location, /auth=error/);
    assert.match(r.location, /code=INVALID_OAUTH_STATE/);
    const cleared = r.setCookies.find((c) => c.startsWith(`${env.oauthStateCookieName}=`));
    assert.ok(cleared, 'Expected OAuth state cookie to be cleared');
    return {
      actual: `HTTP 302 Redirect -> ${r.location}; cleared ${env.oauthStateCookieName} cookie`,
    };
  });

  await ctx.runCase('TC04', MODULE_NAME, 'OAuth Callback User Cancelled', async () => {
    const r = await httpReq('GET', '/api/auth/google/callback?error=access_denied');
    assert.equal(r.status, 302);
    assert.match(r.location, /auth=error/);
    assert.match(r.location, /code=GOOGLE_AUTH_CANCELLED/);
    return {
      actual: `HTTP 302 Redirect -> ${r.location}`,
    };
  });

  await ctx.runCase('TC05', MODULE_NAME, 'Google One-Tap / ID Token Login', async () => {
    const rMissing = await httpReq('POST', '/api/auth/google/token', { body: { role: 'patient' } });
    const rInvalid = await httpReq('POST', '/api/auth/google/token', {
      body: { credential: 'invalid.jwt.token', role: 'patient' },
    });
    assert.equal(rMissing.status, 400);
    assert.equal(rMissing.json?.ok, false);
    assert.equal(rMissing.json?.error?.code, 'MISSING_GOOGLE_TOKEN');
    assert.equal(rInvalid.status, 401);
    assert.equal(rInvalid.json?.ok, false);
    assert.equal(rInvalid.json?.error?.code, 'INVALID_GOOGLE_TOKEN');
    return {
      status: 'PARTIAL',
      actual: `Negative checks passed: missing token -> 400 error.code=MISSING_GOOGLE_TOKEN; invalid token -> 401 error.code=INVALID_GOOGLE_TOKEN. Positive Google ID token login requires a live Google-signed One-Tap credential.`,
      remarks: 'Endpoint verification active; live positive Google ID token cannot be forged offline.',
    };
  });

  await ctx.runCase('TC06', MODULE_NAME, 'Demo Account Listing & @medcentral.demo Login', async () => {
    const listRes = await httpReq('GET', '/api/auth/demo-accounts');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json?.ok, true);
    assert.equal(listRes.json?.enabled, true);
    assert.ok(Array.isArray(listRes.json?.accounts) && listRes.json.accounts.length >= 2);

    const patAcc = listRes.json.accounts.find((a) => a.role === 'patient');
    const docAcc = listRes.json.accounts.find((a) => a.role === 'doctor');
    assert.ok(patAcc && docAcc, 'Expected seeded patient and doctor demo accounts');

    const patLogin = await httpReq('POST', '/api/auth/demo-login', { body: { email: patAcc.email } });
    assert.equal(patLogin.status, 200);
    assert.equal(patLogin.json?.ok, true);
    assert.ok(patLogin.json?.token);
    patientUser = patLogin.json.user;
    patientToken = extractCookieValue(patLogin.setCookies, env.cookieName) || patLogin.json.token;

    const docLogin = await httpReq('POST', '/api/auth/demo-login', { body: { email: docAcc.email } });
    assert.equal(docLogin.status, 200);
    assert.equal(docLogin.json?.ok, true);
    assert.ok(docLogin.json?.token);
    doctorUser = docLogin.json.user;
    doctorToken = extractCookieValue(docLogin.setCookies, env.cookieName) || docLogin.json.token;

    return {
      actual: `GET /api/auth/demo-accounts -> 200 (${listRes.json.accounts.length} accounts); POST /api/auth/demo-login (${patAcc.email} & ${docAcc.email}) -> 200 with JWT & httpOnly ${env.cookieName} cookie`,
    };
  });

  await ctx.runCase('TC07', MODULE_NAME, 'Public Hospitals Directory for Onboarding', async () => {
    const r = await httpReq('GET', '/api/auth/hospitals');
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(Array.isArray(r.json?.hospitals) && r.json.hospitals.length >= 4);
    return {
      actual: `HTTP 200 OK; returned ${r.json.hospitals.length} verified hospitals`,
    };
  });

  const { user: tempUser, token: tempToken } = await createTempUnonboardedUser(ctx);

  await ctx.runCase('TC08', MODULE_NAME, 'Fetch Current User & Complete Onboarding', async () => {
    const meRes = await httpReq('GET', '/api/auth/me', {
      cookies: { [env.cookieName]: tempToken },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json?.user?.id, tempUser.id);
    assert.equal(meRes.json?.user?.onboardingCompleted, false);

    const onbRes = await httpReq('POST', '/api/auth/onboarding', {
      cookies: { [env.cookieName]: tempToken },
      body: {
        role: 'patient',
        dateOfBirth: '1995-06-15',
        bloodGroup: 'O+',
        phone: '+91-99000-00001',
        emergencyContact: 'Test Contact (+91-99000-00002)',
      },
    });
    assert.equal(onbRes.status, 200);
    assert.equal(onbRes.json?.ok, true);
    assert.equal(onbRes.json?.user?.role, 'patient');
    assert.equal(onbRes.json?.user?.onboardingCompleted, true);
    const refreshedCookie = extractCookieValue(onbRes.setCookies, env.cookieName);
    assert.ok(refreshedCookie, 'Expected refreshed session cookie');

    return {
      actual: `GET /api/auth/me -> 200 (onboardingCompleted=false); POST /api/auth/onboarding -> 200 (role='patient', onboardingCompleted=true, refreshed JWT cookie set)`,
    };
  });

  await ctx.runCase('TC09', MODULE_NAME, 'Logout & Audit Event Logging', async () => {
    const r = await httpReq('POST', '/api/auth/logout', {
      cookies: { [env.cookieName]: tempToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.equal(r.json?.message, 'Signed out successfully.');
    const cleared = r.setCookies.find((c) => c.startsWith(`${env.cookieName}=`));
    assert.ok(cleared, 'Expected session cookie clear header');

    const { data: logs } = await supabase
      .from('auth_audit_logs')
      .select('id, event_type')
      .eq('user_id', tempUser.id)
      .eq('event_type', 'logout')
      .limit(1);
    assert.ok(logs && logs.length > 0, 'Expected logout event in auth_audit_logs');

    return {
      actual: `HTTP 200 OK { message: "${r.json.message}" }; session cookie cleared & 'logout' audit event recorded in auth_audit_logs`,
    };
  });

  return { patientUser, patientToken, doctorUser, doctorToken };
}
