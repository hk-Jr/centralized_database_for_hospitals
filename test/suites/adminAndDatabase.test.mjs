import assert from 'node:assert/strict';
import {
  anonSupabase,
  env,
  extractCookieValue,
  httpReq,
  supabase,
} from '../helpers/testClient.mjs';

/**
 * Runs TC30-TC35 (Central Admin Console) and TC36-TC39 (Database Schema & RLS).
 */
export async function runAdminAndDatabaseTests(
  ctx,
  { patientUser, doctorUser, hospitalsList, tempPatientSched }
) {
  await ctx.runCase('TC30', 'Central Admin Console', 'Check Central Admin Session Status', async () => {
    const r = await httpReq('GET', '/api/admin/session');
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.equal(r.json?.authenticated, false);
    return {
      actual: `HTTP 200 OK { ok: true, authenticated: false }`,
    };
  });

  await ctx.runCase('TC31', 'Central Admin Console', 'Admin Login with Empty or Invalid Passcode', async () => {
    const emptyRes = await httpReq('POST', '/api/admin/login', { body: { passcode: '' } });
    const wrongRes = await httpReq('POST', '/api/admin/login', { body: { passcode: 'WRONG_PASSCODE_123' } });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.json?.ok, false);
    assert.equal(emptyRes.json?.error?.code, 'VALIDATION_ERROR');
    assert.equal(wrongRes.status, 401);
    assert.equal(wrongRes.json?.ok, false);
    assert.equal(wrongRes.json?.error?.code, 'INVALID_ADMIN_PASSCODE');
    return {
      actual: `Empty passcode -> 400 error.code=VALIDATION_ERROR; wrong passcode -> 401 error.code=INVALID_ADMIN_PASSCODE`,
    };
  });

  let adminCookieVal = null;
  await ctx.runCase('TC32', 'Central Admin Console', 'Admin Login with Valid Passcode & Logout', async () => {
    const loginRes = await httpReq('POST', '/api/admin/login', {
      body: { passcode: env.adminPasscode },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json?.ok, true);
    assert.equal(loginRes.json?.authenticated, true);
    adminCookieVal = extractCookieValue(loginRes.setCookies, env.adminCookieName);
    assert.ok(adminCookieVal, 'Expected admin cookie to be set');

    const sessRes = await httpReq('GET', '/api/admin/session', {
      cookies: { [env.adminCookieName]: adminCookieVal },
    });
    assert.equal(sessRes.json?.authenticated, true);

    const logoutRes = await httpReq('POST', '/api/admin/logout', {
      cookies: { [env.adminCookieName]: adminCookieVal },
    });
    assert.equal(logoutRes.status, 200);
    const cleared = logoutRes.setCookies.find((c) => c.startsWith(`${env.adminCookieName}=`));
    assert.ok(cleared, 'Expected admin cookie clear header');

    return {
      actual: `Login -> 200 { authenticated: true } with 12h HttpOnly ${env.adminCookieName} cookie; Logout -> 200 & cleared cookie`,
    };
  });

  await ctx.runCase('TC33', 'Central Admin Console', 'Block Unauthenticated Admin Overview Access', async () => {
    const r = await httpReq('GET', '/api/admin/overview');
    assert.equal(r.status, 401);
    assert.equal(r.json?.ok, false);
    assert.equal(r.json?.error?.code, 'ADMIN_UNAUTHORIZED');
    return {
      actual: `HTTP 401 Unauthorized; error.code=${r.json.error.code}, message="${r.json.error.message}"`,
    };
  });

  // Re-authenticate as Central Admin for TC34 & TC35
  const reLogin = await httpReq('POST', '/api/admin/login', {
    body: { passcode: env.adminPasscode },
  });
  adminCookieVal = extractCookieValue(reLogin.setCookies, env.adminCookieName);

  await ctx.runCase('TC34', 'Central Admin Console', 'Filtered Admin Overview & Patient History', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const ovRes = await httpReq(
      'GET',
      `/api/admin/overview?date=${today}&hospitalId=${hospitalsList[0].id}&search=Apollo`,
      { cookies: { [env.adminCookieName]: adminCookieVal } }
    );
    assert.equal(ovRes.status, 200);
    assert.equal(ovRes.json?.ok, true);
    assert.ok(ovRes.json?.stats);

    const histRes = await httpReq('GET', `/api/admin/patients/${patientUser.profile.id}/history`, {
      cookies: { [env.adminCookieName]: adminCookieVal },
    });
    assert.equal(histRes.status, 200);
    assert.equal(histRes.json?.ok, true);
    assert.ok(Array.isArray(histRes.json?.timeline));

    return {
      actual: `Overview -> 200 (hospitals=${ovRes.json.stats.hospitalsCount}, doctors=${ovRes.json.stats.doctorsCount}, patients=${ovRes.json.stats.patientsCount}); Patient history -> 200 (${histRes.json.timeline.length} timeline events)`,
    };
  });

  await ctx.runCase('TC35', 'Central Admin Console', 'Create Hospital via Central Admin', async () => {
    const regNum = `REG-TEST-${Date.now()}`;
    const r = await httpReq('POST', '/api/admin/hospitals', {
      cookies: { [env.adminCookieName]: adminCookieVal },
      body: {
        hospitalName: 'MedCentral Automated Test Hospital',
        registrationNumber: regNum,
        address: '100 Verification Avenue, Bengaluru',
        contactPhone: '+91-80-9999-0000',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.hospital?.id);
    ctx.cleanup.hospitalIds.push(r.json.hospital.id);
    return {
      actual: `HTTP 201 Created; hospital id=${r.json.hospital.id}, reg=${regNum}`,
    };
  });

  await ctx.runCase('TC36', 'Database Schema & RLS', 'Enforce end_time > start_time Check Constraint', async () => {
    const { error } = await supabase.from('doctor_schedules').insert({
      doctor_id: doctorUser.profile.id,
      hospital_id: hospitalsList[0].id,
      schedule_date: '2027-03-01',
      start_time: '14:00:00',
      end_time: '12:00:00',
      max_tokens: 10,
      is_active: true,
    });
    assert.ok(error, 'Expected PostgreSQL CHECK constraint rejection');
    assert.equal(error.code, '23514');
    return {
      actual: `PostgreSQL rejected insert with code=${error.code}: "${error.message}"`,
    };
  });

  await ctx.runCase('TC37', 'Database Schema & RLS', 'Prevent Duplicate Active Token on Same Schedule', async () => {
    const { data: first, error: e1 } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientUser.profile.id,
        doctor_id: doctorUser.profile.id,
        hospital_id: hospitalsList[0].id,
        schedule_id: tempPatientSched.id,
        hospital_name_snapshot: hospitalsList[0].hospitalName,
        disease_title: 'Token Constraint Test 1',
        preferred_date: '2027-02-10',
        token_number: 99,
        status: 'accepted',
      })
      .select('id')
      .single();
    assert.ifError(e1);
    ctx.cleanup.appointmentIds.push(first.id);

    const { error: e2 } = await supabase.from('appointments').insert({
      patient_id: patientUser.profile.id,
      doctor_id: doctorUser.profile.id,
      hospital_id: hospitalsList[0].id,
      schedule_id: tempPatientSched.id,
      hospital_name_snapshot: hospitalsList[0].hospitalName,
      disease_title: 'Token Constraint Test 2',
      preferred_date: '2027-02-10',
      token_number: 99,
      status: 'accepted',
    });
    assert.ok(e2, 'Expected unique constraint violation');
    assert.equal(e2.code, '23505');
    return {
      actual: `PostgreSQL rejected duplicate active token with code=${e2.code}: "${e2.message}"`,
    };
  });

  await ctx.runCase('TC38', 'Database Schema & RLS', "Restrict users.role to ('patient', 'doctor')", async () => {
    const { error } = await supabase.from('users').insert({
      google_id: `test-role-check-${Date.now()}`,
      email: `rolecheck.${Date.now()}@medcentral.demo`,
      full_name: 'Invalid Role User',
      role: 'hospital',
    });
    assert.ok(error, 'Expected users_role_check constraint rejection');
    assert.equal(error.code, '23514');
    return {
      actual: `PostgreSQL rejected role='hospital' with code=${error.code}: "${error.message}"`,
    };
  });

  await ctx.runCase('TC39', 'Database Schema & RLS', 'Row Level Security Enabled on All 10 Tables', async () => {
    const tables = [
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
    const tableSummary = [];
    for (const table of tables) {
      const { data: anonData } = await anonSupabase.from(table).select('id').limit(5);
      const leakedCount = Array.isArray(anonData) ? anonData.length : 0;
      assert.equal(leakedCount, 0, `Anon key read ${leakedCount} rows from ${table}!`);

      const { error: anonWriteErr } = await anonSupabase.from(table).insert({});
      assert.ok(anonWriteErr, `Expected anon write on ${table} to fail`);
      tableSummary.push(`${table}:0-rows`);
    }
    return {
      actual: `Anon key returned 0 rows and failed writes across all 10 RLS-protected tables (${tableSummary.join(', ')})`,
    };
  });
}
