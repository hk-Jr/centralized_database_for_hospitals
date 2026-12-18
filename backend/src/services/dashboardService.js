import { getSupabaseClient } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditEvent } from './authService.js';

export const AUTHORIZED_VISIT_STATUSES = ['accepted', 'completed'];

export const CORE_SPECIALIZATIONS = [
  'Cardiology',
  'Dermatology',
  'General Medicine',
  'Orthopedics',
  'Psychiatry',
];

const SPECIALIZATION_KEYWORDS = [
  {
    specialization: 'Cardiology',
    keywords: [
      'heart',
      'chest',
      'cardiac',
      'cardio',
      'bp',
      'hypertension',
      'palpitation',
      'angina',
      'arrhythmia',
      'cholesterol',
      'blood pressure',
    ],
  },
  {
    specialization: 'Dermatology',
    keywords: [
      'skin',
      'rash',
      'acne',
      'eczema',
      'allergy',
      'allergic',
      'allergies',
      'fungal',
      'itch',
      'hives',
      'psoriasis',
      'dermatitis',
    ],
  },
  {
    specialization: 'Psychiatry',
    keywords: [
      'anxiety',
      'anxious',
      'depression',
      'depressed',
      'stress',
      'sleep',
      'insomnia',
      'mental',
      'panic',
      'mood',
      'psych',
      'ocd',
      'ptsd',
      'phobia',
    ],
  },
  {
    specialization: 'Orthopedics',
    keywords: [
      'bone',
      'joint',
      'knee',
      'back',
      'fracture',
      'spine',
      'arthritis',
      'sprain',
      'shoulder',
      'ankle',
      'ligament',
      'ortho',
    ],
  },
  {
    specialization: 'General Medicine',
    keywords: [
      'fever',
      'cold',
      'cough',
      'headache',
      'diabetes',
      'thyroid',
      'stomach',
      'fatigue',
      'checkup',
      'check-up',
      'check up',
      'flu',
      'viral',
      'migraine',
      'weakness',
    ],
  },
];

const MAX_TOKEN_ASSIGN_RETRIES = 5;

export function throwIfDashboardDbError(error, contextMessage) {
  if (!error) return;

  if (error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703') {
    throw new AppError(
      'Centralized DBMS tables or columns are not ready yet. Run backend/supabase/phase4_centralized_rearch.sql in Supabase SQL Editor.',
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

  if (error.code === '22P02' || error.code === '23503') {
    throw new AppError(
      'Invalid identifier or missing referenced record.',
      400,
      'VALIDATION_ERROR',
      error.message
    );
  }

  throw new AppError(contextMessage, 500, 'DATABASE_ERROR', error.message);
}

export function getTodayIsoDate() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function isValidIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseTimeString(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match12 = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    let hours = Number(match12[1]);
    const minutes = Number(match12[2]);
    const seconds = Number(match12[3] || '0');
    const meridiem = match12[4].toUpperCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null;
    }

    if (meridiem === 'AM' && hours === 12) hours = 0;
    if (meridiem === 'PM' && hours !== 12) hours += 12;

    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    return {
      hhmm: `${hh}:${mm}`,
      hhmmss: `${hh}:${mm}:${ss}`,
      minutes: hours * 60 + minutes,
    };
  }

  const match24 = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (match24) {
    const hours = Number(match24[1]);
    const minutes = Number(match24[2]);
    const seconds = Number(match24[3] || '0');

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null;
    }

    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    return {
      hhmm: `${hh}:${mm}`,
      hhmmss: `${hh}:${mm}:${ss}`,
      minutes: hours * 60 + minutes,
    };
  }

  return null;
}

export function formatTimeHHMM(raw) {
  const parsed = parseTimeString(raw);
  return parsed ? parsed.hhmm : '';
}

