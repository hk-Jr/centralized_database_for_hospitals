import { requestJson } from './apiClient';

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      searchParams.set(key, String(value).trim());
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export function fetchHospitalsList() {
  return requestJson('/api/dashboard/hospitals');
}

export function fetchDoctorsDirectory() {
  return requestJson('/api/dashboard/doctors');
}

export function fetchAvailableDoctorSlots(params = {}) {
  return requestJson(`/api/dashboard/doctors/available${buildQueryString(params)}`);
}

export function fetchPatientDashboard() {
  return requestJson('/api/dashboard/patient');
}

export function createAppointmentRequest(payload) {
  return requestJson('/api/dashboard/patient/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelAppointmentRequest(appointmentId) {
  return requestJson(
    `/api/dashboard/patient/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {
      method: 'PATCH',
    }
  );
}

export function fetchPatientReports() {
  return requestJson('/api/dashboard/patient/reports');
}

export function createPatientReport(payload) {
  return requestJson('/api/dashboard/patient/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchDoctorDashboard() {
  return requestJson('/api/dashboard/doctor');
}

export function fetchDoctorSchedules() {
  return requestJson('/api/dashboard/doctor/schedules');
}

export function createDoctorSchedule(payload) {
  return requestJson('/api/dashboard/doctor/schedules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteDoctorSchedule(scheduleId) {
  return requestJson(`/api/dashboard/doctor/schedules/${encodeURIComponent(scheduleId)}`, {
    method: 'DELETE',
  });
}

export function completeAppointmentWithRecord(appointmentId, payload) {
  return requestJson(
    `/api/dashboard/doctor/appointments/${encodeURIComponent(appointmentId)}/complete`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function referPatientToDoctor(appointmentId, payload) {
  return requestJson(
    `/api/dashboard/doctor/appointments/${encodeURIComponent(appointmentId)}/refer`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function fetchDoctorPatientTimeline(patientId) {
  return requestJson(`/api/dashboard/doctor/patients/${encodeURIComponent(patientId)}/timeline`);
}

export function fetchDoctorReports() {
  return requestJson('/api/dashboard/doctor/reports');
}

export function createDoctorReport(payload) {
  return requestJson('/api/dashboard/doctor/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminSession() {
  return requestJson('/api/admin/session');
}

export function loginAdminPasscode(passcode) {
  return requestJson('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export function logoutAdmin() {
  return requestJson('/api/admin/logout', {
    method: 'POST',
  });
}

export function fetchAdminOverview(params = {}) {
  return requestJson(`/api/admin/overview${buildQueryString(params)}`);
}

export function fetchAdminPatientHistory(patientId) {
  return requestJson(`/api/admin/patients/${encodeURIComponent(patientId)}/history`);
}

export function createAdminHospital(payload) {
  return requestJson('/api/admin/hospitals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
