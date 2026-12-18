import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircleIcon,
  DatabaseIcon,
  LogOutIcon,
  PatientIcon,
  RefreshIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import UserAvatar from '../icons/UserAvatar';
import {
  fetchDoctorDashboard,
  fetchDoctorsDirectory,
  fetchPatientDashboard,
} from '../../services/dashboardApi';
import DoctorDashboard from './DoctorDashboard';
import PatientDashboard from './PatientDashboard';
import './Dashboard.css';

const ROLE_META = {
  patient: {
    label: 'Verified Patient',
    icon: PatientIcon,
    headlinePrefix: 'Your medical timeline,',
    subtitle:
      'Book token-numbered appointments by condition, track test reports, and review every previous hospital visited.',
  },
  doctor: {
    label: 'Authorized Doctor',
    icon: StethoscopeIcon,
    headlinePrefix: 'Clinical workspace,',
    subtitle:
      'Take token-numbered appointments, manage multi-hospital schedules, refer specialists, and inspect patient timelines.',
  },
};

const SESSION_SYNC_ERROR_CODES = new Set([
  'FORBIDDEN_ROLE',
  'ONBOARDING_REQUIRED',
  'UNAUTHORIZED',
  'INVALID_SESSION',
  'USER_NOT_FOUND',
  'ACCOUNT_SUSPENDED',
]);

async function loadRoleWorkspace(role) {
  if (role === 'patient') {
    const [overview, dir] = await Promise.all([
      fetchPatientDashboard(),
      fetchDoctorsDirectory(),
    ]);
    return { overview, doctors: dir.doctors || [] };
  }

  const overview = await fetchDoctorDashboard();
  return { overview, doctors: [] };
}