export function formatDisplayTime(raw) {
  const parsed = parseTimeString(raw);
  if (!parsed) return raw ? String(raw) : '';
  const [hStr, mStr] = parsed.hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr} ${suffix}`;
}

export function formatTimeWindowLabel(startTime, endTime) {
  return `${formatDisplayTime(startTime)} - ${formatDisplayTime(endTime)}`;
}

function formatTimestampHHMM(timestamp) {
  if (!timestamp) return '';
  const dt = new Date(timestamp);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

function buildAppointmentEventTimestamp(appt) {
  if (appt.preferredDate && appt.appointmentTime) {
    const parsed = parseTimeString(appt.appointmentTime);
    if (parsed) {
      return `${appt.preferredDate}T${parsed.hhmmss}`;
    }
  }
  return appt.completedAt || appt.respondedAt || appt.preferredDate || appt.createdAt;
}

export function inferSpecializationFromDisease(diseaseText) {
  const normalized = (diseaseText || '').trim().toLowerCase();
  if (!normalized) return null;

  for (const entry of SPECIALIZATION_KEYWORDS) {
    for (const kw of entry.keywords) {
      if (kw === 'bp') {
        if (/\bbp\b/i.test(normalized)) return entry.specialization;
      } else if (normalized.includes(kw)) {
        return entry.specialization;
      }
    }
  }

  return null;
}

function resolveSpecializationFilter({ disease, specialization }) {
  const explicit = (specialization || '').trim();
  const lowered = explicit.toLowerCase();
  if (explicit && !['all', 'auto', 'auto-detect'].includes(lowered)) {
    const canonical = CORE_SPECIALIZATIONS.find((s) => s.toLowerCase() === lowered);
    return canonical || explicit;
  }
  return inferSpecializationFromDisease(disease);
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

export function resolveHospitalName(doctor, snapshotName = '', hospital = null) {
  return (
    snapshotName ||
    hospital?.hospital_name ||
    doctor?.hospital?.hospital_name ||
    doctor?.affiliated_hospital_name ||
    'Centralized Care Facility'
  );
}

export async function loadHospitalsMap(supabase) {
  const { data, error } = await supabase
    .from('hospitals')
    .select('id, hospital_name, registration_number, address, contact_phone, verification_status, created_at')
    .order('hospital_name', { ascending: true });

  throwIfDashboardDbError(error, 'Failed to load hospitals.');

  const rows = data || [];
  const map = new Map();
  for (const row of rows) {
    map.set(row.id, row);
  }
  return { hospitalsMap: map, hospitalsList: rows };
}

export async function loadDoctorsMap(supabase, doctorIds = null) {
  let query = supabase
    .from('doctors')
    .select(
      'id, user_id, hospital_id, affiliated_hospital_name, medical_license_number, specialization, verification_status, created_at, user:users(id, full_name, avatar_url, email), hospital:hospitals(id, hospital_name, address, contact_phone)'
    );

  if (Array.isArray(doctorIds)) {
    const uniqueIds = Array.from(new Set(doctorIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { doctorsMap: new Map(), doctorsList: [] };
    }
    query = query.in('id', uniqueIds);
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  throwIfDashboardDbError(error, 'Failed to load doctors.');

  const rows = data || [];
  const map = new Map();
  for (const row of rows) {
    map.set(row.id, row);
  }
  return { doctorsMap: map, doctorsList: rows };
}

export async function loadPatientsMap(supabase, patientIds = null) {
  let query = supabase
    .from('patients')
    .select(
      'id, user_id, date_of_birth, blood_group, phone, emergency_contact, created_at, user:users(id, full_name, avatar_url, email)'
    );

  if (Array.isArray(patientIds)) {
    const uniqueIds = Array.from(new Set(patientIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { patientsMap: new Map(), patientsList: [] };
    }
    query = query.in('id', uniqueIds);
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  throwIfDashboardDbError(error, 'Failed to load patients.');

  const rows = data || [];
  const map = new Map();
  for (const row of rows) {
    map.set(row.id, row);
  }
  return { patientsMap: map, patientsList: rows };
}

export function formatHospitalItem(row) {
  return {
    id: row.id,
    hospitalName: row.hospital_name,
    registrationNumber: row.registration_number,
    address: row.address || '',
    contactPhone: row.contact_phone || '',
    verificationStatus: row.verification_status,
  };
}

export function formatDoctorDirectoryItem(doc) {
  return {
    id: doc.id,
    fullName: doc.user?.full_name || 'Physician',
    email: doc.user?.email || '',
    avatarUrl: doc.user?.avatar_url || null,
    specialization: doc.specialization,
    medicalLicenseNumber: doc.medical_license_number,
    hospitalId: doc.hospital_id || null,
    hospitalName: resolveHospitalName(doc),
    hospitalAddress: doc.hospital?.address || null,
    verificationStatus: doc.verification_status,
  };
}

export function formatScheduleRow(row, hospitalsMap, bookingStatsMap = new Map()) {
  const hospital = row.hospital_id ? hospitalsMap.get(row.hospital_id) : null;
  const stats = bookingStatsMap.get(row.id) || { bookedCount: 0, maxToken: 0 };
  const maxTokens = Number(row.max_tokens) || 30;
  const bookedCount = stats.bookedCount || 0;

  return {
    id: row.id,
    scheduleId: row.id,
    doctorId: row.doctor_id,
    hospitalId: row.hospital_id,
    hospitalName: hospital?.hospital_name || 'Hospital Facility',
    hospitalAddress: hospital?.address || '',
    scheduleDate: row.schedule_date,
    startTime: formatTimeHHMM(row.start_time),
    endTime: formatTimeHHMM(row.end_time),
    slotLabel: row.slot_label || formatTimeWindowLabel(row.start_time, row.end_time),
    maxTokens,
    bookedCount,
    nextTokenNumber: (stats.maxToken || 0) + 1,
    spotsRemaining: Math.max(0, maxTokens - bookedCount),
    isActive: Boolean(row.is_active),
  };
}

export function formatPatientSummary(patient) {
  if (!patient) return null;
  return {
    id: patient.id,
    fullName: patient.user?.full_name || 'Patient',
    avatarUrl: patient.user?.avatar_url || null,
    email: patient.user?.email || '',
    bloodGroup: patient.blood_group || '',
    phone: patient.phone || '',
    dateOfBirth: patient.date_of_birth || '',
    emergencyContact: patient.emergency_contact || '',
  };
}

export function formatAppointmentRow(
  row,
  { doctorsMap = new Map(), hospitalsMap = new Map(), patientsMap = new Map(), includePatient = false } = {}
) {
  const doc = row.doctor_id ? doctorsMap.get(row.doctor_id) : null;
  const refDoc = row.referred_by_doctor_id ? doctorsMap.get(row.referred_by_doctor_id) : null;
  const hospital = row.hospital_id ? hospitalsMap.get(row.hospital_id) : null;
  const patient = row.patient_id ? patientsMap.get(row.patient_id) : null;

  const hospitalName = resolveHospitalName(doc, row.hospital_name_snapshot, hospital);
  const appointmentTime = formatTimeHHMM(row.appointment_time);

  const formatted = {
    id: row.id,
    appointmentId: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    hospitalId: row.hospital_id || doc?.hospital_id || null,
    hospitalName,
    scheduleId: row.schedule_id || null,
    tokenNumber: row.token_number ?? null,
    diseaseTitle: row.disease_title,
    symptoms: row.symptoms || '',
    preferredDate: row.preferred_date,
    appointmentTime,
    preferredTime: row.preferred_time || appointmentTime || '',
    status: row.status,
    doctorNotes: row.doctor_notes || '',
    referredByDoctorId: row.referred_by_doctor_id || null,
    referredByDoctorName: refDoc ? refDoc.user?.full_name || 'Physician' : null,
    referredByDoctor: refDoc
      ? {
          id: refDoc.id,
          fullName: refDoc.user?.full_name || 'Physician',
          specialization: refDoc.specialization,
        }
      : null,
    referralId: row.referral_id || null,
    respondedAt: row.responded_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    doctor: doc
      ? {
          id: doc.id,
          fullName: doc.user?.full_name || 'Physician',
          avatarUrl: doc.user?.avatar_url || null,
          specialization: doc.specialization,
          hospitalName,
          verificationStatus: doc.verification_status,
        }
      : null,
  };

  if (includePatient && patient) {
    formatted.patient = formatPatientSummary(patient);
  }

  return formatted;
}

export function formatMedicalRecordRow(row, { doctorsMap = new Map(), hospitalsMap = new Map() } = {}) {
  const doc = row.doctor_id ? doctorsMap.get(row.doctor_id) : null;
  const hospital = row.hospital_id ? hospitalsMap.get(row.hospital_id) : null;

  return {
    id: row.id,
    appointmentId: row.appointment_id || null,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    hospitalId: row.hospital_id || null,
    hospitalName: resolveHospitalName(doc, row.hospital_name, hospital),
    diagnosis: row.diagnosis,
    prescription: row.prescription || '',
    treatmentNotes: row.treatment_notes || '',
    visitedAt: row.visited_at,
    createdAt: row.created_at,
    doctor: doc
      ? {
          id: doc.id,
          fullName: doc.user?.full_name || 'Physician',
          avatarUrl: doc.user?.avatar_url || null,
          specialization: doc.specialization,
        }
      : null,
  };
}

export function formatReferralRow(
  row,
  { doctorsMap = new Map(), hospitalsMap = new Map(), appointmentsMap = new Map() } = {}
) {
  const fromDoc = row.from_doctor_id ? doctorsMap.get(row.from_doctor_id) : null;
  const toDoc = row.to_doctor_id ? doctorsMap.get(row.to_doctor_id) : null;
  const fromHosp = row.from_hospital_id ? hospitalsMap.get(row.from_hospital_id) : null;
  const toHosp = row.to_hospital_id ? hospitalsMap.get(row.to_hospital_id) : null;
  const refAppt = row.referred_appointment_id ? appointmentsMap.get(row.referred_appointment_id) : null;

  return {
    id: row.id,
    patientId: row.patient_id,
    fromDoctorId: row.from_doctor_id,
    toDoctorId: row.to_doctor_id,
    fromDoctorName: fromDoc?.user?.full_name || 'Referring Physician',
    fromDoctorSpecialization: fromDoc?.specialization || '',
    toDoctorName: toDoc?.user?.full_name || 'Receiving Specialist',
    toDoctorSpecialization: toDoc?.specialization || row.target_specialization,
    sourceAppointmentId: row.source_appointment_id || null,
    referredAppointmentId: row.referred_appointment_id || null,
    fromHospitalId: row.from_hospital_id || null,
    toHospitalId: row.to_hospital_id || null,
    fromHospitalName: row.from_hospital_name || fromHosp?.hospital_name || 'Hospital Facility',
    toHospitalName: row.to_hospital_name || toHosp?.hospital_name || 'Hospital Facility',
    targetSpecialization: row.target_specialization,
    reason: row.reason,
    notes: row.notes || '',
    referredAt: row.referred_at,
    referredAppointmentTokenNumber: refAppt?.token_number ?? null,
    referredAppointmentDate: refAppt?.preferred_date || null,
    referredAppointmentTime: refAppt ? formatTimeHHMM(refAppt.appointment_time) || refAppt.preferred_time || '' : '',
    createdAt: row.created_at,
  };
}

export function formatReportRow(
  row,
  { doctorsMap = new Map(), hospitalsMap = new Map(), patientsMap = new Map() } = {}
) {
  const doc = row.doctor_id ? doctorsMap.get(row.doctor_id) : null;
  const hospital = row.hospital_id ? hospitalsMap.get(row.hospital_id) : null;
  const patient = row.patient_id ? patientsMap.get(row.patient_id) : null;

  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: patient?.user?.full_name || undefined,
    patientBloodGroup: patient?.blood_group || undefined,
    doctorId: row.doctor_id || null,
    doctorName: doc ? doc.user?.full_name || 'Physician' : null,
    doctorSpecialization: doc?.specialization || null,
    hospitalId: row.hospital_id || null,
    hospitalName: row.hospital_name || hospital?.hospital_name || 'Diagnostic Center',
    appointmentId: row.appointment_id || null,
    reportTitle: row.report_title,
    reportCategory: row.report_category || 'Lab Test',
    testResults: row.test_results,
    findingsSummary: row.findings_summary || '',
    reportUrl: row.report_url || '',
    testedAt: row.tested_at,
    createdAt: row.created_at,
  };
}

/**
 * Merges clinical records, authorized appointments, and referrals into one cross-hospital timeline.
 */
export function buildCrossHospitalTimeline(records, appointments, referrals = []) {
  const recordByAppointmentId = new Map();
  const appointmentById = new Map();
  const events = [];

  for (const appt of appointments) {
    appointmentById.set(appt.id, appt);
  }

  for (const rec of records) {
    if (rec.appointmentId) {
      recordByAppointmentId.set(rec.appointmentId, rec);
    }
    const linkedAppt = rec.appointmentId ? appointmentById.get(rec.appointmentId) : null;

    events.push({
      id: `rec-${rec.id}`,
      recordId: rec.id,
      appointmentId: rec.appointmentId,
      eventType: 'clinical_record',
      status: 'completed',
      hospitalId: rec.hospitalId,
      hospitalName: rec.hospitalName,
      doctorId: rec.doctorId,
      doctorName: rec.doctor?.fullName || 'Physician',
      specialization: rec.doctor?.specialization || '',
      title: rec.diagnosis,
      prescription: rec.prescription,
      tablets: rec.prescription,
      notes: rec.treatmentNotes,
      tokenNumber: linkedAppt?.tokenNumber ?? null,
      appointmentTime: linkedAppt?.appointmentTime || linkedAppt?.preferredTime || null,
      referredByDoctorName: linkedAppt?.referredByDoctorName || null,
      date: rec.visitedAt || rec.createdAt,
      time: linkedAppt?.appointmentTime || formatTimestampHHMM(rec.visitedAt),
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
      doctorId: appt.doctorId,
      doctorName: appt.doctor?.fullName || 'Physician',
      specialization: appt.doctor?.specialization || '',
      title: appt.diseaseTitle,
      prescription: '',
      tablets: '',
      notes: appt.doctorNotes || appt.symptoms || '',
      tokenNumber: appt.tokenNumber ?? null,
      appointmentTime: appt.appointmentTime || appt.preferredTime || null,
      referredByDoctorName: appt.referredByDoctorName || null,
      date: buildAppointmentEventTimestamp(appt),
      time: appt.appointmentTime || appt.preferredTime || '',
    });
  }

  for (const ref of referrals) {
    events.push({
      id: `ref-${ref.id}`,
      referralId: ref.id,
      sourceAppointmentId: ref.sourceAppointmentId,
      referredAppointmentId: ref.referredAppointmentId,
      eventType: 'referral',
      status: 'referred',
      hospitalId: ref.toHospitalId || ref.fromHospitalId,
      hospitalName: ref.toHospitalName,
      fromHospitalName: ref.fromHospitalName,
      toHospitalName: ref.toHospitalName,
      doctorId: ref.fromDoctorId,
      doctorName: ref.fromDoctorName,
      fromDoctorName: ref.fromDoctorName,
      fromDoctorSpecialization: ref.fromDoctorSpecialization,
      toDoctorName: ref.toDoctorName,
      toDoctorSpecialization: ref.toDoctorSpecialization,
      specialization: ref.targetSpecialization,
      title: `Referred to ${ref.toDoctorName} (${ref.targetSpecialization})`,
      prescription: '',
      tablets: '',
      notes: [ref.reason, ref.notes].filter(Boolean).join(' — '),
      reason: ref.reason,
      tokenNumber: ref.referredAppointmentTokenNumber ?? null,
      appointmentTime: ref.referredAppointmentTime || null,
      date: ref.referredAt || ref.createdAt,
      time: ref.referredAppointmentTime || formatTimestampHHMM(ref.referredAt),
    });
  }

  return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Aggregates distinct hospitals visited across clinical records and appointments.
 */
export function buildHospitalsVisitedSummary(timelineEvents, hospitalsMap = new Map()) {
  const byHospital = new Map();

  for (const event of timelineEvents) {
    if (event.eventType === 'referral') continue;

    const key = event.hospitalId || event.hospitalName.toLowerCase();
    const hospObj = event.hospitalId ? hospitalsMap.get(event.hospitalId) : null;
    const existing = byHospital.get(key) || {
      hospitalKey: key,
      hospitalId: event.hospitalId || null,
      hospitalName: event.hospitalName,
      hospitalAddress: hospObj?.address || '',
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
      hospitalAddress: item.hospitalAddress,
      visitCount: item.visitCount,
      lastVisitDate: item.lastVisitDate,
      doctorsConsulted: Array.from(item.doctorsConsulted),
      conditions: Array.from(item.conditions),
    }))
    .sort((a, b) => new Date(b.lastVisitDate).getTime() - new Date(a.lastVisitDate).getTime());
}

async function computeScheduleBookingStats(supabase, scheduleIds) {
  const map = new Map();
  const uniqueIds = Array.from(new Set((scheduleIds || []).filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  const { data, error } = await supabase
    .from('appointments')
    .select('schedule_id, token_number, status')
    .in('schedule_id', uniqueIds)
    .neq('status', 'cancelled');

  throwIfDashboardDbError(error, 'Failed to load schedule token counts.');

  for (const row of data || []) {
    const current = map.get(row.schedule_id) || { bookedCount: 0, maxToken: 0 };
    current.bookedCount += 1;
    current.maxToken = Math.max(current.maxToken, Number(row.token_number) || 0);
    map.set(row.schedule_id, current);
  }

  return map;
}

/**
 * Assigns the next sequential token number on a schedule and inserts an auto-accepted appointment.
 * Retries on partial unique index (schedule_id, token_number) conflicts under concurrent bookings.
 */
async function assignTokenAndInsertAppointment(
  supabase,
  {
    patientId,
    schedule,
    hospitalNameSnapshot,
    diseaseTitle,
    symptoms = '',
    appointmentTime,
    preferredTime,
    referredByDoctorId = null,
    referralId = null,
  }
) {
  const maxTokens = Number(schedule.max_tokens) || 30;
  const normalizedApptTime = parseTimeString(appointmentTime)?.hhmmss || schedule.start_time;
  const resolvedPreferredTime =
    (preferredTime || '').trim() ||
    schedule.slot_label ||
    formatTimeWindowLabel(schedule.start_time, schedule.end_time);

  for (let attempt = 0; attempt < MAX_TOKEN_ASSIGN_RETRIES; attempt += 1) {
    const { data: activeRows, error: countErr } = await supabase
      .from('appointments')
      .select('id, token_number')
      .eq('schedule_id', schedule.id)
      .neq('status', 'cancelled');

    throwIfDashboardDbError(countErr, 'Failed to compute next token number.');

    const rows = activeRows || [];
    if (rows.length >= maxTokens) {
      throw new AppError(
        `This schedule window (${formatTimeWindowLabel(schedule.start_time, schedule.end_time)}) has reached its capacity of ${maxTokens} tokens.`,
        409,
        'SCHEDULE_FULL'
      );
    }

    const maxExistingToken = rows.reduce(
      (max, item) => Math.max(max, Number(item.token_number) || 0),
      0
    );
    const nextTokenNumber = maxExistingToken + 1;
    const nowIso = new Date().toISOString();

    const { data: created, error: insertErr } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientId,
        doctor_id: schedule.doctor_id,
        hospital_id: schedule.hospital_id,
        hospital_name_snapshot: hospitalNameSnapshot,
        schedule_id: schedule.id,
        token_number: nextTokenNumber,
        disease_title: diseaseTitle,
        symptoms: symptoms || null,
        preferred_date: schedule.schedule_date,
        appointment_time: normalizedApptTime,
        preferred_time: resolvedPreferredTime,
        status: 'accepted',
        responded_at: nowIso,
        referred_by_doctor_id: referredByDoctorId,
        referral_id: referralId,
      })
      .select('*')
      .single();

    if (insertErr) {
      if (insertErr.code === '23505') {
        continue;
      }
      throwIfDashboardDbError(insertErr, 'Failed to create token-numbered appointment.');
    }

    return created;
  }

  throw new AppError(
    'Unable to assign a sequential token due to concurrent bookings. Please try again.',
    409,
    'TOKEN_CONTENTION'
  );
}

/**
 * Checks whether a doctor is authorized to view or log records/reports for a given patient.
 */
async function checkDoctorPatientAccess(supabase, doctorId, patientId) {
  const [apptRes, recRes, refFromRes, refToRes] = await Promise.all([
    supabase
      .from('appointments')
      .select('id')
      .eq('doctor_id', doctorId)
      .eq('patient_id', patientId)
      .in('status', AUTHORIZED_VISIT_STATUSES)
      .limit(1),
    supabase
      .from('medical_records')
      .select('id')
      .eq('doctor_id', doctorId)
      .eq('patient_id', patientId)
      .limit(1),
    supabase
      .from('referrals')
      .select('id')
      .eq('from_doctor_id', doctorId)
      .eq('patient_id', patientId)
      .limit(1),
    supabase
      .from('referrals')
      .select('id')
      .eq('to_doctor_id', doctorId)
      .eq('patient_id', patientId)
      .limit(1),
  ]);

  throwIfDashboardDbError(apptRes.error, 'Failed to verify appointment authorization.');
  throwIfDashboardDbError(recRes.error, 'Failed to verify medical record authorization.');
  throwIfDashboardDbError(refFromRes.error, 'Failed to verify referral authorization.');
  throwIfDashboardDbError(refToRes.error, 'Failed to verify referral authorization.');

  return Boolean(
    (apptRes.data && apptRes.data.length > 0) ||
      (recRes.data && recRes.data.length > 0) ||
      (refFromRes.data && refFromRes.data.length > 0) ||
      (refToRes.data && refToRes.data.length > 0)
  );
}

async function getAuthorizedPatientIdsForDoctor(supabase, doctorId) {
  const [apptRes, recRes, refFromRes, refToRes] = await Promise.all([
    supabase
      .from('appointments')
      .select('patient_id')
      .eq('doctor_id', doctorId)
      .in('status', AUTHORIZED_VISIT_STATUSES),
    supabase.from('medical_records').select('patient_id').eq('doctor_id', doctorId),
    supabase.from('referrals').select('patient_id').eq('from_doctor_id', doctorId),
    supabase.from('referrals').select('patient_id').eq('to_doctor_id', doctorId),
  ]);

  throwIfDashboardDbError(apptRes.error, 'Failed to fetch doctor appointments.');
  throwIfDashboardDbError(recRes.error, 'Failed to fetch doctor medical records.');
  throwIfDashboardDbError(refFromRes.error, 'Failed to fetch doctor referrals.');
  throwIfDashboardDbError(refToRes.error, 'Failed to fetch received referrals.');

  const ids = new Set();
  for (const row of [
    ...(apptRes.data || []),
    ...(recRes.data || []),
    ...(refFromRes.data || []),
    ...(refToRes.data || []),
  ]) {
    if (row.patient_id) ids.add(row.patient_id);
  }
  return Array.from(ids);
}

/**
 * Loads a patient's full cross-hospital timeline, medical records, referrals, and test reports.
 * Shared between authorized doctors and Central Admin.
 */
export async function loadPatientCrossHospitalHistory(supabase, patientId) {
  const [patientRes, apptRes, recordRes, referralRes, reportRes, doctorsLookup, hospitalsLookup] =
    await Promise.all([
      supabase
        .from('patients')
        .select(
          'id, user_id, date_of_birth, blood_group, phone, emergency_contact, user:users(id, full_name, avatar_url, email)'
        )
        .eq('id', patientId)
        .maybeSingle(),
      supabase
        .from('appointments')
        .select('*')
        .eq('patient_id', patientId)
        .order('preferred_date', { ascending: false })
        .order('token_number', { ascending: true }),
      supabase
        .from('medical_records')
        .select('*')
        .eq('patient_id', patientId)
        .order('visited_at', { ascending: false }),
      supabase
        .from('referrals')
        .select('*')
        .eq('patient_id', patientId)
        .order('referred_at', { ascending: false }),
      supabase
        .from('patient_reports')
        .select('*')
        .eq('patient_id', patientId)
        .order('tested_at', { ascending: false }),
      loadDoctorsMap(supabase),
      loadHospitalsMap(supabase),
    ]);

  throwIfDashboardDbError(patientRes.error, 'Failed to fetch patient profile.');
  throwIfDashboardDbError(apptRes.error, 'Failed to fetch patient appointments.');
  throwIfDashboardDbError(recordRes.error, 'Failed to fetch patient medical records.');
  throwIfDashboardDbError(referralRes.error, 'Failed to fetch patient referrals.');
  throwIfDashboardDbError(reportRes.error, 'Failed to fetch patient reports.');

  if (!patientRes.data) {
    throw new AppError('Patient profile not found.', 404, 'PATIENT_NOT_FOUND');
  }

  const { doctorsMap } = doctorsLookup;
  const { hospitalsMap } = hospitalsLookup;

  const rawAppointments = apptRes.data || [];
  const appointmentsMap = new Map();
  for (const row of rawAppointments) {
    appointmentsMap.set(row.id, row);
  }

  const appointments = rawAppointments.map((row) =>
    formatAppointmentRow(row, { doctorsMap, hospitalsMap })
  );
  const authorizedAppointments = appointments.filter((a) =>
    AUTHORIZED_VISIT_STATUSES.includes(a.status)
  );
  const medicalRecords = (recordRes.data || []).map((row) =>
    formatMedicalRecordRow(row, { doctorsMap, hospitalsMap })
  );
  const referrals = (referralRes.data || []).map((row) =>
    formatReferralRow(row, { doctorsMap, hospitalsMap, appointmentsMap })
  );
  const reports = (reportRes.data || []).map((row) =>
    formatReportRow(row, { doctorsMap, hospitalsMap })
  );

  const timeline = buildCrossHospitalTimeline(medicalRecords, authorizedAppointments, referrals);
  const hospitalsVisited = buildHospitalsVisitedSummary(timeline, hospitalsMap);

  return {
    patient: formatPatientSummary(patientRes.data),
    hospitalsVisited,
    timeline,
    appointments,
    medicalRecords,
    referrals,
    reports,
    totalVisits: timeline.length,
  };
}

/**
 * Lists all registered hospitals in the centralized DBMS.
 */
export async function listHospitalsDirectory() {
  const supabase = getSupabaseClient();
  const { hospitalsList } = await loadHospitalsMap(supabase);
  return hospitalsList.map(formatHospitalItem);
}

/**
 * Lists all onboarded doctors and canonical specializations.
 */
export async function listAvailableDoctors() {
  const supabase = getSupabaseClient();
  const { doctorsList } = await loadDoctorsMap(supabase);
  const doctors = doctorsList.map(formatDoctorDirectoryItem);

  const specializations = Array.from(
    new Set([
      ...CORE_SPECIALIZATIONS,
      ...doctors.map((d) => d.specialization).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b));

  return { doctors, specializations };
}

/**
 * Finds available scheduled doctor slots matching disease keywords (or explicit specialization),
 * date, and optional time window, including real-time bookedCount and nextTokenNumber.
 */
export async function findAvailableDoctorSlots({
  disease = '',
  specialization = '',
  date = '',
  time = '',
} = {}) {
  const targetDate = (date || '').trim() || getTodayIsoDate();
  if (!isValidIsoDate(targetDate)) {
    throw new AppError('Invalid date format. Expected YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
  }

  const rawTime = (time || '').trim();
  let targetTimeMinutes = null;
  if (rawTime && !['all', 'any'].includes(rawTime.toLowerCase())) {
    const parsedTime = parseTimeString(rawTime);
    if (!parsedTime) {
      throw new AppError('Invalid time format. Expected HH:MM (e.g. 08:30).', 400, 'VALIDATION_ERROR');
    }
    targetTimeMinutes = parsedTime.minutes;
  }

  const detectedSpecialization = resolveSpecializationFilter({ disease, specialization });
  const supabase = getSupabaseClient();

  const [schedulesRes, doctorsLookup, hospitalsLookup] = await Promise.all([
    supabase
      .from('doctor_schedules')
      .select('*')
      .eq('is_active', true)
      .eq('schedule_date', targetDate)
      .order('start_time', { ascending: true }),
    loadDoctorsMap(supabase),
    loadHospitalsMap(supabase),
  ]);

  throwIfDashboardDbError(schedulesRes.error, 'Failed to query doctor schedules.');

  const { doctorsMap, doctorsList } = doctorsLookup;
  const { hospitalsMap } = hospitalsLookup;

  const specializations = Array.from(
    new Set([
      ...CORE_SPECIALIZATIONS,
      ...doctorsList.map((d) => d.specialization).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const matchingSchedules = (schedulesRes.data || []).filter((sched) => {
    const doc = doctorsMap.get(sched.doctor_id);
    if (!doc) return false;

    if (
      detectedSpecialization &&
      (doc.specialization || '').toLowerCase() !== detectedSpecialization.toLowerCase()
    ) {
      return false;
    }

    if (targetTimeMinutes !== null) {
      const startParsed = parseTimeString(sched.start_time);
      const endParsed = parseTimeString(sched.end_time);
      if (!startParsed || !endParsed) return false;
      if (targetTimeMinutes < startParsed.minutes || targetTimeMinutes >= endParsed.minutes) {
        return false;
      }
    }

    return true;
  });

  const bookingStatsMap = await computeScheduleBookingStats(
    supabase,
    matchingSchedules.map((s) => s.id)
  );

  const slots = matchingSchedules
    .map((sched) => {
      const doc = doctorsMap.get(sched.doctor_id);
      const hosp = hospitalsMap.get(sched.hospital_id);
      const stats = bookingStatsMap.get(sched.id) || { bookedCount: 0, maxToken: 0 };
      const maxTokens = Number(sched.max_tokens) || 30;
      const bookedCount = stats.bookedCount || 0;
      const nextTokenNumber = (stats.maxToken || 0) + 1;

      return {
        scheduleId: sched.id,
        doctorId: doc.id,
        fullName: doc.user?.full_name || 'Physician',
        avatarUrl: doc.user?.avatar_url || null,
        specialization: doc.specialization,
        hospitalId: hosp?.id || sched.hospital_id,
        hospitalName: hosp?.hospital_name || resolveHospitalName(doc),
        hospitalAddress: hosp?.address || null,
        scheduleDate: sched.schedule_date,
        startTime: formatTimeHHMM(sched.start_time),
        endTime: formatTimeHHMM(sched.end_time),
        slotLabel: sched.slot_label || formatTimeWindowLabel(sched.start_time, sched.end_time),
        bookedCount,
        nextTokenNumber,
        maxTokens,
        spotsRemaining: Math.max(0, maxTokens - bookedCount),
      };
    })
    .sort((a, b) => {
      if ((a.spotsRemaining > 0) !== (b.spotsRemaining > 0)) {
        return a.spotsRemaining > 0 ? -1 : 1;
      }
      const timeCmp = a.startTime.localeCompare(b.startTime);
      if (timeCmp !== 0) return timeCmp;
      return a.nextTokenNumber - b.nextTokenNumber;
    });

  return {
    date: targetDate,
    detectedSpecialization,
    specializations,
    slots,
  };
}

/**
 * Loads the signed-in patient's appointments, records, referrals, reports, and cross-hospital timeline.
 */
export async function getPatientDashboardData(userId) {
  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const history = await loadPatientCrossHospitalHistory(supabase, patient.id);

  return {
    patientProfile: patient,
    appointments: history.appointments,
    medicalRecords: history.medicalRecords,
    referrals: history.referrals,
    reports: history.reports,
    timeline: history.timeline,
    previousHospitals: history.hospitalsVisited,
    stats: {
      totalAppointments: history.appointments.length,
      pendingCount: history.appointments.filter((a) => a.status === 'pending').length,
      acceptedCount: history.appointments.filter((a) => a.status === 'accepted').length,
      completedCount: history.appointments.filter((a) => a.status === 'completed').length,
      hospitalsVisitedCount: history.hospitalsVisited.length,
      referralsCount: history.referrals.length,
      reportsCount: history.reports.length,
    },
  };
}

/**
 * Books an appointment against an active doctor_schedules slot, auto-accepts it,
 * and assigns a sequential token number.
 */
export async function createPatientAppointment(userId, payload, reqMeta = {}) {
  const scheduleId = (payload?.scheduleId || '').trim();
  const doctorId = (payload?.doctorId || '').trim();
  const diseaseTitle = (payload?.diseaseTitle || '').trim();
  const symptoms = (payload?.symptoms || '').trim();
  const preferredDate = (payload?.preferredDate || '').trim();
  const rawAppointmentTime = (payload?.appointmentTime || '').trim();
  const preferredTime = (payload?.preferredTime || '').trim();

  if (!scheduleId || !diseaseTitle) {
    throw new AppError(
      'Schedule slot and disease/condition name are required to book an appointment.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const { data: schedule, error: schedErr } = await supabase
    .from('doctor_schedules')
    .select('*')
    .eq('id', scheduleId)
    .maybeSingle();

  throwIfDashboardDbError(schedErr, 'Failed to look up selected schedule slot.');

  if (!schedule) {
    throw new AppError('Selected doctor schedule slot does not exist.', 404, 'SCHEDULE_NOT_FOUND');
  }

  if (!schedule.is_active) {
    throw new AppError(
      'This schedule slot is no longer active. Please pick another available slot.',
      409,
      'SCHEDULE_INACTIVE'
    );
  }

  if (doctorId && schedule.doctor_id !== doctorId) {
    throw new AppError('Selected schedule slot does not belong to the chosen doctor.', 400, 'VALIDATION_ERROR');
  }

  if (preferredDate && schedule.schedule_date !== preferredDate) {
    throw new AppError(
      `Selected date (${preferredDate}) does not match the schedule date (${schedule.schedule_date}).`,
      400,
      'VALIDATION_ERROR'
    );
  }

  const candidateTimeStr =
    rawAppointmentTime || (parseTimeString(preferredTime) ? preferredTime : '');
  let normalizedApptTime = schedule.start_time;

  if (candidateTimeStr) {
    const parsedTime = parseTimeString(candidateTimeStr);
    if (!parsedTime) {
      throw new AppError(
        'Invalid appointment time format. Expected HH:MM (e.g. 09:30).',
        400,
        'VALIDATION_ERROR'
      );
    }

    const startParsed = parseTimeString(schedule.start_time);
    const endParsed = parseTimeString(schedule.end_time);
    if (parsedTime.minutes < startParsed.minutes || parsedTime.minutes >= endParsed.minutes) {
      throw new AppError(
        `Appointment time ${parsedTime.hhmm} is outside the doctor's schedule window (${startParsed.hhmm} - ${endParsed.hhmm}).`,
        400,
        'TIME_OUTSIDE_SCHEDULE'
      );
    }

    normalizedApptTime = parsedTime.hhmmss;
  }

  // Prevent accidental duplicate active bookings on the exact same schedule & condition.
  const { data: existingMatches, error: dupErr } = await supabase
    .from('appointments')
    .select('id, disease_title, status')
    .eq('patient_id', patient.id)
    .eq('schedule_id', schedule.id)
    .in('status', ['pending', 'accepted']);

  throwIfDashboardDbError(dupErr, 'Failed to check existing appointments.');

  const duplicate = (existingMatches || []).find(
    (item) => item.disease_title.trim().toLowerCase() === diseaseTitle.toLowerCase()
  );
  if (duplicate) {
    throw new AppError(
      `You already have an active appointment in this slot for "${diseaseTitle}".`,
      409,
      'DUPLICATE_APPOINTMENT'
    );
  }

  const [{ doctorsMap }, { hospitalsMap }] = await Promise.all([
    loadDoctorsMap(supabase, [schedule.doctor_id]),
    loadHospitalsMap(supabase),
  ]);

  const doctor = doctorsMap.get(schedule.doctor_id) || null;
  const hospital = hospitalsMap.get(schedule.hospital_id) || null;
  const hospitalNameSnapshot = resolveHospitalName(doctor, '', hospital);

  const created = await assignTokenAndInsertAppointment(supabase, {
    patientId: patient.id,
    schedule,
    hospitalNameSnapshot,
    diseaseTitle,
    symptoms,
    appointmentTime: normalizedApptTime,
    preferredTime,
  });

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'appointment_booked',
    reqMeta,
    metadata: {
      appointmentId: created.id,
      scheduleId: schedule.id,
      tokenNumber: created.token_number,
      doctorId: schedule.doctor_id,
      hospitalName: hospitalNameSnapshot,
    },
  });

  return formatAppointmentRow(created, { doctorsMap, hospitalsMap });
}

