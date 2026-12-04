import React, { useEffect, useState } from 'react';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  GoogleIcon,
  HospitalIcon,
  LockIcon,
  LogOutIcon,
  PatientIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import {
  fetchAuthStatus,
  fetchHospitalsDirectory,
  getGoogleLoginUrl,
  submitRoleOnboarding,
} from '../../services/authApi';

const ROLE_OPTIONS = [
  {
    id: 'patient',
    label: 'Patient',
    badge: 'Self-Sovereign Access',
    description: 'View your unified medical records, prescriptions, and diagnostic history.',
    icon: PatientIcon,
  },
  {
    id: 'doctor',
    label: 'Doctor',
    badge: 'Authorized Care',
    description: 'Access histories for assigned patients and record clinical notes.',
    icon: StethoscopeIcon,
  },
  {
    id: 'hospital',
    label: 'Hospital Admin',
    badge: 'Facility Registry',
    description: 'Register your medical facility, manage departments, and verify doctors.',
    icon: HospitalIcon,
  },
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function SignUpModal({
  isOpen,
  onClose,
  user,
  authNotice,
  onClearNotice,
  onAuthSuccess,
  onSignOut,
  onGoToDashboard,
}) {
  const [roleChoice, setRoleChoice] = useState(null);
  const selectedRole = roleChoice || user?.role || 'patient';
  const [authStatus, setAuthStatus] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [hospitals, setHospitals] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState({
    phone: '',
    dateOfBirth: '',
    bloodGroup: '',
    emergencyContact: '',
    medicalLicenseNumber: '',
    specialization: '',
    hospitalId: '',
    affiliatedHospitalName: '',
    hospitalName: '',
    registrationNumber: '',
    address: '',
    contactPhone: '',
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    fetchAuthStatus()
      .then((data) => {
        if (!active) return;
        setAuthStatus(data);
        setStatusError('');
      })
      .catch(() => {
        if (!active) return;
        setAuthStatus(null);
        setStatusError('Backend server is unreachable on port 5000. Start the /backend server first.');
      });

    if (user && !user.onboardingCompleted) {
      fetchHospitalsDirectory()
        .then((data) => {
          if (active && Array.isArray(data?.hospitals)) {
            setHospitals(data.hospitals);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleFieldChange = (field) => (e) => {
    setFormData((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleGoogleSignIn = () => {
    if (onClearNotice) onClearNotice();
    window.location.assign(getGoogleLoginUrl(selectedRole));
  };

  const handleOnboardingSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const payload = { role: selectedRole, ...formData };
      const data = await submitRoleOnboarding(payload);
      onAuthSuccess(data.user);
    } catch (err) {
      setFormError(err.message || 'Unable to complete onboarding.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSetupReady =
    authStatus &&
    authStatus.googleOAuthConfigured &&
    authStatus.supabaseConfigured &&
    authStatus.supabase?.schemaReady;

  const activeRoleMeta = ROLE_OPTIONS.find((item) => item.id === (user?.role || selectedRole));

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="modal-container auth-modal-container" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
          <CloseIcon size={20} />
        </button>

        <div className="modal-badge">
          <ShieldCheckIcon size={20} className="modal-badge-icon" />
          <span>
            {!user
              ? 'Google OAuth 2.0 + Supabase Auth'
              : user.onboardingCompleted
                ? 'Verified Active Session'
                : 'Step 2: Role Onboarding'}
          </span>
        </div>

        {authNotice && (
          <div className={`auth-alert auth-alert-${authNotice.type || 'info'}`}>
            <AlertCircleIcon size={18} />
            <span>{authNotice.message}</span>
          </div>
        )}

        {/* STATE 1: Signed Out -> Google Sign-In */}
        {!user && (
          <>
            <h3 id="modal-title" className="modal-title">
              Sign In to MedCentral DBMS
            </h3>
            <p className="auth-subtitle">
              Choose your role to personalize onboarding, then authenticate securely with your Google account.
            </p>

            <div className="role-selector-grid" role="radiogroup" aria-label="Select platform role">
              {ROLE_OPTIONS.map((roleOption) => {
                const IconComponent = roleOption.icon;
                const isSelected = selectedRole === roleOption.id;
                return (
                  <button
                    key={roleOption.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`role-option-card ${isSelected ? 'role-option-selected' : ''}`}
                    onClick={() => setRoleChoice(roleOption.id)}
                  >
                    <div className="role-option-icon">
                      <IconComponent size={20} />
                    </div>
                    <div className="role-option-text">
                      <strong>{roleOption.label}</strong>
                      <span>{roleOption.badge}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeRoleMeta && (
              <p className="role-selected-hint">{activeRoleMeta.description}</p>
            )}

            <button
              type="button"
              className="btn-google-auth"
              onClick={handleGoogleSignIn}
              disabled={Boolean(statusError)}
            >
              <GoogleIcon size={20} />
              <span>Continue with Google</span>
            </button>

            <div className="auth-status-panel">
              {statusError ? (
                <div className="auth-status-row status-warn">
                  <AlertCircleIcon size={16} />
                  <span>{statusError}</span>
                </div>
              ) : isSetupReady ? (
                <div className="auth-status-row status-ready">
                  <CheckCircleIcon size={16} />
                  <span>Backend connected: Google OAuth & Supabase database are ready.</span>
                </div>
              ) : authStatus ? (
                <div className="auth-status-details">
                  <div className="auth-status-row status-warn">
                    <LockIcon size={16} />
                    <span>
                      <strong>Backend env setup pending:</strong>
                      {authStatus.missingKeys?.length > 0
                        ? ` add ${authStatus.missingKeys.join(', ')} in backend/.env`
                        : !authStatus.supabase?.schemaReady
                          ? ` ${authStatus.supabase?.message}`
                          : ' complete configuration'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="auth-status-row">
                  <span>Checking backend connection...</span>
                </div>
              )}
            </div>
          </>
        )}

        {/* STATE 2: Authenticated with Google -> Role Onboarding */}
        {user && !user.onboardingCompleted && (
          <>
            <h3 id="modal-title" className="modal-title">
              Complete Your Role Profile
            </h3>

            <div className="auth-user-banner">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="auth-avatar" />
              ) : (
                <div className="auth-avatar-fallback">
                  {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <strong>{user.fullName}</strong>
                <span>{user.email}</span>
              </div>
            </div>

            <form className="onboarding-form" onSubmit={handleOnboardingSubmit}>
              <div className="role-selector-grid" role="radiogroup" aria-label="Confirm role">
                {ROLE_OPTIONS.map((roleOption) => {
                  const IconComponent = roleOption.icon;
                  const isSelected = selectedRole === roleOption.id;
                  return (
                    <button
                      key={roleOption.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={`role-option-card ${isSelected ? 'role-option-selected' : ''}`}
                      onClick={() => setRoleChoice(roleOption.id)}
                    >
                      <div className="role-option-icon">
                        <IconComponent size={20} />
                      </div>
                      <div className="role-option-text">
                        <strong>{roleOption.label}</strong>
                        <span>{roleOption.badge}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedRole === 'patient' && (
                <div className="form-grid">
                  <label className="form-field">
                    <span>Phone Number</span>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={formData.phone}
                      onChange={handleFieldChange('phone')}
                    />
                  </label>
                  <label className="form-field">
                    <span>Date of Birth</span>
                    <input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={handleFieldChange('dateOfBirth')}
                    />
                  </label>
                  <label className="form-field">
                    <span>Blood Group</span>
                    <select value={formData.bloodGroup} onChange={handleFieldChange('bloodGroup')}>
                      <option value="">Select blood group</option>
                      {BLOOD_GROUPS.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Emergency Contact</span>
                    <input
                      type="text"
                      placeholder="Name & phone"
                      value={formData.emergencyContact}
                      onChange={handleFieldChange('emergencyContact')}
                    />
                  </label>
                </div>
              )}

              {selectedRole === 'doctor' && (
                <div className="form-grid">
                  <label className="form-field">
                    <span>Medical License Number *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MCI-2026-8412"
                      value={formData.medicalLicenseNumber}
                      onChange={handleFieldChange('medicalLicenseNumber')}
                    />
                  </label>
                  <label className="form-field">
                    <span>Specialization *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Cardiology"
                      value={formData.specialization}
                      onChange={handleFieldChange('specialization')}
                    />
                  </label>
                  {hospitals.length > 0 && (
                    <label className="form-field form-field-full">
                      <span>Registered Hospital</span>
                      <select value={formData.hospitalId} onChange={handleFieldChange('hospitalId')}>
                        <option value="">Select affiliated hospital (optional)</option>
                        {hospitals.map((hospital) => (
                          <option key={hospital.id} value={hospital.id}>
                            {hospital.hospital_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="form-field form-field-full">
                    <span>Affiliated Hospital Name</span>
                    <input
                      type="text"
                      placeholder="Enter hospital name if not listed above"
                      value={formData.affiliatedHospitalName}
                      onChange={handleFieldChange('affiliatedHospitalName')}
                    />
                  </label>
                </div>
              )}

              {selectedRole === 'hospital' && (
                <div className="form-grid">
                  <label className="form-field form-field-full">
                    <span>Hospital / Institution Name *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. City General Medical Center"
                      value={formData.hospitalName}
                      onChange={handleFieldChange('hospitalName')}
                    />
                  </label>
                  <label className="form-field">
                    <span>Registration Number *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. REG-HOSP-1042"
                      value={formData.registrationNumber}
                      onChange={handleFieldChange('registrationNumber')}
                    />
                  </label>
                  <label className="form-field">
                    <span>Contact Phone</span>
                    <input
                      type="tel"
                      placeholder="+91 44 2234 5678"
                      value={formData.contactPhone}
                      onChange={handleFieldChange('contactPhone')}
                    />
                  </label>
                  <label className="form-field form-field-full">
                    <span>Facility Address</span>
                    <input
                      type="text"
                      placeholder="Street, City, State"
                      value={formData.address}
                      onChange={handleFieldChange('address')}
                    />
                  </label>
                </div>
              )}

              {formError && (
                <div className="auth-alert auth-alert-error">
                  <AlertCircleIcon size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onSignOut}
                  disabled={submitting}
                >
                  <LogOutIcon size={16} />
                  <span>Sign Out</span>
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving Profile...' : 'Save & Complete Setup'}
                </button>
              </div>
            </form>
          </>
        )}

        {/* STATE 3: Authenticated & Onboarded */}
        {user && user.onboardingCompleted && (
          <>
            <h3 id="modal-title" className="modal-title">
              Authenticated Account Profile
            </h3>

            <div className="auth-user-banner">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="auth-avatar" />
              ) : (
                <div className="auth-avatar-fallback">
                  {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <strong>{user.fullName}</strong>
                <span>{user.email}</span>
              </div>
              <span className="session-role-pill">{activeRoleMeta?.label || user.role}</span>
            </div>

            <div className="session-details-card">
              <div className="session-detail-row">
                <span>Role Access Level</span>
                <strong>{activeRoleMeta?.label || user.role}</strong>
              </div>
              <div className="session-detail-row">
                <span>Account Status</span>
                <strong>{user.accountStatus}</strong>
              </div>
              {user.role === 'doctor' && user.profile && (
                <>
                  <div className="session-detail-row">
                    <span>License Number</span>
                    <strong>{user.profile.medical_license_number}</strong>
                  </div>
                  <div className="session-detail-row">
                    <span>Specialization</span>
                    <strong>{user.profile.specialization}</strong>
                  </div>
                </>
              )}
              {user.role === 'hospital' && user.profile && (
                <>
                  <div className="session-detail-row">
                    <span>Hospital Name</span>
                    <strong>{user.profile.hospital_name}</strong>
                  </div>
                  <div className="session-detail-row">
                    <span>Registration ID</span>
                    <strong>{user.profile.registration_number}</strong>
                  </div>
                </>
              )}
              {user.role === 'patient' && user.profile && (
                <>
                  <div className="session-detail-row">
                    <span>Blood Group</span>
                    <strong>{user.profile.blood_group || 'Not specified'}</strong>
                  </div>
                  <div className="session-detail-row">
                    <span>Phone</span>
                    <strong>{user.profile.phone || 'Not specified'}</strong>
                  </div>
                </>
              )}
            </div>

            <div className="modal-actions-row">
              <button type="button" className="btn btn-secondary" onClick={onSignOut}>
                <LogOutIcon size={16} />
                <span>Sign Out</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={onGoToDashboard || onClose}>
                Open Dashboard
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
