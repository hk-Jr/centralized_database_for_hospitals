import { requestJson } from './apiClient';

export function fetchDoctorsDirectory() {
  return requestJson('/api/dashboard/doctors');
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
  return requestJson(`/api/dashboard/patient/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
    method: 'PATCH',
  });
}

export function fetchDoctorDashboard() {
  return requestJson('/api/dashboard/doctor');
}

export function respondToAppointmentRequest(appointmentId, payload) {
  return requestJson(`/api/dashboard/doctor/appointments/${encodeURIComponent(appointmentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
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

export function fetchDoctorPatientTimeline(patientId) {
  return requestJson(`/api/dashboard/doctor/patients/${encodeURIComponent(patientId)}/timeline`);
}

export function fetchHospitalDashboard() {
  return requestJson('/api/dashboard/hospital');
}
