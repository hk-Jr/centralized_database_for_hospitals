import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CloseIcon,
  GoogleIcon,
  LockIcon,
  LogOutIcon,
  PatientIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import {
  fetchAuthStatus,
  fetchDemoAccounts,
  fetchHospitalsDirectory,
  getGoogleLoginUrl,
  loginWithDemoAccount,
  submitRoleOnboarding,
} from '../../services/authApi';
import UserAvatar from '../icons/UserAvatar';

const ROLE_OPTIONS = [
  {
    id: 'patient',
    label: 'Patient',
    badge: 'Self-Sovereign Access',
    description: 'Book token-numbered appointments, view test reports, and track every hospital visit.',
    icon: PatientIcon,
  },
  {
    id: 'doctor',
    label: 'Doctor',
    badge: 'Authorized Care',
    description: 'Manage multi-hospital schedules, take appointments, refer specialists, and log prescriptions.',
    icon: StethoscopeIcon,
  },
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const FALLBACK_SAMPLE_ACCOUNTS = [
  {
    id: 'sample-pat-1',
    fullName: 'Aarav Sharma',
    email: 'aarav.sharma@medcentral.demo',
    role: 'patient',
    subtitle: 'Blood Group O+',
  },
  {
    id: 'sample-pat-2',
    fullName: 'Diya Menon',
    email: 'diya.menon@medcentral.demo',
    role: 'patient',
    subtitle: 'Blood Group A+',
  },
  {
    id: 'sample-pat-3',
    fullName: 'Karthik Reddy',
    email: 'karthik.reddy@medcentral.demo',
    role: 'patient',
    subtitle: 'Blood Group B+',
  },
  {
    id: 'sample-pat-4',
    fullName: 'Nisha Patel',
    email: 'nisha.patel@medcentral.demo',
    role: 'patient',
    subtitle: 'Blood Group AB+',
  },
  {
    id: 'sample-doc-1',
    fullName: 'Dr. Arjun Mehta',
    email: 'dr.arjun.mehta@medcentral.demo',
    role: 'doctor',
    subtitle: 'Cardiology',
  },
  {
    id: 'sample-doc-2',
    fullName: 'Dr. Meera Krishnan',
    email: 'dr.meera.krishnan@medcentral.demo',
    role: 'doctor',
    subtitle: 'Psychiatry',
  },
  {
    id: 'sample-doc-3',
    fullName: 'Dr. Sneha Kulkarni',
    email: 'dr.sneha.kulkarni@medcentral.demo',
    role: 'doctor',
    subtitle: 'Dermatology',
  },
  {
    id: 'sample-doc-4',
    fullName: 'Dr. Siddharth Nair',
    email: 'dr.siddharth.nair@medcentral.demo',
    role: 'doctor',
    subtitle: 'Orthopedics',
  },
];

function normalizeDemoAccounts(payload) {
  const raw = payload?.accounts;
  if (Array.isArray(raw)) {
    return raw
      .filter((item) => item?.email)
      .map((item) => ({
        id: item.id || item.email,
        fullName: item.fullName || item.full_name || item.email,
        email: item.email,
        role: item.role === 'doctor' ? 'doctor' : 'patient',
        subtitle: item.subtitle || item.specialization || item.bloodGroup || '',
      }));
  }

  if (raw && typeof raw === 'object') {
    const doctors = Array.isArray(raw.doctors) ? raw.doctors : [];
    const patients = Array.isArray(raw.patients) ? raw.patients : [];
    return [...doctors, ...patients]
      .filter((item) => item?.email)
      .map((item) => ({
        id: item.id || item.email,
        fullName: item.fullName || item.full_name || item.email,
        email: item.email,
        role: item.role === 'doctor' ? 'doctor' : 'patient',
        subtitle: item.subtitle || item.specialization || item.bloodGroup || '',
      }));
  }

  return [];
}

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
  const selectedRole = roleChoice || (user?.role === 'doctor' ? 'doctor' : 'patient');
  const [authStatus, setAuthStatus] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [hospitals, setHospitals] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Test Case / Demo Login state
  const [demoState, setDemoState] = useState({
    loading: false,
    enabled: true,
    setupPending: false,
    accounts: [],
  });
  const [demoEmail, setDemoEmail] = useState('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoError, setDemoError] = useState('');

  const [formData, setFormData] = useState({
    phone: '',
    dateOfBirth: '',
    bloodGroup: '',
    emergencyContact: '',
    medicalLicenseNumber: '',
    specialization: '',
    hospitalId: '',
    affiliatedHospitalName: '',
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

    if (!user) {
      fetchDemoAccounts()
        .then((data) => {
          if (!active) return;
          setDemoState({
            loading: false,
            enabled: data?.enabled !== false,
            setupPending: Boolean(data?.setupPending),
            accounts: normalizeDemoAccounts(data),
          });
        })
        .catch(() => {
          if (!active) return;
          setDemoState((prev) => ({
            ...prev,
            loading: false,
          }));
        });
    } else if (!user.onboardingCompleted) {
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

  const allDemoAccounts = useMemo(
    () => (demoState.accounts.length > 0 ? demoState.accounts : FALLBACK_SAMPLE_ACCOUNTS),
    [demoState.accounts]
  );

  const roleDemoSamples = useMemo(
    () => allDemoAccounts.filter((acc) => acc.role === selectedRole).slice(0, 4),
    [allDemoAccounts, selectedRole]
  );

  if (!isOpen) return null;

  const handleFieldChange = (field) => (e) => {
    setFormData((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleGoogleSignIn = () => {
    if (onClearNotice) onClearNotice();
    window.location.assign(getGoogleLoginUrl(selectedRole));
  };

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    const trimmed = demoEmail.trim();
    if (!trimmed) {
      setDemoError('Please enter or select a seeded @medcentral.demo email.');
      return;
    }

    if (onClearNotice) onClearNotice();
    setDemoError('');
    setDemoSubmitting(true);

    try {
      const data = await loginWithDemoAccount(trimmed);
      onAuthSuccess(data.user);
    } catch (err) {
      setDemoError(err.message || 'Unable to sign in with that test account.');
    } finally {
      setDemoSubmitting(false);
    }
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

        {/* STATE 1: Signed Out -> Google Sign-In + Test Case Demo Login */}
        {!user && (
          <>
            <h3 id="modal-title" className="modal-title">
              Sign In to MedCentral DBMS
            </h3>
            <p className="auth-subtitle">
              Choose your role to personalize onboarding, then authenticate securely with your Google account.
            </p>

            <div
              className="role-selector-grid"
              style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}
              role="radiogroup"
              aria-label="Select platform role"
            >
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
                    onClick={() => {
                      setRoleChoice(roleOption.id);
                      setFormError('');
                      setDemoError('');
                    }}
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

            {/* Test Case Access (Not Real Auth) */}
            {demoState.enabled && (
              <section className="demo-auth-card" aria-label="Test Case Access">
                <div className="demo-auth-header">
                  <span className="demo-auth-badge font-mono-tag">
                    Test Case Mode · Seeded Demo Login (Not Real Google Auth)
                  </span>
                </div>
                <strong className="demo-auth-title">Test Case Access (Not Real Auth)</strong>
                <p className="demo-auth-helper">
                  Enter a seeded <code>@medcentral.demo</code> Patient or Doctor email (or pick a quick sample below) to enter the dashboard directly.
                </p>

                {demoState.setupPending && (
                  <div className="auth-status-row status-warn" style={{ marginBottom: '0.6rem' }}>
                    <AlertCircleIcon size={15} />
                    <span>
                      Run <code>backend/supabase/seed_centralized_demo.sql</code> in Supabase before testing demo login.
                    </span>
                  </div>
                )}

                <form className="demo-auth-form" onSubmit={handleDemoSubmit}>
                  <div className="demo-auth-input-row">
                    <input
                      type="email"
                      list="medcentral-demo-accounts"
                      aria-label="Test case seeded email"
                      placeholder={
                        selectedRole === 'doctor'
                          ? 'dr.arjun.mehta@medcentral.demo'
                          : 'aarav.sharma@medcentral.demo'
                      }
                      value={demoEmail}
                      onChange={(e) => {
                        setDemoEmail(e.target.value);
                        if (demoError) setDemoError('');
                      }}
                      disabled={demoSubmitting}
                    />
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm demo-auth-submit"
                      disabled={demoSubmitting || Boolean(statusError)}
                    >
                      <span>{demoSubmitting ? 'Signing In...' : 'Enter Test Dashboard'}</span>
                      <ArrowRightIcon size={15} />
                    </button>
                  </div>

                  <datalist id="medcentral-demo-accounts">
                    {allDemoAccounts.map((acc) => (
                      <option key={acc.email} value={acc.email}>
                        {`${acc.fullName} (${acc.role}${acc.subtitle ? ` · ${acc.subtitle}` : ''})`}
                      </option>
                    ))}
                  </datalist>
                </form>

                {roleDemoSamples.length > 0 && (
                  <div className="demo-auth-samples">
                    <span className="demo-samples-label font-mono-tag">
                      Quick {selectedRole === 'doctor' ? 'Doctor' : 'Patient'} Samples:
                    </span>
                    <div className="demo-samples-pills">
                      {roleDemoSamples.map((acc) => {
                        const isPicked = demoEmail.trim().toLowerCase() === acc.email.toLowerCase();
                        return (
                          <button
                            key={acc.email}
                            type="button"
                            className={`demo-sample-pill ${isPicked ? 'is-selected' : ''}`}
                            onClick={() => {
                              setDemoEmail(acc.email);
                              if (demoError) setDemoError('');
                            }}
                            title={acc.email}
                          >
                            <strong>{acc.fullName}</strong>
                            {acc.subtitle && <span>({acc.subtitle})</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {allDemoAccounts.length > 4 && (
                  <label className="demo-auth-dropdown-wrap">
                    <span>Or pick any seeded test account ({allDemoAccounts.length} available)</span>
                    <select
                      className="demo-auth-select"
                      value={
                        allDemoAccounts.some(
                          (acc) => acc.email.toLowerCase() === demoEmail.trim().toLowerCase()
                        )
                          ? demoEmail.trim().toLowerCase()
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          setDemoEmail(e.target.value);
                          if (demoError) setDemoError('');
                        }
                      }}
                    >
                      <option value="">Select a seeded Patient or Doctor...</option>
                      {allDemoAccounts.map((acc) => (
                        <option key={acc.email} value={acc.email}>
                          [{acc.role === 'doctor' ? 'Doctor' : 'Patient'}] {acc.fullName}
                          {acc.subtitle ? ` (${acc.subtitle})` : ''} — {acc.email}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {demoError && (
                  <div className="auth-alert auth-alert-error" style={{ marginTop: '0.65rem', marginBottom: 0 }}>
                    <AlertCircleIcon size={16} />
                    <span>{demoError}</span>
                  </div>
                )}
              </section>
            )}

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
              <UserAvatar
                src={user.avatarUrl}
                name={user.fullName}
                email={user.email}
                imgClassName="auth-avatar"
                fallbackClassName="auth-avatar-fallback"
              />
              <div>
                <strong>{user.fullName}</strong>
                <span>{user.email}</span>
              </div>
            </div>

            <form className="onboarding-form" onSubmit={handleOnboardingSubmit}>
              <div
                className="role-selector-grid"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}
                role="radiogroup"
                aria-label="Confirm role"
              >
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
                      onClick={() => {
                        setRoleChoice(roleOption.id);
                        setFormError('');
                      }}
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
              <UserAvatar
                src={user.avatarUrl}
                name={user.fullName}
                email={user.email}
                imgClassName="auth-avatar"
                fallbackClassName="auth-avatar-fallback"
              />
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