/**
 * Cancels a patient's accepted or pending appointment if it has not been completed.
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

  if (!['pending', 'accepted'].includes(existing.status)) {
    throw new AppError(
      `Only pending or accepted appointments can be cancelled (current status: ${existing.status}).`,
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

  const [{ doctorsMap }, { hospitalsMap }] = await Promise.all([
    loadDoctorsMap(supabase, [updated.doctor_id, updated.referred_by_doctor_id]),
    loadHospitalsMap(supabase),
  ]);

  return formatAppointmentRow(updated, { doctorsMap, hospitalsMap });
}

/**
 * Lists diagnostic & clinical test reports for the signed-in patient.
 */
export async function listPatientReports(userId) {
  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const [reportRes, doctorsLookup, hospitalsLookup] = await Promise.all([
    supabase
      .from('patient_reports')
      .select('*')
      .eq('patient_id', patient.id)
      .order('tested_at', { ascending: false }),
    loadDoctorsMap(supabase),
    loadHospitalsMap(supabase),
  ]);

  throwIfDashboardDbError(reportRes.error, 'Failed to load patient reports.');

  return (reportRes.data || []).map((row) =>
    formatReportRow(row, {
      doctorsMap: doctorsLookup.doctorsMap,
      hospitalsMap: hospitalsLookup.hospitalsMap,
    })
  );
}

