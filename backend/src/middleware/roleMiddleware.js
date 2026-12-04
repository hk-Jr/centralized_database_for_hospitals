import { AppError } from '../utils/AppError.js';

/**
 * Restricts route access to users who completed onboarding with one of the permitted roles.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    if (!req.user.onboardingCompleted || !req.user.role) {
      return next(
        new AppError('Please complete role onboarding before accessing this resource.', 403, 'ONBOARDING_REQUIRED')
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied for role "${req.user.role}".`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }

    return next();
  };
}
