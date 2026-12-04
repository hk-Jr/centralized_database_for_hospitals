import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircleIcon,
  DatabaseIcon,
  HospitalIcon,
  LogOutIcon,
  PatientIcon,
  RefreshIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import {
  fetchDoctorDashboard,
  fetchDoctorsDirectory,
  fetchHospitalDashboard,
  fetchPatientDashboard,
} from '../../services/dashboardApi';
import DoctorDashboard from './DoctorDashboard';
import HospitalDashboard from './HospitalDashboard';
import PatientDashboard from './PatientDashboard';
import './Dashboard.css';

const ROLE_META = {
  patient: { label: 'Verified Patient', icon: PatientIcon },
  doctor: { label: 'Authorized Doctor', icon: StethoscopeIcon },
  hospital: { label: 'Hospital Admin', icon: HospitalIcon },
};

async function loadRoleWorkspace(role) {
  if (role === 'patient') {
    const [overview, dir] = await Promise.all([
      fetchPatientDashboard(),
      fetchDoctorsDirectory(),
    ]);
    return { overview, doctors: dir.doctors || [] };
  }

  if (role === 'doctor') {
    const overview = await fetchDoctorDashboard();
    return { overview, doctors: [] };
  }

  const overview = await fetchHospitalDashboard();
  return { overview, doctors: [] };
}

export default function Dashboard({ user, onBackToLanding, onSignOut }) {
  const roleKey = ROLE_META[user?.role] ? user.role : 'patient';
  const roleInfo = ROLE_META[roleKey];
  const userInitial = (user?.fullName || user?.email || 'U').charAt(0).toUpperCase();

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
        const result = await loadRoleWorkspace(roleKey);
        setState({
          loading: false,
          error: '',
          code: '',
          overview: result.overview,
          doctors: result.doctors,
        });
      } catch (err) {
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
    [roleKey]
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
      .catch((err) => {
        if (!active) return;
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
  }, [roleKey]);

  return (
    <div className="dashboard-page">
      <header className="dashboard-topbar">
        <div className="container dashboard-topbar-inner">
          <div className="dashboard-brand">
            <div className="brand-logo-wrapper">
              <DatabaseIcon size={22} className="brand-icon" />
            </div>
            <div className="brand-text">
              <span className="brand-title">
                MedCentral<span className="brand-accent">DBMS</span>
              </span>
              <span className="brand-tagline">Clinical Operations Workspace</span>
            </div>
          </div>

          <div className="dashboard-topbar-actions">
            <div className="dashboard-user-chip">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="dashboard-avatar" />
              ) : (
                <span className="dashboard-avatar-fallback">{userInitial}</span>
              )}
              <div className="dashboard-user-meta">
                <strong>{user?.fullName || user?.email}</strong>
                <span>{roleInfo.label}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fetchDashboardData({ silent: true })}
              disabled={refreshing || state.loading}
              title="Refresh live data"
            >
              <RefreshIcon size={16} />
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button type="button" className="btn btn-secondary" onClick={onBackToLanding}>
              Landing Page
            </button>

            <button type="button" className="btn btn-primary" onClick={onSignOut}>
              <LogOutIcon size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container dashboard-main">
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
                  <code>backend/supabase/phase3_appointments.sql</code>, and click{' '}
                  <strong>Refresh</strong> above.
                </p>
              )}
            </div>
          </div>
        ) : roleKey === 'patient' ? (
          <PatientDashboard
            data={state.overview}
            doctors={state.doctors}
            onRefresh={() => fetchDashboardData({ silent: true })}
          />
        ) : roleKey === 'doctor' ? (
          <DoctorDashboard
            data={state.overview}
            onRefresh={() => fetchDashboardData({ silent: true })}
          />
        ) : (
          <HospitalDashboard data={state.overview} />
        )}
      </main>
    </div>
  );
}