/**
 * Allows a patient to log an external or historical diagnostic test report into their record.
 */
export async function createPatientReport(userId, payload, reqMeta = {}) {
  const reportTitle = (payload?.reportTitle || '').trim();
  const reportCategory = (payload?.reportCategory || '').trim() || 'Lab Test';
  const testResults = (payload?.testResults || '').trim();
  const findingsSummary = (payload?.findingsSummary || '').trim();
  const reportUrl = (payload?.reportUrl || '').trim();
  const hospitalId = (payload?.hospitalId || '').trim() || null;
  const appointmentId = (payload?.appointmentId || '').trim() || null;
  const doctorId = (payload?.doctorId || '').trim() || null;
  const rawTestedAt = (payload?.testedAt || '').trim();

  if (!reportTitle || !testResults) {
    throw new AppError(
      'Report title and test results are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  let testedAtIso = new Date().toISOString();
  if (rawTestedAt) {
    const dt = new Date(rawTestedAt);
    if (Number.isNaN(dt.getTime())) {
      throw new AppError('Invalid testedAt date/time value.', 400, 'VALIDATION_ERROR');
    }
    testedAtIso = dt.toISOString();
  }

  const supabase = getSupabaseClient();
  const patient = await getActorProfile(supabase, 'patients', 'user_id', userId, 'Patient');

  const [{ hospitalsMap }, { doctorsMap }] = await Promise.all([
    loadHospitalsMap(supabase),
    doctorId ? loadDoctorsMap(supabase, [doctorId]) : Promise.resolve({ doctorsMap: new Map() }),
  ]);

  if (appointmentId) {
    const { data: appt, error: apptErr } = await supabase
      .from('appointments')
      .select('id')
      .eq('id', appointmentId)
      .eq('patient_id', patient.id)
      .maybeSingle();

    throwIfDashboardDbError(apptErr, 'Failed to verify linked appointment.');
    if (!appt) {
      throw new AppError('Linked appointment not found for your profile.', 404, 'APPOINTMENT_NOT_FOUND');
    }
  }

  const matchedHospital = hospitalId ? hospitalsMap.get(hospitalId) : null;
  const hospitalName =
    (payload?.hospitalName || '').trim() ||
    matchedHospital?.hospital_name ||
    'External Diagnostic Center';

  const { data: created, error: insertErr } = await supabase
    .from('patient_reports')
    .insert({
      patient_id: patient.id,
      doctor_id: doctorId && doctorsMap.has(doctorId) ? doctorId : null,
      hospital_id: matchedHospital ? matchedHospital.id : null,
      appointment_id: appointmentId,
      hospital_name: hospitalName,
      report_title: reportTitle,
      report_category: reportCategory,
      test_results: testResults,
      findings_summary: findingsSummary || null,
      report_url: reportUrl || null,
      tested_at: testedAtIso,
    })
    .select('*')
    .single();

  throwIfDashboardDbError(insertErr, 'Failed to save diagnostic report.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'patient_report_added',
    reqMeta,
    metadata: { reportId: created.id, reportTitle },
  });

  return formatReportRow(created, { doctorsMap, hospitalsMap });
}

/**
 * Lists the signed-in doctor's active schedules (today and upcoming by default).
 */
export async function listDoctorSchedules(userId, { includePast = false } = {}) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  let query = supabase
    .from('doctor_schedules')
    .select('*')
    .eq('doctor_id', doctor.id)
    .eq('is_active', true);

  if (!includePast) {
    query = query.gte('schedule_date', getTodayIsoDate());
  }

  const [{ data: schedules, error: schedErr }, { hospitalsMap }] = await Promise.all([
    query.order('schedule_date', { ascending: true }).order('start_time', { ascending: true }),
    loadHospitalsMap(supabase),
  ]);

  throwIfDashboardDbError(schedErr, 'Failed to load doctor schedules.');

  const bookingStatsMap = await computeScheduleBookingStats(
    supabase,
    (schedules || []).map((s) => s.id)
  );

  return (schedules || []).map((row) => formatScheduleRow(row, hospitalsMap, bookingStatsMap));
}