export default function Dashboard({ user, onBackToLanding, onSignOut, onSyncSession }) {
  const roleKey = ROLE_META[user?.role] ? user.role : 'patient';
  const roleInfo = ROLE_META[roleKey];
  const displayName = user?.fullName || user?.email || 'Member';

  const [state, setState] = useState({
    loading: true,
    error: '',
    code: '',
    overview: null,
    doctors: [],
  });
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      }
      try {
        if (onSyncSession) {
          const syncedUser = await onSyncSession();
          if (
            syncedUser === null ||
            (syncedUser && !syncedUser.onboardingCompleted) ||
            (syncedUser?.role && syncedUser.role !== roleKey)
          ) {
            return;
          }
        }

        const result = await loadRoleWorkspace(roleKey);
        setState({
          loading: false,
          error: '',
          code: '',
          overview: result.overview,
          doctors: result.doctors,
        });
      } catch (err) {
        if (SESSION_SYNC_ERROR_CODES.has(err?.code) && onSyncSession) {
          const syncedUser = await onSyncSession();
          if (
            !syncedUser ||
            !syncedUser.onboardingCompleted ||
            (ROLE_META[syncedUser.role] && syncedUser.role !== roleKey)
          ) {
            return;
          }
        }

        setState({
          loading: false,
          error: err.message || 'Unable to load dashboard data.',
          code: err.code || '',
          overview: null,
          doctors: [],
        });
      } finally {
        setRefreshing(false);
      }
    },
    [onSyncSession, roleKey]
  );

  useEffect(() => {
    let active = true;

    loadRoleWorkspace(roleKey)
      .then((result) => {
        if (!active) return;
        setState({
          loading: false,
          error: '',
          code: '',
          overview: result.overview,
          doctors: result.doctors,
        });
      })
      .catch(async (err) => {
        if (!active) return;

        if (SESSION_SYNC_ERROR_CODES.has(err?.code) && onSyncSession) {
          const syncedUser = await onSyncSession();
          if (!active) return;
          if (
            !syncedUser ||
            !syncedUser.onboardingCompleted ||
            (ROLE_META[syncedUser.role] && syncedUser.role !== roleKey)
          ) {
            return;
          }
        }

        setState({
          loading: false,
          error: err.message || 'Unable to load dashboard data.',
          code: err.code || '',
          overview: null,
          doctors: [],
        });
      });

    return () => {
      active = false;
    };
  }, [onSyncSession, roleKey]);

  return (
    <div className="dashboard-page">
      {/* Framed Atmospheric Workspace Hero Header */}
      <div className="dash-hero-outer">
        <div className="dash-hero-stage">
          <div className="dash-sky-clouds" aria-hidden="true">
            <div className="dash-cloud dash-cloud-1" />
            <div className="dash-cloud dash-cloud-2" />
          </div>

          <header className="dash-topbar">
            <a
              href="#overview"
              className="dash-brand-pill"
              onClick={(e) => {
                e.preventDefault();
                onBackToLanding();
              }}
            >
              <span className="fld-logo-tile" aria-hidden="true">
                <DatabaseIcon size={15} />
              </span>
              <span className="fld-logo-wm">
                <strong>MedCentral</strong>
                <span>.dbms</span>
              </span>
            </a>

            <div className="dash-topbar-actions">
              <div className="dashboard-user-chip">
                <UserAvatar
                  src={user?.avatarUrl}
                  name={user?.fullName}
                  email={user?.email}
                  imgClassName="dashboard-avatar"
                  fallbackClassName="dashboard-avatar-fallback"
                />
                <div className="dashboard-user-meta">
                  <strong>{displayName}</strong>
                  <span>{roleInfo.label}</span>
                </div>
              </div>

              <button
                type="button"
                className="dash-header-btn"
                onClick={() => fetchDashboardData({ silent: true })}
                disabled={refreshing || state.loading}
                title="Refresh live data"
              >
                <RefreshIcon size={15} />
                <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
              </button>

              <button type="button" className="dash-header-btn" onClick={onBackToLanding}>
                Overview
              </button>

              <button type="button" className="btn btn-primary dash-signout-btn" onClick={onSignOut}>
                <LogOutIcon size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          <div className="dash-hero-intro">
            <div className="dash-hero-badge">
              <span className="dash-hero-badge-icon" aria-hidden="true">
                <ShieldCheckIcon size={13} />
              </span>
              <span className="font-mono-tag">
                {roleInfo.label} · Supabase Live
              </span>
            </div>
            <h1 className="dash-hero-title font-serif-display">
              {roleInfo.headlinePrefix} <span>{displayName}</span>
            </h1>
            <p className="dash-hero-subtitle">{roleInfo.subtitle}</p>
          </div>

          <svg
            className="dash-meadow-svg"
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,108 C280,55 560,122 860,78 C1120,40 1290,85 1440,60 L1440,160 L0,160 Z"
              fill="#9cb08c"
              opacity="0.68"
            />
            <path
              d="M0,132 C340,86 640,142 980,102 C1210,74 1340,105 1440,90 L1440,160 L0,160 Z"
              fill="#7d8f68"
              opacity="0.88"
            />
            <path
              d="M0,148 C420,120 790,155 1160,128 C1295,118 1380,128 1440,120 L1440,160 L0,160 Z"
              fill="#627e4a"
              opacity="0.92"
            />
          </svg>
        </div>
      </div>

      <main className="dash-main-wrap">
        {state.loading ? (
          <div className="dash-card">
            <div className="dash-empty-state">
              <p>Loading your MedCentral workspace from Supabase...</p>
            </div>
          </div>
        ) : state.error ? (
          <div className="dash-setup-alert">
            <AlertCircleIcon size={22} />
            <div>
              <strong>
                {state.code === 'SCHEMA_NOT_READY'
                  ? 'Appointments & Medical Records Tables Required'
                  : 'Unable to Load Workspace'}
              </strong>
              <p>{state.error}</p>
              {state.code === 'SCHEMA_NOT_READY' && (
                <p className="dash-setup-hint">
                  Open Supabase Dashboard → SQL Editor, run{' '}
                  <code>backend/supabase/phase4_centralized_rearch.sql</code>, and click{' '}
                  <strong>Refresh</strong> above.
                </p>
              )}
            </div>
          </div>
        ) : roleKey === 'doctor' ? (
          <DoctorDashboard
            data={state.overview}
            onRefresh={() => fetchDashboardData({ silent: true })}
          />
        ) : (
          <PatientDashboard
            data={state.overview}
            doctors={state.doctors}
            onRefresh={() => fetchDashboardData({ silent: true })}
          />
        )}
      </main>
    </div>
  );
}
