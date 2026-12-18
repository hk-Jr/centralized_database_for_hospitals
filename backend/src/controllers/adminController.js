import { env } from '../config/env.js';
import {
  getAdminCookieOptions,
  isAdminRequestAuthenticated,
  signAdminToken,
  verifyAdminPasscode,
} from '../middleware/adminMiddleware.js';
import {
  createAdminHospital,
  getAdminOverview,
  getAdminPatientHistory,
} from '../services/adminService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdminSession = (req, res) => {
  const authenticated = isAdminRequestAuthenticated(req);
  res.status(200).json({ ok: true, authenticated });
};

export const loginAdmin = (req, res) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passcode) {
    throw new AppError('Admin passcode is required.', 400, 'VALIDATION_ERROR');
  }

  if (!verifyAdminPasscode(passcode)) {
    throw new AppError('Invalid Central Admin passcode.', 401, 'INVALID_ADMIN_PASSCODE');
  }

  const token = signAdminToken();
  res.cookie(env.adminCookieName, token, getAdminCookieOptions());
  res.status(200).json({ ok: true, authenticated: true });
};

export const logoutAdmin = (_req, res) => {
  const cookieOptions = getAdminCookieOptions();
  delete cookieOptions.maxAge;
  res.clearCookie(env.adminCookieName, cookieOptions);
  res.status(200).json({ ok: true });
};

export const getOverview = asyncHandler(async (req, res) => {
  const data = await getAdminOverview({
    date: req.query.date,
    hospitalId: req.query.hospitalId,
    search: req.query.search,
  });
  res.status(200).json({ ok: true, ...data });
});

export const getPatientHistory = asyncHandler(async (req, res) => {
  const history = await getAdminPatientHistory(req.params.patientId);
  res.status(200).json({ ok: true, ...history });
});

export const createHospital = asyncHandler(async (req, res) => {
  const hospital = await createAdminHospital(req.body);
  res.status(201).json({ ok: true, hospital });
});