/**
 * Creates a new schedule window for a doctor at a chosen hospital while preventing
 * overlapping time slots across all hospitals on the same date.
 */
export async function createDoctorSchedule(userId, payload, reqMeta = {}) {
  const hospitalId = (payload?.hospitalId || '').trim();
  const scheduleDate = (payload?.scheduleDate || '').trim();
  const rawStartTime = (payload?.startTime || '').trim();
  const rawEndTime = (payload?.endTime || '').trim();
  const customSlotLabel = (payload?.slotLabel || '').trim();
  const parsedMaxTokens =
    payload?.maxTokens !== undefined && payload?.maxTokens !== ''
      ? Number(payload.maxTokens)
      : 30;

  if (!hospitalId || !scheduleDate || !rawStartTime || !rawEndTime) {
    throw new AppError(
      'Hospital, schedule date, start time, and end time are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!isValidIsoDate(scheduleDate)) {
    throw new AppError('Invalid scheduleDate format. Expected YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
  }

  const startParsed = parseTimeString(rawStartTime);
  const endParsed = parseTimeString(rawEndTime);
  if (!startParsed || !endParsed) {
    throw new AppError('Invalid startTime or endTime format. Expected HH:MM.', 400, 'VALIDATION_ERROR');
  }

  if (endParsed.minutes <= startParsed.minutes) {
    throw new AppError('End time must be strictly after start time.', 400, 'VALIDATION_ERROR');
  }

  if (!Number.isInteger(parsedMaxTokens) || parsedMaxTokens < 1 || parsedMaxTokens > 200) {
    throw new AppError('maxTokens must be an integer between 1 and 200.', 400, 'VALIDATION_ERROR');
  }

  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const [{ hospitalsMap }, existingRes] = await Promise.all([
    loadHospitalsMap(supabase),
    supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctor.id)
      .eq('schedule_date', scheduleDate)
      .eq('is_active', true),
  ]);

  throwIfDashboardDbError(existingRes.error, 'Failed to check existing doctor schedules.');

  const hospital = hospitalsMap.get(hospitalId);
  if (!hospital) {
    throw new AppError('Selected hospital was not found.', 404, 'HOSPITAL_NOT_FOUND');
  }

  for (const existing of existingRes.data || []) {
    const exStart = parseTimeString(existing.start_time);
    const exEnd = parseTimeString(existing.end_time);
    if (!exStart || !exEnd) continue;

    if (startParsed.minutes < exEnd.minutes && endParsed.minutes > exStart.minutes) {
      const conflictHospital = hospitalsMap.get(existing.hospital_id)?.hospital_name || 'another hospital';
      throw new AppError(
        `Schedule overlaps with your existing slot at ${conflictHospital} (${exStart.hhmm} - ${exEnd.hhmm}) on ${scheduleDate}. You cannot be scheduled at two locations simultaneously.`,
        409,
        'SCHEDULE_OVERLAP'
      );
    }
  }

  const slotLabel = customSlotLabel || formatTimeWindowLabel(startParsed.hhmmss, endParsed.hhmmss);

  const { data: created, error: insertErr } = await supabase
    .from('doctor_schedules')
    .insert({
      doctor_id: doctor.id,
      hospital_id: hospital.id,
      schedule_date: scheduleDate,
      start_time: startParsed.hhmmss,
      end_time: endParsed.hhmmss,
      slot_label: slotLabel,
      max_tokens: parsedMaxTokens,
      is_active: true,
    })
    .select('*')
    .single();

  throwIfDashboardDbError(insertErr, 'Failed to create doctor schedule.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'doctor_schedule_created',
    reqMeta,
    metadata: {
      scheduleId: created.id,
      hospitalId: hospital.id,
      scheduleDate,
      slotLabel,
    },
  });

  return formatScheduleRow(created, hospitalsMap, new Map());
}

