import {
  cancelPatientAppointment,
  completeAppointmentWithRecord,
  createPatientAppointment,
  getDoctorDashboardData,
  getDoctorPatientTimeline,
  getHospitalDashboardData,
  getPatientDashboardData,
  listAvailableDoctors,
  respondToAppointment,
} from '../services/dashboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getRequestMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}

export const getDoctorsDirectory = asyncHandler(async (_req, res) => {
  const doctors = await listAvailableDoctors();
  res.status(200).json({ ok: true, doctors });
});

export const getPatientOverview = asyncHandler(async (req, res) => {
  const data = await getPatientDashboardData(req.user.id);
  res.status(200).json({ ok: true, ...data });
});

export const requestAppointment = asyncHandler(async (req, res) => {
  const appointment = await createPatientAppointment(
    req.user.id,
    req.body,
    getRequestMeta(req)
  );
  res.status(201).json({ ok: true, appointment });
});

export const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await cancelPatientAppointment(
    req.user.id,
    req.params.appointmentId,
    getRequestMeta(req)
  );
  res.status(200).json({ ok: true, appointment });
});

export const getDoctorOverview = asyncHandler(async (req, res) => {
  const data = await getDoctorDashboardData(req.user.id);
  res.status(200).json({ ok: true, ...data });
});

export const handleAppointmentResponse = asyncHandler(async (req, res) => {
  const appointment = await respondToAppointment(
    req.user.id,
    req.params.appointmentId,
    req.body,
    getRequestMeta(req)
  );
  res.status(200).json({ ok: true, appointment });
});

export const completeAppointment = asyncHandler(async (req, res) => {
  const record = await completeAppointmentWithRecord(
    req.user.id,
    req.params.appointmentId,
    req.body,
    getRequestMeta(req)
  );
  res.status(200).json({ ok: true, record });
});

export const getPatientTimelineForDoctor = asyncHandler(async (req, res) => {
  const timelineData = await getDoctorPatientTimeline(req.user.id, req.params.patientId);
  res.status(200).json({ ok: true, ...timelineData });
});

export const getHospitalOverview = asyncHandler(async (req, res) => {
  const data = await getHospitalDashboardData(req.user.id);
  res.status(200).json({ ok: true, ...data });
});
