import { Router } from 'express';
import {
  cancelAppointment,
  completeAppointment,
  getDoctorOverview,
  getDoctorsDirectory,
  getHospitalOverview,
  getPatientOverview,
  getPatientTimelineForDoctor,
  handleAppointmentResponse,
  requestAppointment,
} from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/doctors', requireRole('patient', 'doctor', 'hospital'), getDoctorsDirectory);

// Patient dashboard & appointment booking
router.get('/patient', requireRole('patient'), getPatientOverview);
router.post('/patient/appointments', requireRole('patient'), requestAppointment);
router.patch('/patient/appointments/:appointmentId/cancel', requireRole('patient'), cancelAppointment);

// Doctor dashboard, accept/reject, clinical records, & cross-hospital patient timeline
router.get('/doctor', requireRole('doctor'), getDoctorOverview);
router.patch('/doctor/appointments/:appointmentId', requireRole('doctor'), handleAppointmentResponse);
router.post(
  '/doctor/appointments/:appointmentId/complete',
  requireRole('doctor'),
  completeAppointment
);
router.get(
  '/doctor/patients/:patientId/timeline',
  requireRole('doctor'),
  getPatientTimelineForDoctor
);

// Hospital Admin overview
router.get('/hospital', requireRole('hospital'), getHospitalOverview);

export default router;