/**
 * Deletes an unbooked schedule or deactivates a schedule that already has appointments.
 */
export async function deleteDoctorSchedule(userId, scheduleId, reqMeta = {}) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const { data: existing, error: fetchErr } = await supabase
    .from('doctor_schedules')
    .select('*')
    .eq('id', scheduleId)
    .eq('doctor_id', doctor.id)
    .maybeSingle();

  throwIfDashboardDbError(fetchErr, 'Failed to look up schedule.');

  if (!existing) {
    throw new AppError('Schedule not found for your profile.', 404, 'SCHEDULE_NOT_FOUND');
  }

  const { data: linkedAppts, error: apptErr } = await supabase
    .from('appointments')
    .select('id')
    .eq('schedule_id', existing.id)
    .limit(1);

  throwIfDashboardDbError(apptErr, 'Failed to check schedule bookings.');

  let outcome;
  if (!linkedAppts || linkedAppts.length === 0) {
    const { error: delErr } = await supabase
      .from('doctor_schedules')
      .delete()
      .eq('id', existing.id);
    throwIfDashboardDbError(delErr, 'Failed to delete schedule.');
    outcome = { deleted: true, deactivated: false, scheduleId: existing.id };
  } else {
    const { error: updErr } = await supabase
      .from('doctor_schedules')
      .update({ is_active: false })
      .eq('id', existing.id);
    throwIfDashboardDbError(updErr, 'Failed to deactivate schedule.');
    outcome = { deleted: false, deactivated: true, scheduleId: existing.id };
  }

  await recordAuditEvent(supabase, {
    userId,
    eventType: outcome.deleted ? 'doctor_schedule_deleted' : 'doctor_schedule_deactivated',
    reqMeta,
    metadata: { scheduleId: existing.id },
  });

  return outcome;
}

/**
 * Loads the doctor's full workspace: active token queue, schedules, history,
 * authorized patients, reports, and referrals made.
 */
