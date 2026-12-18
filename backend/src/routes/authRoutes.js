import { Router } from 'express';
import {
  completeOnboarding,
  getAuthStatus,
  getCurrentUser,
  getDemoAccounts,
  getHospitalsDirectory,
  handleGoogleCallback,
  loginDemoAccount,
  loginWithGoogleIdToken,
  logout,
  startGoogleOAuth,
} from '../controllers/authController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/status', getAuthStatus);
router.get('/google', startGoogleOAuth);
router.get('/google/callback', handleGoogleCallback);
router.post('/google/token', loginWithGoogleIdToken);
router.get('/demo-accounts', getDemoAccounts);
router.post('/demo-login', loginDemoAccount);
router.get('/hospitals', getHospitalsDirectory);
router.get('/me', requireAuth, getCurrentUser);
router.post('/onboarding', requireAuth, completeOnboarding);
router.post('/logout', optionalAuth, logout);

export default router;
