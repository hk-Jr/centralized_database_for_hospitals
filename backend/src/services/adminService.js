import { getSupabaseClient } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import {
  formatDoctorDirectoryItem,
  formatHospitalItem,
  formatTimeHHMM,
  formatTimeWindowLabel,
  getTodayIsoDate,
  isValidIsoDate,
  loadDoctorsMap,
  loadHospitalsMap,
  loadPatientCrossHospitalHistory,
  loadPatientsMap,
  throwIfDashboardDbError,
} from './dashboardService.js';

function matchesSearchTerm(search, fields = [], tokenNumber = null) {
  if (!search) return true;
  const q = search.toLowerCase();

  for (const field of fields) {
    if (field && String(field).toLowerCase().includes(q)) {
      return true;
    }
  }

  if (tokenNumber !== null && tokenNumber !== undefined) {
    const normalizedTokenQuery = q.replace(/^token\s*/i, '').replace(/^#/, '').trim();
    if (normalizedTokenQuery && String(tokenNumber) === normalizedTokenQuery) {
      return true;
    }
    if (`#${tokenNumber}`.includes(q) || `token #${tokenNumber}`.includes(q)) {
      return true;
    }
  }

  return false;
}

/**
 * Loads the Central Admin cross-hospital overview with stats, hospital-wise doctor schedules,
 * token-numbered patient queues, and full doctor/patient directories.
 */
export async function getAdminOverview({ date = '', hospitalId = '', search = '' } = {}) {
  const filterDate = (date || '').trim();
  const filterHospitalId = (hospitalId || '').trim();
  const filterSearch = (search || '').trim();

  if (filterDate && !isValidIsoDate(filterDate)) {
    throw new AppError('Invalid date filter format. Expected YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
  }

  const supabase = getSupabaseClient();
  const todayIso = getTodayIsoDate();

  let schedulesQuery = supabase
    .from('doctor_schedules')
    .select('*')
    .eq('is_active', true);

  if (filterDate) {
    schedulesQuery = schedulesQuery.eq('schedule_date', filterDate);
  } else {
    schedulesQuery = schedulesQuery.gte('schedule_date', todayIso);
  }

  const [
    hospitalsLookup,
    doctorsLookup,
    patientsLookup,
    schedulesRes,
    apptsRes,
    referralsRes,
    reportsRes,
  ] = await Promise.all([
    loadHospitalsMap(supabase),
    loadDoctorsMap(supabase),
    loadPatientsMap(supabase),
    schedulesQuery.order('schedule_date', { ascending: true }).order('start_time', { ascending: true }),
    supabase
      .from('appointments')
      .select('*')
      .order('preferred_date', { ascending: false })
      .order('token_number', { ascending: true }),
    supabase.from('referrals').select('id, patient_id'),
    supabase.from('patient_reports').select('id, patient_id'),
  ]);

  throwIfDashboardDbError(schedulesRes.error, 'Failed to load doctor schedules.');
  throwIfDashboardDbError(apptsRes.error, 'Failed to load centralized appointments.');
  throwIfDashboardDbError(referralsRes.error, 'Failed to load referrals.');
  throwIfDashboardDbError(reportsRes.error, 'Failed to load patient reports.');

  const { hospitalsList } = hospitalsLookup;
  const { doctorsMap, doctorsList } = doctorsLookup;
  const { patientsMap, patientsList } = patientsLookup;

  const allAppointments = apptsRes.data || [];
  const allSchedules = schedulesRes.data || [];
  const allReferrals = referralsRes.data || [];
  const allReports = reportsRes.data || [];

  const stats = {
    hospitalsCount: hospitalsList.length,
    doctorsCount: doctorsList.length,
    patientsCount: patientsList.length,
    activeTokensCount: allAppointments.filter((a) => a.status === 'accepted').length,
    totalAppointmentsCount: allAppointments.length,
    referralsCount: allReferrals.length,
    reportsCount: allReports.length,
  };

  // Compute per-schedule token booking counts from non-cancelled appointments.
  const bookingStatsBySchedule = new Map();
  for (const appt of allAppointments) {
    if (!appt.schedule_id || appt.status === 'cancelled') continue;
    const current = bookingStatsBySchedule.get(appt.schedule_id) || {
      bookedCount: 0,
      maxToken: 0,
    };
    current.bookedCount += 1;
    current.maxToken = Math.max(current.maxToken, Number(appt.token_number) || 0);
    bookingStatsBySchedule.set(appt.schedule_id, current);
  }

  // Pre-group schedules and appointments by hospital ID for fast assembly.
  const schedulesByHospital = new Map();
  for (const sched of allSchedules) {
    const doc = doctorsMap.get(sched.doctor_id);
    if (!doc) continue;
    const schedStats = bookingStatsBySchedule.get(sched.id) || { bookedCount: 0, maxToken: 0 };
    const maxTokens = Number(sched.max_tokens) || 30;
    const bookedCount = schedStats.bookedCount;

    const item = {
      scheduleId: sched.id,
      doctorId: doc.id,
      fullName: doc.user?.full_name || 'Physician',
      avatarUrl: doc.user?.avatar_url || null,
      specialization: doc.specialization,
      verificationStatus: doc.verification_status,
      scheduleDate: sched.schedule_date,
      startTime: formatTimeHHMM(sched.start_time),
      endTime: formatTimeHHMM(sched.end_time),
      slotLabel: sched.slot_label || formatTimeWindowLabel(sched.start_time, sched.end_time),
      bookedCount,
      nextTokenNumber: schedStats.maxToken + 1,
      spotsRemaining: Math.max(0, maxTokens - bookedCount),
      maxTokens,
    };

    if (
      filterSearch &&
      !matchesSearchTerm(filterSearch, [item.fullName, item.specialization, item.slotLabel])
    ) {
      continue;
    }

    const list = schedulesByHospital.get(sched.hospital_id) || [];
    list.push(item);
    schedulesByHospital.set(sched.hospital_id, list);
  }

  const queueByHospital = new Map();
  for (const appt of allAppointments) {
    if (filterDate && appt.preferred_date !== filterDate) {
      continue;
    }

    const doc = doctorsMap.get(appt.doctor_id);
    const refDoc = appt.referred_by_doctor_id ? doctorsMap.get(appt.referred_by_doctor_id) : null;
    const pat = patientsMap.get(appt.patient_id);
    const resolvedHospitalId = appt.hospital_id || doc?.hospital_id || null;
    if (!resolvedHospitalId) continue;

    const queueEntry = {
      appointmentId: appt.id,
      tokenNumber: appt.token_number ?? null,
      patientId: appt.patient_id,
      patientName: pat?.user?.full_name || 'Patient',
      patientEmail: pat?.user?.email || '',
      bloodGroup: pat?.blood_group || '',
      phone: pat?.phone || '',
      doctorId: appt.doctor_id,
      doctorName: doc?.user?.full_name || 'Physician',
      specialization: doc?.specialization || '',
      diseaseTitle: appt.disease_title,
      symptoms: appt.symptoms || '',
      preferredDate: appt.preferred_date,
      preferredTime: appt.preferred_time || formatTimeHHMM(appt.appointment_time) || '',
      appointmentTime: formatTimeHHMM(appt.appointment_time),
      status: appt.status,
      referredByDoctorId: appt.referred_by_doctor_id || null,
      referredByDoctorName: refDoc ? refDoc.user?.full_name || 'Physician' : null,
      referralId: appt.referral_id || null,
      scheduleId: appt.schedule_id || null,
      hospitalId: resolvedHospitalId,
      hospitalName: appt.hospital_name_snapshot || '',
    };

    if (
      filterSearch &&
      !matchesSearchTerm(
        filterSearch,
        [
          queueEntry.patientName,
          queueEntry.patientEmail,
          queueEntry.doctorName,
          queueEntry.specialization,
          queueEntry.diseaseTitle,
          queueEntry.referredByDoctorName,
          queueEntry.hospitalName,
        ],
        queueEntry.tokenNumber
      )
    ) {
      continue;
    }

    const list = queueByHospital.get(resolvedHospitalId) || [];
    list.push(queueEntry);
    queueByHospital.set(resolvedHospitalId, list);
  }

  const hospitals = hospitalsList
    .filter((hosp) => !filterHospitalId || hosp.id === filterHospitalId)
    .map((hosp) => {
      const doctorsScheduled = (schedulesByHospital.get(hosp.id) || []).sort((a, b) => {
        const dateCmp = String(a.scheduleDate || '').localeCompare(String(b.scheduleDate || ''));
        if (dateCmp !== 0) return dateCmp;
        return String(a.startTime || '').localeCompare(String(b.startTime || ''));
      });

      const patientQueue = (queueByHospital.get(hosp.id) || []).sort((a, b) => {
        const dateCmp = String(b.preferredDate || '').localeCompare(String(a.preferredDate || ''));
        if (dateCmp !== 0) return dateCmp;
        const tokA = a.tokenNumber ?? Number.MAX_SAFE_INTEGER;
        const tokB = b.tokenNumber ?? Number.MAX_SAFE_INTEGER;
        if (tokA !== tokB) return tokA - tokB;
        return String(a.appointmentTime || a.preferredTime || '').localeCompare(
          String(b.appointmentTime || b.preferredTime || '')
        );
      });

      return {
        id: hosp.id,
        hospitalName: hosp.hospital_name,
        registrationNumber: hosp.registration_number,
        address: hosp.address || '',
        contactPhone: hosp.contact_phone || '',
        verificationStatus: hosp.verification_status,
        doctorsScheduled,
        patientQueue,
      };
    })
    .filter((hosp) => {
      if (!filterSearch) return true;
      return (
        matchesSearchTerm(filterSearch, [hosp.hospitalName, hosp.registrationNumber, hosp.address]) ||
        hosp.doctorsScheduled.length > 0 ||
        hosp.patientQueue.length > 0
      );
    });

  // Patient summary metrics for directory inspection
  const apptCountByPatient = new Map();
  for (const a of allAppointments) {
    apptCountByPatient.set(a.patient_id, (apptCountByPatient.get(a.patient_id) || 0) + 1);
  }
  const refCountByPatient = new Map();
  for (const r of allReferrals) {
    refCountByPatient.set(r.patient_id, (refCountByPatient.get(r.patient_id) || 0) + 1);
  }
  const repCountByPatient = new Map();
  for (const rep of allReports) {
    repCountByPatient.set(rep.patient_id, (repCountByPatient.get(rep.patient_id) || 0) + 1);
  }

  const allDoctors = doctorsList
    .map(formatDoctorDirectoryItem)
    .filter((d) =>
      matchesSearchTerm(filterSearch, [
        d.fullName,
        d.email,
        d.specialization,
        d.hospitalName,
        d.medicalLicenseNumber,
      ])
    );

  const allPatients = patientsList
    .map((p) => ({
      id: p.id,
      fullName: p.user?.full_name || 'Patient',
      email: p.user?.email || '',
      avatarUrl: p.user?.avatar_url || null,
      dateOfBirth: p.date_of_birth || '',
      bloodGroup: p.blood_group || '',
      phone: p.phone || '',
      emergencyContact: p.emergency_contact || '',
      totalAppointments: apptCountByPatient.get(p.id) || 0,
      totalReferrals: refCountByPatient.get(p.id) || 0,
      totalReports: repCountByPatient.get(p.id) || 0,
    }))
    .filter((p) =>
      matchesSearchTerm(filterSearch, [p.fullName, p.email, p.bloodGroup, p.phone])
    );

  return {
    stats,
    hospitals,
    hospitalOptions: hospitalsList.map((h) => ({ id: h.id, hospitalName: h.hospital_name })),
    allDoctors,
    allPatients,
  };
}

/**
 * Returns a patient's complete cross-hospital timeline, medical records, referrals, and reports for Central Admin.
 */
export async function getAdminPatientHistory(patientId) {
  const supabase = getSupabaseClient();
  return loadPatientCrossHospitalHistory(supabase, patientId);
}

/**
 * Registers a new hospital facility in the centralized database (no hospital-admin user required).
 */
export async function createAdminHospital(payload) {
  const hospitalName = (payload?.hospitalName || '').trim();
  const registrationNumber = (payload?.registrationNumber || '').trim();
  const address = (payload?.address || '').trim();
  const contactPhone = (payload?.contactPhone || '').trim();

  if (!hospitalName || !registrationNumber) {
    throw new AppError(
      'Hospital name and registration number are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const supabase = getSupabaseClient();
  const { data: created, error } = await supabase
    .from('hospitals')
    .insert({
      admin_user_id: null,
      hospital_name: hospitalName,
      registration_number: registrationNumber,
      address: address || null,
      contact_phone: contactPhone || null,
      verification_status: 'verified',
    })
    .select('id, hospital_name, registration_number, address, contact_phone, verification_status, created_at')
    .single();

  throwIfDashboardDbError(error, 'Failed to register hospital.');

  return formatHospitalItem(created);
}
