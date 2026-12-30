import assert from 'node:assert/strict';
import { env, httpReq, supabase } from '../helpers/testClient.mjs';

/**
 * Runs TC17-TC21 (Patient Dashboard) and TC22-TC29 (Doctor Dashboard & Referrals).
 */
export async function runPatientAndDoctorTests(
  ctx,
  { patientUser, patientToken, doctorUser, doctorToken, hospitalsList, otherDoctor }
) {
  await ctx.runCase('TC17', 'Patient Dashboard', 'Load Patient Dashboard Overview', async () => {
    const r = await httpReq('GET', '/api/dashboard/patient', {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.patientProfile);
    assert.ok(Array.isArray(r.json?.appointments));
    assert.ok(Array.isArray(r.json?.timeline));
    return {
      actual: `HTTP 200 OK; patient=${patientUser.fullName}, appointments=${r.json.appointments.length}, medicalRecords=${r.json.medicalRecords.length}, timelineEvents=${r.json.timeline.length}`,
    };
  });

  const { data: tempPatientSched, error: schedErr } = await supabase
    .from('doctor_schedules')
    .insert({
      doctor_id: doctorUser.profile.id,
      hospital_id: hospitalsList[0].id,
      schedule_date: '2027-02-10',
      start_time: '09:00:00',
      end_time: '12:00:00',
      slot_label: 'Test Verification Slot (09:00 - 12:00)',
      max_tokens: 10,
      is_active: true,
    })
    .select('*')
    .single();
  if (schedErr) throw schedErr;
  ctx.cleanup.scheduleIds.push(tempPatientSched.id);

  let createdPatientAppt = null;
  await ctx.runCase('TC18', 'Patient Dashboard', 'Request Token-Wise Appointment', async () => {
    const r = await httpReq('POST', '/api/dashboard/patient/appointments', {
      cookies: { [env.cookieName]: patientToken },
      body: {
        scheduleId: tempPatientSched.id,
        doctorId: doctorUser.profile.id,
        diseaseTitle: 'Automated Test Chest Checkup',
        preferredDate: '2027-02-10',
        symptoms: 'Routine verification',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json?.ok, true);
    assert.equal(r.json?.appointment?.tokenNumber, 1);
    createdPatientAppt = r.json.appointment;
    ctx.cleanup.appointmentIds.push(createdPatientAppt.id);
    return {
      actual: `HTTP 201 Created; tokenNumber=${createdPatientAppt.tokenNumber}, status='${createdPatientAppt.status}'`,
      remarks:
        'API accepts camelCase fields (scheduleId, doctorId, diseaseTitle, preferredDate) and auto-accepts token bookings (status="accepted").',
    };
  });

  await ctx.runCase('TC19', 'Patient Dashboard', 'Cancel Existing Patient Appointment', async () => {
    const r = await httpReq('PATCH', `/api/dashboard/patient/appointments/${createdPatientAppt.id}/cancel`, {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.equal(r.json?.appointment?.status, 'cancelled');
    return {
      actual: `HTTP 200 OK; appointment ${createdPatientAppt.id} status='${r.json.appointment.status}' (token #${r.json.appointment.tokenNumber} freed under partial unique index)`,
    };
  });

  await ctx.runCase('TC20', 'Patient Dashboard', 'List Patient Diagnostic Reports', async () => {
    const r = await httpReq('GET', '/api/dashboard/patient/reports', {
      cookies: { [env.cookieName]: patientToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(Array.isArray(r.json?.reports));
    return {
      actual: `HTTP 200 OK; returned ${r.json.reports.length} patient diagnostic report(s)`,
    };
  });

  await ctx.runCase('TC21', 'Patient Dashboard', 'Upload/Add Patient Diagnostic Report', async () => {
    const r = await httpReq('POST', '/api/dashboard/patient/reports', {
      cookies: { [env.cookieName]: patientToken },
      body: {
        reportTitle: 'Automated Test Lipid Profile',
        hospitalName: hospitalsList[0].hospitalName,
        reportCategory: 'Lab Test',
        testResults: 'Total Cholesterol: 175 mg/dL, LDL: 98 mg/dL',
        findingsSummary: 'Within normal reference range',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.report?.id);
    ctx.cleanup.reportIds.push(r.json.report.id);
    return {
      actual: `HTTP 201 Created; report id=${r.json.report.id}, title='${r.json.report.reportTitle}' saved in patient_reports`,
    };
  });

  await ctx.runCase('TC22', 'Doctor Dashboard & Referrals', 'Load Doctor Dashboard Overview', async () => {
    const r = await httpReq('GET', '/api/dashboard/doctor', {
      cookies: { [env.cookieName]: doctorToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.doctorProfile);
    assert.ok(Array.isArray(r.json?.activeAppointments));
    assert.ok(Array.isArray(r.json?.schedules));
    return {
      actual: `HTTP 200 OK; doctor=${doctorUser.fullName}, activeQueue=${r.json.activeAppointments.length}, schedules=${r.json.schedules.length}`,
    };
  });

  await ctx.runCase('TC23', 'Doctor Dashboard & Referrals', 'List Doctor Schedules (Upcoming & Past)', async () => {
    const upRes = await httpReq('GET', '/api/dashboard/doctor/schedules', {
      cookies: { [env.cookieName]: doctorToken },
    });
    const allRes = await httpReq('GET', '/api/dashboard/doctor/schedules?includePast=true', {
      cookies: { [env.cookieName]: doctorToken },
    });
    assert.equal(upRes.status, 200);
    assert.equal(allRes.status, 200);
    assert.ok(allRes.json.schedules.length >= upRes.json.schedules.length);
    return {
      actual: `HTTP 200 OK; upcoming=${upRes.json.schedules.length}, includePast=true -> ${allRes.json.schedules.length} schedules`,
    };
  });

  let createdDocSched = null;
  await ctx.runCase('TC24', 'Doctor Dashboard & Referrals', 'Create Doctor Visiting Schedule', async () => {
    const r = await httpReq('POST', '/api/dashboard/doctor/schedules', {
      cookies: { [env.cookieName]: doctorToken },
      body: {
        hospitalId: hospitalsList[0].id,
        scheduleDate: '2027-02-15',
        startTime: '15:00',
        endTime: '18:00',
        maxTokens: 15,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json?.ok, true);
    createdDocSched = r.json.schedule;
    ctx.cleanup.scheduleIds.push(createdDocSched.id);
    return {
      actual: `HTTP 201 Created; scheduleId=${createdDocSched.id}, date=${createdDocSched.scheduleDate}, ${createdDocSched.startTime}-${createdDocSched.endTime}, maxTokens=${createdDocSched.maxTokens}`,
    };
  });

  await ctx.runCase('TC25', 'Doctor Dashboard & Referrals', 'Remove Doctor Schedule Window', async () => {
    const r = await httpReq('DELETE', `/api/dashboard/doctor/schedules/${createdDocSched.id}`, {
      cookies: { [env.cookieName]: doctorToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    return {
      actual: `HTTP 200 OK; schedule ${createdDocSched.id} deleted (deleted=${r.json.deleted ?? true})`,
    };
  });

  const bookRes = await httpReq('POST', '/api/dashboard/patient/appointments', {
    cookies: { [env.cookieName]: patientToken },
    body: {
      scheduleId: tempPatientSched.id,
      doctorId: doctorUser.profile.id,
      diseaseTitle: 'Automated Consultation Test',
      preferredDate: '2027-02-10',
      symptoms: 'Verification symptoms',
    },
  });
  assert.equal(bookRes.status, 201);
  const activeApptForDoc = bookRes.json.appointment;
  ctx.cleanup.appointmentIds.push(activeApptForDoc.id);

  await ctx.runCase('TC26', 'Doctor Dashboard & Referrals', 'Complete Appointment & Create Medical Record', async () => {
    const r = await httpReq('POST', `/api/dashboard/doctor/appointments/${activeApptForDoc.id}/complete`, {
      cookies: { [env.cookieName]: doctorToken },
      body: {
        diagnosis: 'Verified Sinus Rhythm (Test Record)',
        prescription: 'Tab. Atorvastatin 10mg OD',
        treatmentNotes: 'Continue regular follow-up',
      },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.record?.id);
    ctx.cleanup.medicalRecordIds.push(r.json.record.id);
    return {
      actual: `HTTP 200 OK; medical_record id=${r.json.record.id} created, appointment ${activeApptForDoc.id} marked completed`,
    };
  });

  const { data: targetSched, error: tsErr } = await supabase
    .from('doctor_schedules')
    .insert({
      doctor_id: otherDoctor.id,
      hospital_id: hospitalsList[1].id,
      schedule_date: '2027-02-20',
      start_time: '10:00:00',
      end_time: '13:00:00',
      slot_label: 'Referral Verification Slot (10:00 - 13:00)',
      max_tokens: 10,
      is_active: true,
    })
    .select('*')
    .single();
  if (tsErr) throw tsErr;
  ctx.cleanup.scheduleIds.push(targetSched.id);

  await ctx.runCase('TC27', 'Doctor Dashboard & Referrals', 'Cross-Hospital / Cross-Specialty Doctor Referral', async () => {
    const r = await httpReq('POST', `/api/dashboard/doctor/appointments/${activeApptForDoc.id}/refer`, {
      cookies: { [env.cookieName]: doctorToken },
      body: {
        toDoctorId: otherDoctor.id,
        scheduleId: targetSched.id,
        reason: 'Cross-hospital specialist evaluation (Test)',
        notes: 'Automated referral verification',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json?.ok, true);
    assert.ok(r.json?.referral?.id);
    assert.ok(r.json?.referredAppointment?.id);
    ctx.cleanup.referralIds.push(r.json.referral.id);
    ctx.cleanup.appointmentIds.push(r.json.referredAppointment.id);
    return {
      actual: `HTTP 201 Created; referral id=${r.json.referral.id} (${r.json.referral.fromHospitalName} -> ${r.json.referral.toHospitalName}), auto-booked token #${r.json.referredAppointment.tokenNumber}`,
    };
  });

  await ctx.runCase('TC28', 'Doctor Dashboard & Referrals', 'View Cross-Hospital Patient Timeline', async () => {
    const r = await httpReq('GET', `/api/dashboard/doctor/patients/${patientUser.profile.id}/timeline`, {
      cookies: { [env.cookieName]: doctorToken },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.ok, true);
    assert.ok(Array.isArray(r.json?.timeline));
    return {
      actual: `HTTP 200 OK; consolidated timeline=${r.json.timeline.length} events, hospitalsVisited=${r.json.hospitalsVisited.length}, referrals=${r.json.referrals.length}, reports=${r.json.reports.length}`,
    };
  });

  await ctx.runCase('TC29', 'Doctor Dashboard & Referrals', 'List & Add Diagnostic Reports as Doctor', async () => {
    const listRes = await httpReq('GET', '/api/dashboard/doctor/reports', {
      cookies: { [env.cookieName]: doctorToken },
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json?.ok, true);

    const postRes = await httpReq('POST', '/api/dashboard/doctor/reports', {
      cookies: { [env.cookieName]: doctorToken },
      body: {
        patientId: patientUser.profile.id,
        appointmentId: activeApptForDoc.id,
        reportTitle: 'Automated ECG Verification Report',
        reportCategory: 'Cardiac Screening',
        testResults: 'Normal Sinus Rhythm, HR 72 bpm',
        findingsSummary: 'No ischemic changes',
      },
    });
    assert.equal(postRes.status, 201);
    assert.equal(postRes.json?.ok, true);
    ctx.cleanup.reportIds.push(postRes.json.report.id);
    return {
      actual: `GET -> 200 (${listRes.json.reports.length} authorized reports); POST -> 201 Created report id=${postRes.json.report.id}`,
    };
  });

  return { tempPatientSched };
}