export async function getDoctorDashboardData(userId) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const todayIso = getTodayIsoDate();

  const [
    userRes,
    hospitalsLookup,
    doctorsLookup,
    schedulesRes,
    apptRes,
    recordRes,
    referralsMadeRes,
    referralsReceivedRes,
  ] = await Promise.all([
    supabase.from('users').select('id, full_name, avatar_url, email').eq('id', userId).maybeSingle(),
    loadHospitalsMap(supabase),
    loadDoctorsMap(supabase),
    supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctor.id)
      .eq('is_active', true)
      .gte('schedule_date', todayIso)
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true }),
    supabase
      .from('appointments')
      .select('*')
      .eq('doctor_id', doctor.id)
      .order('preferred_date', { ascending: true })
      .order('token_number', { ascending: true }),
    supabase
      .from('medical_records')
      .select('id, appointment_id, patient_id, diagnosis, visited_at')
      .eq('doctor_id', doctor.id),
    supabase
      .from('referrals')
      .select('*')
      .eq('from_doctor_id', doctor.id)
      .order('referred_at', { ascending: false }),
    supabase
      .from('referrals')
      .select('*')
      .eq('to_doctor_id', doctor.id)
      .order('referred_at', { ascending: false }),
  ]);

  throwIfDashboardDbError(userRes.error, 'Failed to load doctor account details.');
  throwIfDashboardDbError(schedulesRes.error, 'Failed to load doctor schedules.');
  throwIfDashboardDbError(apptRes.error, 'Failed to fetch doctor appointments.');
  throwIfDashboardDbError(recordRes.error, 'Failed to fetch doctor medical records.');
  throwIfDashboardDbError(referralsMadeRes.error, 'Failed to fetch outgoing referrals.');
  throwIfDashboardDbError(referralsReceivedRes.error, 'Failed to fetch incoming referrals.');

  const { hospitalsMap, hospitalsList } = hospitalsLookup;
  const { doctorsMap } = doctorsLookup;

  const rawAppointments = apptRes.data || [];
  const rawReferralsMade = referralsMadeRes.data || [];
  const rawReferralsReceived = referralsReceivedRes.data || [];

  const authorizedPatientIds = Array.from(
    new Set([
      ...rawAppointments
        .filter((a) => AUTHORIZED_VISIT_STATUSES.includes(a.status))
        .map((a) => a.patient_id),
      ...(recordRes.data || []).map((r) => r.patient_id),
      ...rawReferralsMade.map((r) => r.patient_id),
      ...rawReferralsReceived.map((r) => r.patient_id),
    ].filter(Boolean))
  );

  const referredApptIds = Array.from(
    new Set(
      [...rawReferralsMade, ...rawReferralsReceived]
        .map((r) => r.referred_appointment_id)
        .filter(Boolean)
    )
  );

  const [patientsLookup, bookingStatsMap, reportsRes, referredApptsRes] = await Promise.all([
    loadPatientsMap(supabase, authorizedPatientIds),
    computeScheduleBookingStats(
      supabase,
      (schedulesRes.data || []).map((s) => s.id)
    ),
    authorizedPatientIds.length > 0
      ? supabase
          .from('patient_reports')
          .select('*')
          .in('patient_id', authorizedPatientIds)
          .order('tested_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    referredApptIds.length > 0
      ? supabase
          .from('appointments')
          .select('id, token_number, preferred_date, appointment_time, preferred_time')
          .in('id', referredApptIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  throwIfDashboardDbError(reportsRes.error, 'Failed to load patient reports.');
  throwIfDashboardDbError(referredApptsRes.error, 'Failed to load referred appointment details.');

  const { patientsMap } = patientsLookup;
  const referredApptsMap = new Map();
  for (const row of referredApptsRes.data || []) {
    referredApptsMap.set(row.id, row);
  }

  const allAppointments = rawAppointments.map((row) =>
    formatAppointmentRow(row, {
      doctorsMap,
      hospitalsMap,
      patientsMap,
      includePatient: true,
    })
  );

  const activeAppointments = allAppointments
    .filter((a) => a.status === 'accepted')
    .sort((a, b) => {
      const dateCmp = String(a.preferredDate || '').localeCompare(String(b.preferredDate || ''));
      if (dateCmp !== 0) return dateCmp;
      const tokA = a.tokenNumber ?? Number.MAX_SAFE_INTEGER;
      const tokB = b.tokenNumber ?? Number.MAX_SAFE_INTEGER;
      if (tokA !== tokB) return tokA - tokB;
      return String(a.appointmentTime || '').localeCompare(String(b.appointmentTime || ''));
    });

  const completedHistory = allAppointments
    .filter((a) => ['completed', 'rejected', 'cancelled'].includes(a.status))
    .sort((a, b) => {
      const dateA = new Date(a.completedAt || a.preferredDate || a.createdAt).getTime();
      const dateB = new Date(b.completedAt || b.preferredDate || b.createdAt).getTime();
      return dateB - dateA;
    });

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

  for (const pid of authorizedPatientIds) {
    if (patientMap.has(pid)) continue;
    const p = patientsMap.get(pid);
    if (!p) continue;
    patientMap.set(pid, {
      patientId: p.id,
      fullName: p.user?.full_name || 'Patient',
      avatarUrl: p.user?.avatar_url || null,
      email: p.user?.email || '',
      bloodGroup: p.blood_group || '',
      phone: p.phone || '',
      dateOfBirth: p.date_of_birth || '',
      visitCount: 0,
      lastVisitDate: p.created_at,
      latestDisease: 'Referred Consultation',
      latestStatus: 'referred',
    });
  }

  const treatedPatients = Array.from(patientMap.values()).sort(
    (a, b) => new Date(b.lastVisitDate).getTime() - new Date(a.lastVisitDate).getTime()
  );

  const schedules = (schedulesRes.data || []).map((row) =>
    formatScheduleRow(row, hospitalsMap, bookingStatsMap)
  );
  const reports = (reportsRes.data || []).map((row) =>
    formatReportRow(row, { doctorsMap, hospitalsMap, patientsMap })
  );
  const referralsMade = rawReferralsMade.map((row) =>
    formatReferralRow(row, {
      doctorsMap,
      hospitalsMap,
      appointmentsMap: referredApptsMap,
    })
  );

  const doctorHospital = doctor.hospital_id ? hospitalsMap.get(doctor.hospital_id) : null;
  const resolvedHospitalName =
    doctorHospital?.hospital_name || doctor.affiliated_hospital_name || 'Multi-Hospital Network';

  return {
    doctorProfile: {
      ...doctor,
      fullName: userRes.data?.full_name || 'Physician',
      avatarUrl: userRes.data?.avatar_url || null,
      email: userRes.data?.email || '',
      hospitalName: resolvedHospitalName,
    },
    hospitals: hospitalsList.map(formatHospitalItem),
    schedules,
    activeAppointments,
    completedHistory,
    treatedPatients,
    reports,
    referralsMade,
    stats: {
      acceptedCount: activeAppointments.length,
      completedCount: allAppointments.filter((a) => a.status === 'completed').length,
      treatedPatientsCount: treatedPatients.length,
      schedulesCount: schedules.length,
      referralsMadeCount: referralsMade.length,
      reportsCount: reports.length,
      recordsWrittenCount: (recordRes.data || []).length,
    },
  };
}

/**
 * Completes an accepted appointment and records diagnosis, prescription/tablets, and treatment notes.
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
    .select('*')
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

  const [{ doctorsMap }, { hospitalsMap }] = await Promise.all([
    loadDoctorsMap(supabase, [doctor.id]),
    loadHospitalsMap(supabase),
  ]);

  return formatMedicalRecordRow(savedRecord, { doctorsMap, hospitalsMap });
}

/**
 * Refers a patient from a doctor's appointment to another specialist, auto-booking
 * an accepted token-numbered appointment on the target doctor's schedule and creating a referral log.
 */
export async function referAppointmentToDoctor(userId, appointmentId, payload, reqMeta = {}) {
  const toDoctorId = (payload?.toDoctorId || '').trim();
  const requestedScheduleId = (payload?.scheduleId || '').trim();
  const reason = (payload?.reason || '').trim();
  const notes = (payload?.notes || '').trim();
  const rawAppointmentTime = (payload?.appointmentTime || '').trim();

  if (!toDoctorId || !reason) {
    throw new AppError(
      'Target specialist (toDoctorId) and referral reason are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const supabase = getSupabaseClient();
  const fromDoctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  if (toDoctorId === fromDoctor.id) {
    throw new AppError('Please choose another specialist when creating a referral.', 400, 'VALIDATION_ERROR');
  }

  const { data: sourceAppointment, error: apptErr } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', appointmentId)
    .eq('doctor_id', fromDoctor.id)
    .maybeSingle();

  throwIfDashboardDbError(apptErr, 'Failed to locate source appointment.');

  if (!sourceAppointment) {
    throw new AppError('Source appointment not found for your profile.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  if (!AUTHORIZED_VISIT_STATUSES.includes(sourceAppointment.status)) {
    throw new AppError(
      `Only accepted or completed appointments can generate referrals (current status: ${sourceAppointment.status}).`,
      409,
      'INVALID_APPOINTMENT_TRANSITION'
    );
  }

  const [{ doctorsMap }, { hospitalsMap }] = await Promise.all([
    loadDoctorsMap(supabase, [fromDoctor.id, toDoctorId]),
    loadHospitalsMap(supabase),
  ]);

  const toDoctor = doctorsMap.get(toDoctorId);
  if (!toDoctor) {
    throw new AppError('Target specialist doctor does not exist.', 404, 'DOCTOR_NOT_FOUND');
  }

  let targetSchedule = null;

  if (requestedScheduleId) {
    const { data: sched, error: schedErr } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('id', requestedScheduleId)
      .maybeSingle();

    throwIfDashboardDbError(schedErr, 'Failed to verify target schedule.');

    if (!sched) {
      throw new AppError('Target doctor schedule not found.', 404, 'SCHEDULE_NOT_FOUND');
    }
    if (!sched.is_active) {
      throw new AppError('Target doctor schedule is no longer active.', 409, 'SCHEDULE_INACTIVE');
    }
    if (sched.doctor_id !== toDoctor.id) {
      throw new AppError('Selected schedule does not belong to the target specialist.', 400, 'VALIDATION_ERROR');
    }
    targetSchedule = sched;
  } else {
    const { data: candidateSchedules, error: candErr } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', toDoctor.id)
      .eq('is_active', true)
      .gte('schedule_date', getTodayIsoDate())
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true });

    throwIfDashboardDbError(candErr, 'Failed to find upcoming schedules for target doctor.');

    const candidates = candidateSchedules || [];
    const statsMap = await computeScheduleBookingStats(
      supabase,
      candidates.map((c) => c.id)
    );

    targetSchedule =
      candidates.find((c) => {
        const booked = statsMap.get(c.id)?.bookedCount || 0;
        return booked < (Number(c.max_tokens) || 30);
      }) || null;

    if (!targetSchedule) {
      throw new AppError(
        `No upcoming active schedule with open capacity was found for ${toDoctor.user?.full_name || 'the target specialist'}.`,
        409,
        'NO_AVAILABLE_SCHEDULE'
      );
    }
  }

  let normalizedApptTime = targetSchedule.start_time;
  if (rawAppointmentTime) {
    const parsedTime = parseTimeString(rawAppointmentTime);
    if (!parsedTime) {
      throw new AppError('Invalid appointmentTime format. Expected HH:MM.', 400, 'VALIDATION_ERROR');
    }
    const startParsed = parseTimeString(targetSchedule.start_time);
    const endParsed = parseTimeString(targetSchedule.end_time);
    if (parsedTime.minutes < startParsed.minutes || parsedTime.minutes >= endParsed.minutes) {
      throw new AppError(
        `Requested referral time ${parsedTime.hhmm} is outside the target schedule (${startParsed.hhmm} - ${endParsed.hhmm}).`,
        400,
        'TIME_OUTSIDE_SCHEDULE'
      );
    }
    normalizedApptTime = parsedTime.hhmmss;
  }

  const fromDoctorLoaded = doctorsMap.get(fromDoctor.id) || fromDoctor;
  const fromHospitalName = resolveHospitalName(
    fromDoctorLoaded,
    sourceAppointment.hospital_name_snapshot,
    sourceAppointment.hospital_id ? hospitalsMap.get(sourceAppointment.hospital_id) : null
  );
  const targetHospital = hospitalsMap.get(targetSchedule.hospital_id) || null;
  const toHospitalName = resolveHospitalName(toDoctor, '', targetHospital);

  const referredApptRaw = await assignTokenAndInsertAppointment(supabase, {
    patientId: sourceAppointment.patient_id,
    schedule: targetSchedule,
    hospitalNameSnapshot: toHospitalName,
    diseaseTitle: `${sourceAppointment.disease_title} (Referred: ${toDoctor.specialization})`,
    symptoms: [reason, notes].filter(Boolean).join(' — '),
    appointmentTime: normalizedApptTime,
    preferredTime:
      targetSchedule.slot_label ||
      formatTimeWindowLabel(targetSchedule.start_time, targetSchedule.end_time),
    referredByDoctorId: fromDoctor.id,
  });

  const nowIso = new Date().toISOString();

  const { data: createdReferral, error: refErr } = await supabase
    .from('referrals')
    .insert({
      patient_id: sourceAppointment.patient_id,
      from_doctor_id: fromDoctor.id,
      to_doctor_id: toDoctor.id,
      source_appointment_id: sourceAppointment.id,
      referred_appointment_id: referredApptRaw.id,
      from_hospital_id: sourceAppointment.hospital_id || fromDoctor.hospital_id || null,
      to_hospital_id: targetSchedule.hospital_id || toDoctor.hospital_id || null,
      from_hospital_name: fromHospitalName,
      to_hospital_name: toHospitalName,
      target_specialization: toDoctor.specialization,
      reason,
      notes: notes || null,
      referred_at: nowIso,
    })
    .select('*')
    .single();

  if (refErr) {
    // Roll back the auto-created referred appointment if inserting the referral fails.
    await supabase.from('appointments').delete().eq('id', referredApptRaw.id);
    throwIfDashboardDbError(refErr, 'Failed to record patient referral.');
  }

  const { data: linkedAppt, error: linkErr } = await supabase
    .from('appointments')
    .update({ referral_id: createdReferral.id })
    .eq('id', referredApptRaw.id)
    .select('*')
    .single();

  throwIfDashboardDbError(linkErr, 'Failed to link referral to referred appointment.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'patient_referred',
    reqMeta,
    metadata: {
      referralId: createdReferral.id,
      sourceAppointmentId: sourceAppointment.id,
      referredAppointmentId: referredApptRaw.id,
      toDoctorId: toDoctor.id,
      tokenNumber: referredApptRaw.token_number,
    },
  });

  const finalApptRaw = linkedAppt || referredApptRaw;
  const appointmentsMap = new Map([[finalApptRaw.id, finalApptRaw]]);

  return {
    referral: formatReferralRow(createdReferral, {
      doctorsMap,
      hospitalsMap,
      appointmentsMap,
    }),
    referredAppointment: formatAppointmentRow(finalApptRaw, {
      doctorsMap,
      hospitalsMap,
    }),
  };
}

/**
 * Returns a patient's full cross-hospital timeline, referrals, and reports for an authorized doctor.
 */
export async function getDoctorPatientTimeline(userId, patientId) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const isAuthorized = await checkDoctorPatientAccess(supabase, doctor.id, patientId);
  if (!isAuthorized) {
    throw new AppError(
      'Access denied: you can only view medical timelines for patients you are authorized to treat or refer.',
      403,
      'FORBIDDEN_PATIENT_ACCESS'
    );
  }

  const history = await loadPatientCrossHospitalHistory(supabase, patientId);

  return {
    patient: history.patient,
    hospitalsVisited: history.hospitalsVisited,
    timeline: history.timeline,
    referrals: history.referrals,
    reports: history.reports,
    totalVisits: history.totalVisits,
  };
}

/**
 * Lists diagnostic & lab reports across all patients this doctor is authorized to access.
 */
export async function listDoctorReports(userId) {
  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const authorizedPatientIds = await getAuthorizedPatientIdsForDoctor(supabase, doctor.id);
  if (authorizedPatientIds.length === 0) {
    return [];
  }

  const [reportRes, doctorsLookup, hospitalsLookup, patientsLookup] = await Promise.all([
    supabase
      .from('patient_reports')
      .select('*')
      .in('patient_id', authorizedPatientIds)
      .order('tested_at', { ascending: false }),
    loadDoctorsMap(supabase),
    loadHospitalsMap(supabase),
    loadPatientsMap(supabase, authorizedPatientIds),
  ]);

  throwIfDashboardDbError(reportRes.error, 'Failed to load patient reports.');

  return (reportRes.data || []).map((row) =>
    formatReportRow(row, {
      doctorsMap: doctorsLookup.doctorsMap,
      hospitalsMap: hospitalsLookup.hospitalsMap,
      patientsMap: patientsLookup.patientsMap,
    })
  );
}

/**
 * Records a new diagnostic/test report for an authorized patient.
 */
export async function createDoctorReport(userId, payload, reqMeta = {}) {
  const patientId = (payload?.patientId || '').trim();
  const appointmentId = (payload?.appointmentId || '').trim() || null;
  const hospitalId = (payload?.hospitalId || '').trim() || null;
  const reportTitle = (payload?.reportTitle || '').trim();
  const reportCategory = (payload?.reportCategory || '').trim() || 'Lab Test';
  const testResults = (payload?.testResults || '').trim();
  const findingsSummary = (payload?.findingsSummary || '').trim();
  const reportUrl = (payload?.reportUrl || '').trim();
  const rawTestedAt = (payload?.testedAt || '').trim();

  if (!patientId || !reportTitle || !testResults) {
    throw new AppError(
      'Patient, report title, and test results are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  let testedAtIso = new Date().toISOString();
  if (rawTestedAt) {
    const dt = new Date(rawTestedAt);
    if (Number.isNaN(dt.getTime())) {
      throw new AppError('Invalid testedAt date/time value.', 400, 'VALIDATION_ERROR');
    }
    testedAtIso = dt.toISOString();
  }

  const supabase = getSupabaseClient();
  const doctor = await getActorProfile(supabase, 'doctors', 'user_id', userId, 'Doctor');

  const isAuthorized = await checkDoctorPatientAccess(supabase, doctor.id, patientId);
  if (!isAuthorized) {
    throw new AppError(
      'Access denied: you can only create test reports for patients you are authorized to treat.',
      403,
      'FORBIDDEN_PATIENT_ACCESS'
    );
  }

  let linkedAppt = null;
  if (appointmentId) {
    const { data: appt, error: apptErr } = await supabase
      .from('appointments')
      .select('id, hospital_id, hospital_name_snapshot')
      .eq('id', appointmentId)
      .eq('patient_id', patientId)
      .maybeSingle();

    throwIfDashboardDbError(apptErr, 'Failed to verify linked appointment.');
    if (!appt) {
      throw new AppError('Linked appointment not found for this patient.', 404, 'APPOINTMENT_NOT_FOUND');
    }
    linkedAppt = appt;
  }

  const [{ hospitalsMap }, { doctorsMap }, { patientsMap }] = await Promise.all([
    loadHospitalsMap(supabase),
    loadDoctorsMap(supabase, [doctor.id]),
    loadPatientsMap(supabase, [patientId]),
  ]);

  const resolvedHospitalId = hospitalId || linkedAppt?.hospital_id || doctor.hospital_id || null;
  const matchedHospital = resolvedHospitalId ? hospitalsMap.get(resolvedHospitalId) : null;
  const resolvedHospitalName =
    (payload?.hospitalName || '').trim() ||
    matchedHospital?.hospital_name ||
    linkedAppt?.hospital_name_snapshot ||
    doctor.affiliated_hospital_name ||
    'Centralized Diagnostic Center';

  const { data: created, error: insertErr } = await supabase
    .from('patient_reports')
    .insert({
      patient_id: patientId,
      doctor_id: doctor.id,
      hospital_id: matchedHospital ? matchedHospital.id : null,
      appointment_id: appointmentId,
      hospital_name: resolvedHospitalName,
      report_title: reportTitle,
      report_category: reportCategory,
      test_results: testResults,
      findings_summary: findingsSummary || null,
      report_url: reportUrl || null,
      tested_at: testedAtIso,
    })
    .select('*')
    .single();

  throwIfDashboardDbError(insertErr, 'Failed to save diagnostic report.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'doctor_report_created',
    reqMeta,
    metadata: {
      reportId: created.id,
      patientId,
      appointmentId,
      reportTitle,
    },
  });

  return formatReportRow(created, { doctorsMap, hospitalsMap, patientsMap });
}
