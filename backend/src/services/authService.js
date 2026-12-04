import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getSupabaseClient } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

export const VALID_ROLES = ['patient', 'doctor', 'hospital'];

const ROLE_CONFIG = {
  patient: {
    table: 'patients',
    ownerColumn: 'user_id',
    buildProfile(payload) {
      return {
        date_of_birth: payload.dateOfBirth ? String(payload.dateOfBirth).trim() : null,
        blood_group: payload.bloodGroup ? String(payload.bloodGroup).trim().toUpperCase() : null,
        phone: payload.phone ? String(payload.phone).trim() : null,
        emergency_contact: payload.emergencyContact
          ? String(payload.emergencyContact).trim()
          : null,
      };
    },
  },
  doctor: {
    table: 'doctors',
    ownerColumn: 'user_id',
    buildProfile(payload) {
      const medicalLicenseNumber = (payload.medicalLicenseNumber || '').trim();
      const specialization = (payload.specialization || '').trim();
      if (!medicalLicenseNumber || !specialization) {
        throw new AppError(
          'Medical license number and specialization are required for doctor onboarding.',
          400,
          'VALIDATION_ERROR'
        );
      }

      return {
        medical_license_number: medicalLicenseNumber,
        specialization,
        hospital_id: payload.hospitalId ? String(payload.hospitalId).trim() : null,
        affiliated_hospital_name: payload.affiliatedHospitalName
          ? String(payload.affiliatedHospitalName).trim()
          : null,
        verification_status: 'pending',
      };
    },
  },
  hospital: {
    table: 'hospitals',
    ownerColumn: 'admin_user_id',
    buildProfile(payload) {
      const hospitalName = (payload.hospitalName || '').trim();
      const registrationNumber = (payload.registrationNumber || '').trim();
      if (!hospitalName || !registrationNumber) {
        throw new AppError(
          'Hospital name and registration number are required for hospital onboarding.',
          400,
          'VALIDATION_ERROR'
        );
      }

      return {
        hospital_name: hospitalName,
        registration_number: registrationNumber,
        address: payload.address ? String(payload.address).trim() : null,
        contact_phone: payload.contactPhone ? String(payload.contactPhone).trim() : null,
        verification_status: 'pending',
      };
    },
  },
};

function throwIfDatabaseError(error, contextMessage) {
  if (!error) return;

  if (error.code === '42P01' || error.code === 'PGRST205') {
    throw new AppError(
      'Database tables are not created yet. Run backend/supabase/schema.sql in Supabase SQL Editor.',
      503,
      'SCHEMA_NOT_READY',
      error.message
    );
  }

  if (error.code === '23505') {
    throw new AppError(
      'A record with these unique credentials already exists.',
      409,
      'DUPLICATE_RECORD',
      error.message
    );
  }

  throw new AppError(contextMessage, 500, 'DATABASE_ERROR', error.message);
}

/**
 * Signs an application session JWT for the authenticated user.
 */
export function signSessionToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role || null,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Verifies an application session JWT and returns its decoded claims.
 */
export function verifySessionToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw new AppError('Invalid or expired session token.', 401, 'INVALID_SESSION', err.message);
  }
}

/**
 * Returns consistent httpOnly session cookie options across login and logout.
 */
export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

/**
 * Records authentication lifecycle events for auditability without breaking login on non-critical log failure.
 */
export async function recordAuditEvent(supabase, { userId = null, eventType, reqMeta = {}, metadata = {} }) {
  try {
    await supabase.from('auth_audit_logs').insert({
      user_id: userId,
      event_type: eventType,
      ip_address: reqMeta.ipAddress || null,
      user_agent: reqMeta.userAgent || null,
      metadata,
    });
  } catch {
    // Non-blocking audit logging
  }
}

async function fetchRoleProfile(supabase, user) {
  const config = user?.role ? ROLE_CONFIG[user.role] : null;
  if (!config) return null;

  const { data, error } = await supabase
    .from(config.table)
    .select('*')
    .eq(config.ownerColumn, user.id)
    .maybeSingle();

  throwIfDatabaseError(error, 'Failed to load role profile from Supabase.');
  return data || null;
}

function formatUserResponse(user, profile) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    avatarUrl: user.avatar_url,
    emailVerified: user.email_verified,
    role: user.role,
    onboardingCompleted: user.onboarding_completed,
    accountStatus: user.account_status,
    lastLoginAt: user.last_login_at,
    createdAt: user.created_at,
    profile,
  };
}

/**
 * Finds an existing user by Google ID or email, or creates a new user record on first Google sign-in.
 */
