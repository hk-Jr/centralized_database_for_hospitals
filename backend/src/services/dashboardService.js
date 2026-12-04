import { getSupabaseClient } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditEvent } from './authService.js';

const AUTHORIZED_VISIT_STATUSES = ['accepted', 'completed'];

function throwIfDashboardDbError(error, contextMessage) {
  if (!error) return;

  if (error.code === '42P01' || error.code === 'PGRST205') {
    throw new AppError(
      'Appointments & medical records tables are not created yet. Run backend/supabase/phase3_appointments.sql in Supabase SQL Editor.',
      503,
      'SCHEMA_NOT_READY',
      error.message
    );
  }

  if (error.code === '23505') {
    throw new AppError(
      'A duplicate record already exists.',
      409,
      'DUPLICATE_RECORD',
      error.message
    );
  }

  throw new AppError(contextMessage, 500, 'DATABASE_ERROR', error.message);
}

async function getActorProfile(supabase, table, ownerColumn, userId, roleLabel) {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq(ownerColumn, userId)
    .maybeSingle();

  throwIfDashboardDbError(error, `Failed to load ${roleLabel} profile.`);

  if (!data) {
    throw new AppError(
      `${roleLabel} profile is incomplete. Please complete onboarding first.`,
      404,
      'PROFILE_NOT_FOUND'
    );
  }

  return data;
}

function resolveHospitalName(doctor, snapshotName = '') {
  return (
    snapshotName ||
    doctor?.hospital?.hospital_name ||
    doctor?.affiliated_hospital_name ||
    'Affiliated Practice'
  );
}

function formatDoctorDirectoryItem(doc) {
  return {
    id: doc.id,
    fullName: doc.user?.full_name || 'Physician',
    avatarUrl: doc.user?.avatar_url || null,
    specialization: doc.specialization,
    hospitalId: doc.hospital_id || null,
    hospitalName: resolveHospitalName(doc),
    hospitalAddress: doc.hospital?.address || null,
    verificationStatus: doc.verification_status,
  };
}

function formatAppointment(row, { includePatient = false } = {}) {
  const formatted = {
    id: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    hospitalId: row.hospital_id || null,
    hospitalName: resolveHospitalName(row.doctor, row.hospital_name_snapshot),
    diseaseTitle: row.disease_title,
    symptoms: row.symptoms || '',
    preferredDate: row.preferred_date,
    preferredTime: row.preferred_time || '',
    status: row.status,
    doctorNotes: row.doctor_notes || '',
    respondedAt: row.responded_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    doctor: row.doctor
      ? {
          id: row.doctor.id,
          fullName: row.doctor.user?.full_name || 'Physician',
          avatarUrl: row.doctor.user?.avatar_url || null,
          specialization: row.doctor.specialization,
          hospitalName: resolveHospitalName(row.doctor, row.hospital_name_snapshot),
          verificationStatus: row.doctor.verification_status,
        }
      : null,
  };

  if (includePatient && row.patient) {
    formatted.patient = {
      id: row.patient.id,
      fullName: row.patient.user?.full_name || 'Patient',
      avatarUrl: row.patient.user?.avatar_url || null,
      email: row.patient.user?.email || '',
      bloodGroup: row.patient.blood_group || '',
      phone: row.patient.phone || '',
      dateOfBirth: row.patient.date_of_birth || '',
      emergencyContact: row.patient.emergency_contact || '',
    };
  }

  return formatted;
}

function formatMedicalRecord(row) {
  return {
    id: row.id,
    appointmentId: row.appointment_id || null,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    hospitalId: row.hospital_id || null,
    hospitalName: resolveHospitalName(row.doctor, row.hospital_name),
    diagnosis: row.diagnosis,
    prescription: row.prescription || '',
    treatmentNotes: row.treatment_notes || '',
    visitedAt: row.visited_at,
    createdAt: row.created_at,
    doctor: row.doctor
      ? {
          id: row.doctor.id,
          fullName: row.doctor.user?.full_name || 'Physician',
          avatarUrl: row.doctor.user?.avatar_url || null,
          specialization: row.doctor.specialization,
        }
      : null,
  };
}

/**
 * Merges clinical records and authorized appointments into one deduplicated cross-hospital timeline.
 */
