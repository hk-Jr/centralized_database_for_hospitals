import { Router } from 'express';
import {
  addDoctorReport,
  addDoctorSchedule,
  addPatientReport,
  cancelAppointment,
  completeAppointment,
  getAvailableDoctorSlots,
  getDoctorOverview,
  getDoctorReports,
  getDoctorSchedules,
  getDoctorsDirectory,
  getHospitalsList,
  getPatientOverview,
  getPatientReports,
  getPatientTimelineForDoctor,
  referAppointment,
  removeDoctorSchedule,
  requestAppointment,
} from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/hospitals', requireRole('patient', 'doctor'), getHospitalsList);
router.get('/doctors', requireRole('patient', 'doctor'), getDoctorsDirectory);
router.get('/doctors/available', requireRole('patient', 'doctor'), getAvailableDoctorSlots);

// Patient dashboard, token-wise appointment booking, & reports
router.get('/patient', requireRole('patient'), getPatientOverview);
router.post('/patient/appointments', requireRole('patient'), requestAppointment);
router.patch('/patient/appointments/:appointmentId/cancel', requireRole('patient'), cancelAppointment);
router.get('/patient/reports', requireRole('patient'), getPatientReports);
router.post('/patient/reports', requireRole('patient'), addPatientReport);

// Doctor dashboard, schedules, consultation completion, referrals, reports, & cross-hospital patient timeline
router.get('/doctor', requireRole('doctor'), getDoctorOverview);
router.get('/doctor/schedules', requireRole('doctor'), getDoctorSchedules);
router.post('/doctor/schedules', requireRole('doctor'), addDoctorSchedule);
router.delete('/doctor/schedules/:scheduleId', requireRole('doctor'), removeDoctorSchedule);
router.post(
  '/doctor/appointments/:appointmentId/complete',
  requireRole('doctor'),
  completeAppointment
);
router.post(
  '/doctor/appointments/:appointmentId/refer',
  requireRole('doctor'),
  referAppointment
);
router.get(
  '/doctor/patients/:patientId/timeline',
  requireRole('doctor'),
  getPatientTimelineForDoctor
);
router.get('/doctor/reports', requireRole('doctor'), getDoctorReports);
router.post('/doctor/reports', requireRole('doctor'), addDoctorReport);

export default router;