export async function upsertGoogleUser({
  googleId,
  email,
  fullName,
  avatarUrl,
  emailVerified,
  requestedRole = null,
  reqMeta = {},
}) {
  const supabase = getSupabaseClient();
  const nowIso = new Date().toISOString();

  // Sequential lookup avoids building dynamic PostgREST filter strings with raw email characters.
  let { data: existingUser, error: findByGoogleErr } = await supabase
    .from('users')
    .select('*')
    .eq('google_id', googleId)
    .maybeSingle();

  throwIfDatabaseError(findByGoogleErr, 'Failed to query user by Google identity.');

  if (!existingUser) {
    const { data: userByEmail, error: findByEmailErr } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    throwIfDatabaseError(findByEmailErr, 'Failed to query user by email.');
    existingUser = userByEmail;
  }

  let savedUser;

  if (existingUser) {
    if (existingUser.account_status === 'suspended') {
      throw new AppError(
        'This account has been suspended. Contact a system administrator.',
        403,
        'ACCOUNT_SUSPENDED'
      );
    }

    const { data: updatedUser, error: updateErr } = await supabase
      .from('users')
      .update({
        google_id: googleId,
        full_name: fullName,
        avatar_url: avatarUrl,
        email_verified: emailVerified,
        last_login_at: nowIso,
      })
      .eq('id', existingUser.id)
      .select('*')
      .single();

    throwIfDatabaseError(updateErr, 'Failed to update existing user record.');
    savedUser = updatedUser;
  } else {
    const initialRole = VALID_ROLES.includes(requestedRole) ? requestedRole : null;

    const { data: createdUser, error: insertErr } = await supabase
      .from('users')
      .insert({
        google_id: googleId,
        email,
        full_name: fullName,
        avatar_url: avatarUrl,
        email_verified: emailVerified,
        role: initialRole,
        onboarding_completed: false,
        account_status: 'active',
        last_login_at: nowIso,
      })
      .select('*')
      .single();

    throwIfDatabaseError(insertErr, 'Failed to create user record in Supabase.');
    savedUser = createdUser;
  }

  await recordAuditEvent(supabase, {
    userId: savedUser.id,
    eventType: existingUser ? 'google_login' : 'google_signup',
    reqMeta,
    metadata: { email: savedUser.email, role: savedUser.role },
  });

  const profile = await fetchRoleProfile(supabase, savedUser);
  return formatUserResponse(savedUser, profile);
}

/**
 * Fetches the authenticated user and their role-specific profile by user UUID.
 */
export async function getUserWithProfile(userId) {
  const supabase = getSupabaseClient();

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  throwIfDatabaseError(error, 'Failed to fetch user session.');

  if (!user) {
    throw new AppError('User account no longer exists.', 401, 'USER_NOT_FOUND');
  }

  if (user.account_status === 'suspended') {
    throw new AppError('Account is suspended.', 403, 'ACCOUNT_SUSPENDED');
  }

  const profile = await fetchRoleProfile(supabase, user);
  return formatUserResponse(user, profile);
}

/**
 * Assigns a role and creates the role-specific profile in Supabase for a newly signed-in user.
 */
export async function completeUserOnboarding(userId, payload, reqMeta = {}) {
  const role = (payload?.role || '').trim().toLowerCase();
  const config = ROLE_CONFIG[role];

  if (!config) {
    throw new AppError(
      `Invalid role. Expected one of: ${VALID_ROLES.join(', ')}.`,
      400,
      'INVALID_ROLE'
    );
  }

  const supabase = getSupabaseClient();

  const { data: existingUser, error: userErr } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  throwIfDatabaseError(userErr, 'Failed to fetch user for onboarding.');

  if (!existingUser) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  if (existingUser.onboarding_completed && existingUser.role && existingUser.role !== role) {
    throw new AppError(
      `Account onboarding is already completed under the "${existingUser.role}" role.`,
      409,
      'ROLE_ALREADY_ASSIGNED'
    );
  }

  const profileFields = config.buildProfile(payload);
  const profileRow = {
    [config.ownerColumn]: userId,
    ...profileFields,
  };

  const { data: savedProfile, error: profileErr } = await supabase
    .from(config.table)
    .upsert(profileRow, { onConflict: config.ownerColumn })
    .select('*')
    .single();

  throwIfDatabaseError(profileErr, `Failed to save ${role} profile in Supabase.`);

  const { data: updatedUser, error: updateErr } = await supabase
    .from('users')
    .update({
      role,
      onboarding_completed: true,
    })
    .eq('id', userId)
    .select('*')
    .single();

  throwIfDatabaseError(updateErr, 'Failed to finalize user role onboarding.');

  await recordAuditEvent(supabase, {
    userId,
    eventType: 'onboarding_completed',
    reqMeta,
    metadata: { role },
  });

  return formatUserResponse(updatedUser, savedProfile);
}

/**
 * Lists registered hospitals (non-sensitive directory fields) for doctor affiliation selection.
 */
export async function listPublicHospitals() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('hospitals')
    .select('id, hospital_name, verification_status')
    .order('hospital_name', { ascending: true });

  throwIfDatabaseError(error, 'Failed to load hospital directory.');
  return data || [];
}