function buildCrossHospitalTimeline(records, appointments) {
  const recordByAppointmentId = new Map();
  const events = [];

  for (const rec of records) {
    if (rec.appointmentId) {
      recordByAppointmentId.set(rec.appointmentId, rec);
    }

    events.push({
      id: `rec-${rec.id}`,
      recordId: rec.id,
      appointmentId: rec.appointmentId,
      eventType: 'clinical_record',
      status: 'completed',
      hospitalId: rec.hospitalId,
      hospitalName: rec.hospitalName,
      doctorName: rec.doctor?.fullName || 'Physician',
      specialization: rec.doctor?.specialization || '',
      title: rec.diagnosis,
      prescription: rec.prescription,
      notes: rec.treatmentNotes,
      date: rec.visitedAt || rec.createdAt,
    });
  }

  for (const appt of appointments) {
    if (!AUTHORIZED_VISIT_STATUSES.includes(appt.status)) continue;
    if (recordByAppointmentId.has(appt.id)) continue;

    events.push({
      id: `appt-${appt.id}`,
      recordId: null,
      appointmentId: appt.id,
      eventType: 'appointment_visit',
      status: appt.status,
      hospitalId: appt.hospitalId,
      hospitalName: appt.hospitalName,
      doctorName: appt.doctor?.fullName || 'Physician',
      specialization: appt.doctor?.specialization || '',
      title: appt.diseaseTitle,
      prescription: '',
      notes: appt.doctorNotes || appt.symptoms || '',
      date: appt.completedAt || appt.respondedAt || appt.preferredDate || appt.createdAt,
    });
  }

  return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Aggregates distinct hospitals visited across timeline events for quick overview cards.
 */
function buildHospitalsVisitedSummary(timelineEvents) {
  const byHospital = new Map();

  for (const event of timelineEvents) {
    const key = event.hospitalId || event.hospitalName.toLowerCase();
    const existing = byHospital.get(key) || {
      hospitalKey: key,
      hospitalId: event.hospitalId || null,
      hospitalName: event.hospitalName,
      visitCount: 0,
      lastVisitDate: event.date,
      doctorsConsulted: new Set(),
      conditions: new Set(),
    };

    existing.visitCount += 1;
    if (new Date(event.date).getTime() > new Date(existing.lastVisitDate).getTime()) {
      existing.lastVisitDate = event.date;
    }
    if (event.doctorName) existing.doctorsConsulted.add(event.doctorName);
    if (event.title) existing.conditions.add(event.title);

    byHospital.set(key, existing);
  }

  return Array.from(byHospital.values())
    .map((item) => ({
      hospitalKey: item.hospitalKey,
      hospitalId: item.hospitalId,
      hospitalName: item.hospitalName,
      visitCount: item.visitCount,
      lastVisitDate: item.lastVisitDate,
      doctorsConsulted: Array.from(item.doctorsConsulted),
      conditions: Array.from(item.conditions),
    }))
    .sort((a, b) => new Date(b.lastVisitDate).getTime() - new Date(a.lastVisitDate).getTime());
}

/**
 * Lists onboarded doctors and their hospital affiliations (strictly omits patient caseload counts).
 */
export async function listAvailableDoctors() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('doctors')
    .select(
      'id, hospital_id, affiliated_hospital_name, specialization, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name, address)'
    )
    .order('created_at', { ascending: false });

  throwIfDashboardDbError(error, 'Failed to load doctors directory.');
  return (data || []).map(formatDoctorDirectoryItem);
}

/**
 * Loads the signed-in patient's appointments, previous hospitals, and personal treatment timeline.
 */
