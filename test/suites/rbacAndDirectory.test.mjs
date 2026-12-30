import assert from 'node:assert/strict';
import {
  createTempUnonboardedUser,
  env,
  httpReq,
  supabase,
} from '../helpers/testClient.mjs';

/**
 * Runs TC10-TC13 (RBAC & Security Middleware) and TC14-TC16 (Shared Directory & Slots).
 */
export async function runRbacAndDirectoryTests(ctx, { patientToken, doctorToken, doctorUser }) {
  await ctx.runCase('TC10', 'RBAC & Security Middleware', 'Block Unauthenticated Access to Dashboard APIs', async () => {
    const r = await httpReq('GET', '/api/dashboard/patient');
    assert.equal(r.status, 401);
    assert.equal(r.json?.ok, false);
    assert.equal(r.json?.error?.code, 'UNAUTHORIZED');
    return {
      actual: `HTTP 401 Unauthorized; error.code=${r.json.error.code}, message="${r.json.error.message}"`,
    };
  });

  await ctx.runCase('TC11', 'RBAC & Security Middleware', 'Block User Who Has Not Completed Onboarding', async () => {
    const { token: unonboardedToken } = await createTempUnonboardedUser(ctx);
    const r = await httpReq('GET', '/api/dashboard/hospitals', {
      cookies: { [env.cookieName]: unonboardedToken },
    });
    assert.equal(r.status, 403);
    assert.equal(r.json?.ok, false);
    assert.equal(r.json?.error?.code, 'ONBOARDING_REQUIRED');
    return {
      actual: `HTTP 403 Forbidden; error.code=${r.json.error.code}, message="${r.json.error.message}"`,
    };
  });

  await ctx.runCase('TC12', 'RBAC & Security Middleware', 'Block Patient from Accessing Doctor Routes', async () => {
    const r = await httpReq('GET', '/api/dashboard/doctor', {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 403);
    assert.equal(r.json?.ok, false);
    assert.equal(r.json?.error?.code, 'FORBIDDEN_ROLE');
    return {
      actual: `HTTP 403 Forbidden; error.code=${r.json.error.code}, message="${r.json.error.message}"`,
    };
  });

  await ctx.runCase('TC13', 'RBAC & Security Middleware', 'Block Doctor from Accessing Patient Routes', async () => {
    const r = await httpReq('POST', '/api/dashboard/patient/appointments', {
      cookies: { [env.cookieName]: doctorToken },
      body: {},
    });
    assert.equal(r.status, 403);
    assert.equal(r.json?.ok, false);
    assert.equal(r.json?.error?.code, 'FORBIDDEN_ROLE');
    return {
      actual: `HTTP 403 Forbidden; error.code=${r.json.error.code}, message="${r.json.error.message}"`,
    };
  });

  let hospitalsList = [];
  await ctx.runCase('TC14', 'Shared Directory & Slots', 'List Hospitals for Authenticated Patient/Doctor', async () => {
    const r = await httpReq('GET', '/api/dashboard/hospitals', {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    hospitalsList = r.json.hospitals || [];
    assert.ok(hospitalsList.length >= 4);
    return {
      actual: `HTTP 200 OK; returned ${hospitalsList.length} hospitals`,
    };
  });

  let otherDoctor = null;
  await ctx.runCase('TC15', 'Shared Directory & Slots', 'List Doctors Directory', async () => {
    const r = await httpReq('GET', '/api/dashboard/doctors', {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    const doctors = r.json.doctors || [];
    assert.ok(doctors.length >= 10);
    otherDoctor = doctors.find((d) => d.id !== doctorUser.profile.id);
    assert.ok(otherDoctor, 'Expected another doctor for referral tests');
    return {
      actual: `HTTP 200 OK; returned ${doctors.length} doctors across ${r.json.specializations?.length || 0} specializations`,
    };
  });

  await ctx.runCase('TC16', 'Shared Directory & Slots', 'Search Available Doctor Slots by Filters', async () => {
    const { data: anySched } = await supabase
      .from('doctor_schedules')
      .select('schedule_date')
      .eq('is_active', true)
      .gte('schedule_date', new Date().toISOString().slice(0, 10))
      .order('schedule_date', { ascending: true })
      .limit(1)
      .maybeSingle();
    const targetDate = anySched?.schedule_date || new Date().toISOString().slice(0, 10);

    const r = await httpReq(
      'GET',
      `/api/dashboard/doctors/available?disease=fever&specialization=General%20Medicine&date=${targetDate}&time=10:00`,
      { cookies: { [env.cookieName]: patientToken } }
    );
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(Array.isArray(r.json?.slots));
    return {
      actual: `HTTP 200 OK; date=${r.json.date}, specialization=${r.json.detectedSpecialization}, slots=${r.json.slots.length}`,
    };
  });

  return { hospitalsList, otherDoctor };
}
