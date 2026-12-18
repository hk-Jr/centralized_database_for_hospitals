import { Router } from 'express';
import {
  createHospital,
  getAdminSession,
  getOverview,
  getPatientHistory,
  loginAdmin,
  logoutAdmin,
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/adminMiddleware.js';

const router = Router();

router.get('/session', getAdminSession);
router.post('/login', loginAdmin);
router.post('/logout', logoutAdmin);

router.get('/overview', requireAdmin, getOverview);
router.get('/patients/:patientId/history', requireAdmin, getPatientHistory);
router.post('/hospitals', requireAdmin, createHospital);

export default router;