export async function getPatientDashboardData(userId) {
  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const [apptRes, recordRes] = await Promise.all([
    supabase
      .from('appointments')
      .select(
        'id, patient_id, doctor_id, hospital_id, hospital_name_snapshot, disease_title, symptoms, preferred_date, preferred_time, status, doctor_notes, responded_at, completed_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
      )
      .eq('patient_id', patient.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('medical_records')
      .select(
        'id, appointment_id, patient_id, doctor_id, hospital_id, hospital_name, diagnosis, prescription, treatment_notes, visited_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
      )
      .eq('patient_id', patient.id)
      .order('visited_at', { ascending: false }),
  ]);

  throwIfDashboardDbError(apptRes.error, 'Failed to fetch patient appointments.');
  throwIfDashboardDbError(recordRes.error, 'Failed to fetch patient medical history.');

  const appointments = (apptRes.data || []).map((row) => formatAppointment(row));
  const medicalRecords = (recordRes.data || []).map(formatMedicalRecord);
  const timeline = buildCrossHospitalTimeline(medicalRecords, appointments);
  const previousHospitals = buildHospitalsVisitedSummary(timeline);

  return {
    patientProfile: patient,
    appointments,
    medicalRecords,
    timeline,
    previousHospitals,
    stats: {
      totalAppointments: appointments.length,
      pendingCount: appointments.filter((a) => a.status === 'pending').length,
      acceptedCount: appointments.filter((a) => a.status === 'accepted').length,
      completedCount: appointments.filter((a) => a.status === 'completed').length,
      hospitalsVisitedCount: previousHospitals.length,
    },
  };
}

/**
 * Creates a new pending appointment request from a patient to a selected doctor for a new disease.
 */
export async function createPatientAppointment(userId, payload, reqMeta = {}) {
  const doctorId = (payload?.doctorId || '').trim();
  const diseaseTitle = (payload?.diseaseTitle || '').trim();
  const symptoms = (payload?.symptoms || '').trim();
  const preferredDate = (payload?.preferredDate || '').trim();
  const preferredTime = (payload?.preferredTime || '').trim();

  if (!doctorId || !diseaseTitle || !preferredDate) {
    throw new AppError(
      'Doctor, disease/condition name, and preferred date are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const { data: doctor, error: docErr } = await supabase
    .from('doctors')
    .select(
      'id, hospital_id, affiliated_hospital_name, specialization, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name)'
    )
    .eq('id', doctorId)
    .maybeSingle();

  throwIfDashboardDbError(docErr, 'Failed to look up selected doctor.');

  if (!doctor) {
    throw new AppError('Selected doctor does not exist.', 404, 'DOCTOR_NOT_FOUND');
  }

  // Prevent duplicate active requests for the exact same doctor and disease.
  const { data: activeMatches, error: dupErr } = await supabase
    .from('appointments')
    .select('id, disease_title, status')
    .eq('patient_id', patient.id)
    .eq('doctor_id', doctor.id)
    .in('status', ['pending', 'accepted']);

  throwIfDashboardDbError(dupErr, 'Failed to check existing appointments.');

  const duplicate = (activeMatches || []).find(
    (item) => item.disease_title.trim().toLowerCase() === diseaseTitle.toLowerCase()
  );
  if (duplicate) {
    throw new AppError(
      `You already have a ${duplicate.status} appointment with this doctor for "${diseaseTitle}".`,
      409,
      'DUPLICATE_APPOINTMENT'
    );
  }

  const hospitalNameSnapshot = resolveHospitalName(doctor);

  const { data: created, error: insertErr } = await supabase
    .from('appointments')
    .insert({
      patient_id: patient.id,
      doctor_id: doctor.id,
      hospital_id: doctor.hospital_id || null,
      hospital_name_snapshot: hospitalNameSnapshot,
      disease_title: diseaseTitle,
      symptoms: symptoms || null,
      preferred_date: preferredDate,
      preferred_time: preferredTime || null,
      status: 'pending',
    })
    .select(
      'id, patient_id, doctor_id, hospital_id, hospital_name_snapshot, disease_title, symptoms, preferred_date, preferred_time, status, doctor_notes, responded_at, completed_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
    )
    .single();

  throwIfDashboardDbError(insertErr, 'Failed to create appointment request.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'appointment_requested',
    reqMeta,
    metadata: {
      appointmentId: created.id,
      doctorId: doctor.id,
      hospitalName: hospitalNameSnapshot,
    },
  });

  return formatAppointment(created);
}

/**
 * Cancels a patient's own pending appointment request.
 */
export async function cancelPatientAppointment(userId, appointmentId, reqMeta = {}) {
  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const { data: existing, error: fetchErr } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', appointmentId)
    .eq('patient_id', patient.id)
    .maybeSingle();

  throwIfDashboardDbError(fetchErr, 'Failed to locate appointment.');

  if (!existing) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  if (existing.status !== 'pending') {
    throw new AppError(
      `Only pending appointments can be cancelled (current status: ${existing.status}).`,
      409,
      'INVALID_APPOINTMENT_TRANSITION'
    );
  }

  const { data: updated, error: updateErr } = await supabase
    .from('appointments')
    .update({ status: 'cancelled' })
    .eq('id', existing.id)
    .select('*')
    .single();

  throwIfDashboardDbError(updateErr, 'Failed to cancel appointment.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'appointment_cancelled',
    reqMeta,
    metadata: { appointmentId: existing.id },
  });

  return updated;
}

/**
 * Loads the doctor's pending requests, active appointments, and authorized/treated patient list.
 */
export async function getDoctorDashboardData(userId) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const [hospitalRes, apptRes, recordRes] = await Promise.all([
    doctor.hospital_id
      ? supabase
          .from('hospitals')
          .select('id, hospital_name, address')
          .eq('id', doctor.hospital_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from('appointments')
      .select(
        'id, patient_id, doctor_id, hospital_id, hospital_name_snapshot, disease_title, symptoms, preferred_date, preferred_time, status, doctor_notes, responded_at, completed_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name)), patient:patients(id, date_of_birth, blood_group, phone, emergency_contact, user:users(id, full_name, avatar_url, email))'
      )
      .eq('doctor_id', doctor.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('medical_records')
      .select('id, appointment_id, patient_id, diagnosis, visited_at')
      .eq('doctor_id', doctor.id),
  ]);

  throwIfDashboardDbError(hospitalRes.error, 'Failed to load doctor hospital details.');
  throwIfDashboardDbError(apptRes.error, 'Failed to fetch doctor appointments.');
  throwIfDashboardDbError(recordRes.error, 'Failed to fetch doctor medical records.');

  const allAppointments = (apptRes.data || []).map((row) =>
    formatAppointment(row, { includePatient: true })
  );

  const pendingRequests = allAppointments.filter((a) => a.status === 'pending');
  const acceptedAppointments = allAppointments.filter((a) => a.status === 'accepted');
  const recentHistory = allAppointments.filter((a) =>
    ['completed', 'rejected', 'cancelled'].includes(a.status)
  );

  // Aggregate unique patients this doctor is authorized for (accepted or completed appointments).
  const patientMap = new Map();
  for (const appt of allAppointments) {
    if (!AUTHORIZED_VISIT_STATUSES.includes(appt.status) || !appt.patient) continue;

    const existing = patientMap.get(appt.patientId) || {
      patientId: appt.patientId,
      fullName: appt.patient.fullName,
      avatarUrl: appt.patient.avatarUrl,
      email: appt.patient.email,
      bloodGroup: appt.patient.bloodGroup,
      phone: appt.patient.phone,
      dateOfBirth: appt.patient.dateOfBirth,
      visitCount: 0,
      lastVisitDate: appt.completedAt || appt.preferredDate || appt.createdAt,
      latestDisease: appt.diseaseTitle,
      latestStatus: appt.status,
    };

    existing.visitCount += 1;
    const apptDate = appt.completedAt || appt.preferredDate || appt.createdAt;
    if (new Date(apptDate).getTime() > new Date(existing.lastVisitDate).getTime()) {
      existing.lastVisitDate = apptDate;
      existing.latestDisease = appt.diseaseTitle;
      existing.latestStatus = appt.status;
    }

    patientMap.set(appt.patientId, existing);
  }

  const treatedPatients = Array.from(patientMap.values()).sort(
    (a, b) => new Date(b.lastVisitDate).getTime() - new Date(a.lastVisitDate).getTime()
  );

  const resolvedHospitalName =
    hospitalRes.data?.hospital_name || doctor.affiliated_hospital_name || 'Independent Practice';

  return {
    doctorProfile: {
      ...doctor,
      hospitalName: resolvedHospitalName,
    },
    stats: {
      pendingCount: pendingRequests.length,
      acceptedCount: acceptedAppointments.length,
      completedCount: allAppointments.filter((a) => a.status === 'completed').length,
      treatedPatientsCount: treatedPatients.length,
      recordsWrittenCount: (recordRes.data || []).length,
    },
    pendingRequests,
    acceptedAppointments,
    recentHistory,
    treatedPatients,
  };
}

/**
 * Allows the assigned doctor to accept or reject a pending appointment request.
 */
export async function respondToAppointment(userId, appointmentId, payload, reqMeta = {}) {
  const action = (payload?.action || '').trim().toLowerCase();
  const doctorNotes = (payload?.doctorNotes || '').trim();

  if (!['accept', 'reject'].includes(action)) {
    throw new AppError('Action must be either "accept" or "reject".', 400, 'VALIDATION_ERROR');
  }

  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const { data: existing, error: fetchErr } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', appointmentId)
    .eq('doctor_id', doctor.id)
    .maybeSingle();

  throwIfDashboardDbError(fetchErr, 'Failed to locate appointment request.');

  if (!existing) {
    throw new AppError('Appointment request not found for your profile.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  if (existing.status !== 'pending') {
    throw new AppError(
      `This appointment has already been ${existing.status}.`,
      409,
      'INVALID_APPOINTMENT_TRANSITION'
    );
  }

  const nextStatus = action === 'accept' ? 'accepted' : 'rejected';

  const { data: updated, error: updateErr } = await supabase
    .from('appointments')
    .update({
      status: nextStatus,
      doctor_notes: doctorNotes || null,
      responded_at: new Date().toISOString(),
    })
    .eq('id', existing.id)
    .select(
      'id, patient_id, doctor_id, hospital_id, hospital_name_snapshot, disease_title, symptoms, preferred_date, preferred_time, status, doctor_notes, responded_at, completed_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name)), patient:patients(id, date_of_birth, blood_group, phone, emergency_contact, user:users(id, full_name, avatar_url, email))'
    )
    .single();

  throwIfDashboardDbError(updateErr, 'Failed to update appointment status.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: action === 'accept' ? 'appointment_accepted' : 'appointment_rejected',
    reqMeta,
    metadata: { appointmentId: existing.id, patientId: existing.patient_id },
  });

  return formatAppointment(updated, { includePatient: true });
}

/**
 * Completes an accepted appointment and records the diagnosis/prescription in medical_records.
 */
export async function completeAppointmentWithRecord(userId, appointmentId, payload, reqMeta = {}) {
  const diagnosis = (payload?.diagnosis || '').trim();
  const prescription = (payload?.prescription || '').trim();
  const treatmentNotes = (payload?.treatmentNotes || '').trim();

  if (!diagnosis) {
    throw new AppError('Diagnosis is required to save the medical record.', 400, 'VALIDATION_ERROR');
  }

  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const { data: existing, error: fetchErr } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', appointmentId)
    .eq('doctor_id', doctor.id)
    .maybeSingle();

  throwIfDashboardDbError(fetchErr, 'Failed to locate appointment.');

  if (!existing) {
    throw new AppError('Appointment not found for your profile.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  if (!AUTHORIZED_VISIT_STATUSES.includes(existing.status)) {
    throw new AppError(
      'Only accepted appointments can be completed with a medical record.',
      409,
      'INVALID_APPOINTMENT_TRANSITION'
    );
  }

  const nowIso = new Date().toISOString();

  const { data: savedRecord, error: recErr } = await supabase
    .from('medical_records')
    .upsert(
      {
        appointment_id: existing.id,
        patient_id: existing.patient_id,
        doctor_id: doctor.id,
        hospital_id: existing.hospital_id || doctor.hospital_id || null,
        hospital_name: existing.hospital_name_snapshot,
        diagnosis,
        prescription: prescription || null,
        treatment_notes: treatmentNotes || null,
        visited_at: nowIso,
      },
      { onConflict: 'appointment_id' }
    )
    .select(
      'id, appointment_id, patient_id, doctor_id, hospital_id, hospital_name, diagnosis, prescription, treatment_notes, visited_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
    )
    .single();

  throwIfDashboardDbError(recErr, 'Failed to save clinical record.');

  const { error: apptErr } = await supabase
    .from('appointments')
    .update({
      status: 'completed',
      completed_at: nowIso,
      doctor_notes: treatmentNotes || existing.doctor_notes || null,
    })
    .eq('id', existing.id);

  throwIfDashboardDbError(apptErr, 'Failed to mark appointment as completed.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'medical_record_created',
    reqMeta,
    metadata: {
      appointmentId: existing.id,
      recordId: savedRecord.id,
      patientId: existing.patient_id,
    },
  });

  return formatMedicalRecord(savedRecord);
}

/**
 * Returns a patient's full cross-hospital timeline if and only if the doctor is authorized to treat them.
 */
export async function getDoctorPatientTimeline(userId, patientId) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  // Strict authorization gate: doctor must have an accepted/completed appointment or prior record with this patient.
  const [authApptRes, authRecRes] = await Promise.all([
    supabase
      .from('appointments')
      .select('id')
      .eq('doctor_id', doctor.id)
      .eq('patient_id', patientId)
      .in('status', AUTHORIZED_VISIT_STATUSES)
      .limit(1),
    supabase
      .from('medical_records')
      .select('id')
      .eq('doctor_id', doctor.id)
      .eq('patient_id', patientId)
      .limit(1),
  ]);

  throwIfDashboardDbError(authApptRes.error, 'Failed to verify treatment authorization.');
  throwIfDashboardDbError(authRecRes.error, 'Failed to verify clinical authorization.');

  const isAuthorized =
    (authApptRes.data && authApptRes.data.length > 0) ||
    (authRecRes.data && authRecRes.data.length > 0);

  if (!isAuthorized) {
    throw new AppError(
      'Access denied: you can only view medical timelines for patients you are authorized to treat.',
      403,
      'FORBIDDEN_PATIENT_ACCESS'
    );
  }

  const [patientRes, allApptsRes, allRecordsRes] = await Promise.all([
    supabase
      .from('patients')
      .select(
        'id, date_of_birth, blood_group, phone, emergency_contact, user:users(id, full_name, avatar_url, email)'
      )
      .eq('id', patientId)
      .maybeSingle(),
    supabase
      .from('appointments')
      .select(
        'id, patient_id, doctor_id, hospital_id, hospital_name_snapshot, disease_title, symptoms, preferred_date, preferred_time, status, doctor_notes, responded_at, completed_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, verification_status, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
      )
      .eq('patient_id', patientId)
      .in('status', AUTHORIZED_VISIT_STATUSES)
      .order('created_at', { ascending: false }),
    supabase
      .from('medical_records')
      .select(
        'id, appointment_id, patient_id, doctor_id, hospital_id, hospital_name, diagnosis, prescription, treatment_notes, visited_at, created_at, doctor:doctors(id, specialization, affiliated_hospital_name, user:users(full_name, avatar_url), hospital:hospitals(id, hospital_name))'
      )
      .eq('patient_id', patientId)
      .order('visited_at', { ascending: false }),
  ]);

  throwIfDashboardDbError(patientRes.error, 'Failed to fetch patient profile.');
  throwIfDashboardDbError(allApptsRes.error, 'Failed to fetch patient visit appointments.');
  throwIfDashboardDbError(allRecordsRes.error, 'Failed to fetch patient medical records.');

  if (!patientRes.data) {
    throw new AppError('Patient profile not found.', 404, 'PATIENT_NOT_FOUND');
  }

  const appointments = (allApptsRes.data || []).map((row) => formatAppointment(row));
  const medicalRecords = (allRecordsRes.data || []).map(formatMedicalRecord);
  const timeline = buildCrossHospitalTimeline(medicalRecords, appointments);
  const hospitalsVisited = buildHospitalsVisitedSummary(timeline);

  return {
    patient: {
      id: patientRes.data.id,
      fullName: patientRes.data.user?.full_name || 'Patient',
      avatarUrl: patientRes.data.user?.avatar_url || null,
      email: patientRes.data.user?.email || '',
      dateOfBirth: patientRes.data.date_of_birth || '',
      bloodGroup: patientRes.data.blood_group || '',
      phone: patientRes.data.phone || '',
      emergencyContact: patientRes.data.emergency_contact || '',
    },
    hospitalsVisited,
    timeline,
    totalVisits: timeline.length,
  };
}

/**
 * Loads hospital facility metadata, affiliated doctors, and aggregate appointment counts.
 */
export async function getHospitalDashboardData(userId) {
  const supabase = getSupabaseClient();
  const hospital = await getActorProfile(
    supabase,
    'hospitals',
    'admin_user_id',
    userId,
    'Hospital Admin'
  );

  const [doctorsRes, apptRes] = await Promise.all([
    supabase
      .from('doctors')
      .select(
        'id, specialization, medical_license_number, verification_status, user:users(full_name, email, avatar_url)'
      )
      .eq('hospital_id', hospital.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('appointments')
      .select('id, status')
      .eq('hospital_id', hospital.id),
  ]);

  throwIfDashboardDbError(doctorsRes.error, 'Failed to load affiliated doctors.');
  throwIfDashboardDbError(apptRes.error, 'Failed to load hospital appointment metrics.');

  const doctors = (doctorsRes.data || []).map((doc) => ({
    id: doc.id,
    fullName: doc.user?.full_name || 'Physician',
    email: doc.user?.email || '',
    avatarUrl: doc.user?.avatar_url || null,
    specialization: doc.specialization,
    medicalLicenseNumber: doc.medical_license_number,
    verificationStatus: doc.verification_status,
  }));

  const appts = apptRes.data || [];

  return {
    hospitalProfile: hospital,
    affiliatedDoctors: doctors,
    stats: {
      affiliatedDoctorsCount: doctors.length,
      totalAppointments: appts.length,
      pendingAppointments: appts.filter((a) => a.status === 'pending').length,
      completedAppointments: appts.filter((a) => a.status === 'completed').length,
    },
  };
}
