import {
  cancelPatientAppointment,
  completeAppointmentWithRecord,
  createDoctorReport,
  createDoctorSchedule,
  createPatientAppointment,
  createPatientReport,
  deleteDoctorSchedule,
  findAvailableDoctorSlots,
  getDoctorDashboardData,
  getDoctorPatientTimeline,
  getPatientDashboardData,
  listAvailableDoctors,
  listDoctorReports,
  listDoctorSchedules,
  listHospitalsDirectory,
  listPatientReports,
  referAppointmentToDoctor,
} from '../services/dashboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getRequestMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}

export const getHospitalsList = asyncHandler(async (_req, res) => {
  const hospitals = await listHospitalsDirectory();
  res.status(200).json({ ok: true, hospitals });
});

export const getDoctorsDirectory = asyncHandler(async (_req, res) => {
  const directory = await listAvailableDoctors();
  res.status(200).json({ ok: true, ...directory });
});

export const getAvailableDoctorSlots = asyncHandler(async (req, res) => {
  const result = await findAvailableDoctorSlots({
    disease: req.query.disease,
    specialization: req.query.specialization,
    date: req.query.date,
    time: req.query.time,
  });
  res.status(200).json({ ok: true, ...result });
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

export const getPatientReports = asyncHandler(async (req, res) => {
  const reports = await listPatientReports(req.user.id);
  res.status(200).json({ ok: true, reports });
});

export const addPatientReport = asyncHandler(async (req, res) => {
  const report = await createPatientReport(req.user.id, req.body, getRequestMeta(req));
  res.status(201).json({ ok: true, report });
});

export const getDoctorOverview = asyncHandler(async (req, res) => {
  const data = await getDoctorDashboardData(req.user.id);
  res.status(200).json({ ok: true, ...data });
});

export const getDoctorSchedules = asyncHandler(async (req, res) => {
  const includePast = String(req.query.includePast || '').toLowerCase() === 'true';
  const schedules = await listDoctorSchedules(req.user.id, { includePast });
  res.status(200).json({ ok: true, schedules });
});

export const addDoctorSchedule = asyncHandler(async (req, res) => {
  const schedule = await createDoctorSchedule(req.user.id, req.body, getRequestMeta(req));
  res.status(201).json({ ok: true, schedule });
});

export const removeDoctorSchedule = asyncHandler(async (req, res) => {
  const result = await deleteDoctorSchedule(
    req.user.id,
    req.params.scheduleId,
    getRequestMeta(req)
  );
  res.status(200).json({ ok: true, ...result });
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

export const referAppointment = asyncHandler(async (req, res) => {
  const result = await referAppointmentToDoctor(
    req.user.id,
    req.params.appointmentId,
    req.body,
    getRequestMeta(req)
  );
  res.status(201).json({ ok: true, ...result });
});

export const getPatientTimelineForDoctor = asyncHandler(async (req, res) => {
  const timelineData = await getDoctorPatientTimeline(req.user.id, req.params.patientId);
  res.status(200).json({ ok: true, ...timelineData });
});

export const getDoctorReports = asyncHandler(async (req, res) => {
  const reports = await listDoctorReports(req.user.id);
  res.status(200).json({ ok: true, reports });
});

export const addDoctorReport = asyncHandler(async (req, res) => {
  const report = await createDoctorReport(req.user.id, req.body, getRequestMeta(req));
  res.status(201).json({ ok: true, report });
});
