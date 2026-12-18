import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIcon,
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  DatabaseIcon,
  EyeOffIcon,
  FileTextIcon,
  HospitalIcon,
  LockIcon,
  LogOutIcon,
  NetworkIcon,
  PatientIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import UserAvatar from '../icons/UserAvatar';
import {
  createAdminHospital,
  fetchAdminOverview,
  fetchAdminPatientHistory,
  fetchAdminSession,
  loginAdminPasscode,
  logoutAdmin,
} from '../../services/dashboardApi';
import './AdminConsole.css';

const STATUS_META = {
  pending: { label: 'Pending', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'teal' },
  rejected: { label: 'Rejected', tone: 'danger' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  referred: { label: 'Referred', tone: 'teal' },
};

function getTodayIsoDate() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return '—';
  const dateOnlyMatch = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateOnlyMatch
    ? new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(value) {
  if (!value) return '';
  const text = String(value).trim();
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return text;
  const hours24 = Number(match[1]);
  const minutes = match[2];
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${minutes} ${suffix}`;
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimeRange(startTime, endTime, slotLabel) {
  if (startTime && endTime) {
    return `${formatTime(startTime)} – ${formatTime(endTime)}`;
  }
  return slotLabel || 'Scheduled Window';
}

function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

export default function AdminConsole({ onBackToHome }) {
  const [sessionState, setSessionState] = useState({
    checking: true,
    authenticated: false,
  });

  // Passcode gate state
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Overview state
  const [overview, setOverview] = useState(null);
  const [hospitalOptions, setHospitalOptions] = useState([]);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [banner, setBanner] = useState(null);

  // Filters & active tab
  const [activeTab, setActiveTab] = useState('queues');
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const filtersRef = useRef({ hospitalId: '', date: '', search: '' });
  const searchDebounceRef = useRef(null);

  // Patient History Modal state
  const [historyModal, setHistoryModal] = useState({
    open: false,
    patientId: '',
    seedPatient: null,
    loading: false,
    error: '',
    data: null,
  });

  // Add Hospital Modal state
  const [addHospitalOpen, setAddHospitalOpen] = useState(false);
  const [addingHospital, setAddingHospital] = useState(false);
  const [hospitalFormError, setHospitalFormError] = useState('');
  const [hospitalForm, setHospitalForm] = useState({
    hospitalName: '',
    registrationNumber: '',
    address: '',
    contactPhone: '',
  });

  const loadOverview = useCallback(async ({ silent = false, hospitalId, date, search } = {}) => {
    const activeFilters = filtersRef.current;
    const effectiveHospitalId = hospitalId !== undefined ? hospitalId : activeFilters.hospitalId;
    const effectiveDate = date !== undefined ? date : activeFilters.date;
    const effectiveSearch = search !== undefined ? search : activeFilters.search;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoadingOverview(true);
    }

    try {
      const data = await fetchAdminOverview({
        hospitalId: effectiveHospitalId,
        date: effectiveDate,
        search: effectiveSearch,
      });
      setOverview(data);
      if (Array.isArray(data?.hospitalOptions) && data.hospitalOptions.length > 0) {
        setHospitalOptions(data.hospitalOptions);
      } else if (!effectiveHospitalId && Array.isArray(data?.hospitals) && data.hospitals.length > 0) {
        setHospitalOptions(
          data.hospitals.map((h) => ({
            id: h.id,
            hospitalName: h.hospitalName || h.hospital_name || 'Unnamed Hospital',
          }))
        );
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        setSessionState({ checking: false, authenticated: false });
        setOverview(null);
        return;
      }
      setBanner({
        type: 'error',
        message: err.message || 'Unable to load centralized admin overview.',
      });
    } finally {
      setLoadingOverview(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminSession()
      .then((res) => {
        if (!active) return;
        const isAuth = Boolean(res?.authenticated);
        setSessionState({ checking: false, authenticated: isAuth });
        if (isAuth) {
          loadOverview({ hospitalId: '', date: '', search: '' });
        }
      })
      .catch(() => {
        if (!active) return;
        setSessionState({ checking: false, authenticated: false });
      });

    return () => {
      active = false;
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [loadOverview]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (historyModal.open) {
          setHistoryModal((prev) => ({ ...prev, open: false }));
        } else if (addHospitalOpen && !addingHospital) {
          setAddHospitalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addHospitalOpen, addingHospital, historyModal.open]);

  const handlePasscodeSubmit = async (e) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setLoginError('Please enter the centralized admin passcode.');
      return;
    }

    setLoginBusy(true);
    setLoginError('');
    try {
      await loginAdminPasscode(passcode);
      setPasscode('');
      setSessionState({ checking: false, authenticated: true });
      await loadOverview({ hospitalId: '', date: '', search: '' });
    } catch (err) {
      setLoginError(err.message || 'Invalid admin passcode.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOutAdmin = async () => {
    try {
      await logoutAdmin();
    } catch {
      // Clear local admin session state even if request fails
    } finally {
      setSessionState({ checking: false, authenticated: false });
      setOverview(null);
      setBanner(null);
      setHistoryModal({
        open: false,
        patientId: '',
        seedPatient: null,
        loading: false,
        error: '',
        data: null,
      });
    }
  };

  const handleInspectPatient = async (patientId, seedPatient = null) => {
    if (!patientId) return;
    setHistoryModal({
      open: true,
      patientId,
      seedPatient,
      loading: true,
      error: '',
      data: null,
    });

    try {
      const data = await fetchAdminPatientHistory(patientId);
      setHistoryModal((prev) => ({
        ...prev,
        loading: false,
        error: '',
        data,
      }));
    } catch (err) {
      setHistoryModal((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Unable to load complete patient history.',
        data: null,
      }));
    }
  };

  const handleAddHospitalSubmit = async (e) => {
    e.preventDefault();
    setHospitalFormError('');
    setAddingHospital(true);

    try {
      const res = await createAdminHospital(hospitalForm);
      const createdName = res?.hospital?.hospitalName || res?.hospital?.hospital_name || hospitalForm.hospitalName;
      setAddHospitalOpen(false);
      setHospitalForm({
        hospitalName: '',
        registrationNumber: '',
        address: '',
        contactPhone: '',
      });
      setBanner({
        type: 'success',
        message: `Hospital "${createdName}" registered in the centralized database.`,
      });
      filtersRef.current = { hospitalId: '', date: selectedDate, search: searchQuery };
      setSelectedHospitalId('');
      await loadOverview({ silent: true, hospitalId: '', date: selectedDate, search: searchQuery });
    } catch (err) {
      setHospitalFormError(err.message || 'Could not register hospital.');
    } finally {
      setAddingHospital(false);
    }
  };

  const handleFilterChange = ({
    hospitalId = selectedHospitalId,
    date = selectedDate,
    search = searchQuery,
    debounceSearch = false,
  }) => {
    filtersRef.current = { hospitalId, date, search };
    setSelectedHospitalId(hospitalId);
    setSelectedDate(date);
    setSearchQuery(search);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }

    if (debounceSearch) {
      searchDebounceRef.current = setTimeout(() => {
        loadOverview({ silent: true, hospitalId, date, search });
      }, 250);
      return;
    }

    loadOverview({ silent: true, hospitalId, date, search });
  };

  const handleResetFilters = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    filtersRef.current = { hospitalId: '', date: '', search: '' };
    setSelectedHospitalId('');
    setSelectedDate('');
    setSearchQuery('');
    loadOverview({ silent: true, hospitalId: '', date: '', search: '' });
  };

  const rawHospitals = useMemo(() => overview?.hospitals || [], [overview?.hospitals]);
  const allDoctors = useMemo(() => overview?.allDoctors || [], [overview?.allDoctors]);
  const allPatients = useMemo(() => overview?.allPatients || [], [overview?.allPatients]);
  const stats = overview?.stats || {};

  const dropdownHospitals = useMemo(() => {
    if (hospitalOptions.length > 0) return hospitalOptions;
    return rawHospitals.map((h) => ({
      id: h.id,
      hospitalName: h.hospitalName || h.hospital_name || 'Hospital',
    }));
  }, [hospitalOptions, rawHospitals]);

  // Client-side filter reinforcement so Token # search and instant date/hospital filtering always match
  const filteredHospitals = useMemo(() => {
    const query = normalizeText(searchQuery).replace(/^token\s*#?/, '').replace(/^#/, '');

    return rawHospitals
      .filter((hosp) => !selectedHospitalId || hosp.id === selectedHospitalId)
      .map((hosp) => {
        const docs = (hosp.doctorsScheduled || []).filter((doc) => {
          const docDate = doc.scheduleDate || doc.schedule_date || '';
          const matchesDate = !selectedDate || docDate === selectedDate;
          if (!matchesDate) return false;
          if (!query) return true;
          const haystack = [
            doc.fullName,
            doc.doctorName,
            doc.specialization,
            doc.slotLabel,
          ]
            .map(normalizeText)
            .join(' ');
          return haystack.includes(query);
        });

        const queue = (hosp.patientQueue || [])
          .filter((row) => {
            const rowDate = row.preferredDate || row.preferred_date || '';
            const matchesDate = !selectedDate || rowDate === selectedDate;
            if (!matchesDate) return false;
            if (!query) return true;
            const tokenStr = row.tokenNumber != null ? String(row.tokenNumber) : '';
            const haystack = [
              row.patientName,
              row.patientEmail,
              row.doctorName,
              row.specialization,
              row.diseaseTitle,
              row.bloodGroup,
              row.referredByDoctorName,
              tokenStr,
              `token ${tokenStr}`,
              `#${tokenStr}`,
            ]
              .map(normalizeText)
              .join(' ');
            return haystack.includes(query);
          })
          .slice()
          .sort((a, b) => {
            const dateA = String(a.preferredDate || '');
            const dateB = String(b.preferredDate || '');
            if (dateA !== dateB) return dateB.localeCompare(dateA);
            const tokA = a.tokenNumber ?? Number.MAX_SAFE_INTEGER;
            const tokB = b.tokenNumber ?? Number.MAX_SAFE_INTEGER;
            return tokA - tokB;
          });

        return {
          ...hosp,
          doctorsScheduled: docs,
          patientQueue: queue,
        };
      });
  }, [rawHospitals, searchQuery, selectedDate, selectedHospitalId]);

  const filteredDoctors = useMemo(() => {
    const query = normalizeText(searchQuery);
    return allDoctors.filter((doc) => {
      if (selectedHospitalId && doc.hospitalId !== selectedHospitalId) return false;
      if (!query) return true;
      const haystack = [
        doc.fullName,
        doc.email,
        doc.specialization,
        doc.hospitalName,
        doc.affiliatedHospitalName,
        doc.medicalLicenseNumber,
      ]
        .map(normalizeText)
        .join(' ');
      return haystack.includes(query);
    });
  }, [allDoctors, searchQuery, selectedHospitalId]);

  const filteredPatients = useMemo(() => {
    const query = normalizeText(searchQuery);
    return allPatients.filter((patient) => {
      if (!query) return true;
      const haystack = [
        patient.fullName,
        patient.email,
        patient.bloodGroup,
        patient.phone,
        patient.emergencyContact,
      ]
        .map(normalizeText)
        .join(' ');
      return haystack.includes(query);
    });
  }, [allPatients, searchQuery]);

  const totalQueueCount = useMemo(
    () => filteredHospitals.reduce((sum, hosp) => sum + (hosp.patientQueue?.length || 0), 0),
    [filteredHospitals]
  );

  // Loading initial session check
  if (sessionState.checking) {
    return (
      <div className="admin-gate-shell">
        <div className="admin-gate-card">
          <div className="modal-badge">
            <ShieldCheckIcon size={16} />
            <span>Centralized Admin · /admin</span>
          </div>
          <h1 className="admin-gate-title font-serif-display">Checking Admin Session</h1>
          <p className="admin-gate-desc">Verifying centralized administrative access with the Express API...</p>
        </div>
      </div>
    );
  }

  // Passcode Gate View
  if (!sessionState.authenticated) {
    return (
      <div className="admin-gate-shell">
        <div className="admin-gate-topbar">
          <div className="admin-brand-pill">
            <span className="fld-logo-tile" aria-hidden="true">
              <DatabaseIcon size={15} />
            </span>
            <span className="fld-logo-wm">
              <strong>MedCentral</strong>
              <span>.dbms</span>
            </span>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackToHome}>
            Return to Home
          </button>
        </div>

        <div className="admin-gate-card">
          <div className="modal-badge">
            <LockIcon size={15} />
            <span>Passcode Protected · /admin</span>
          </div>

          <h1 className="admin-gate-title font-serif-display">Centralized Admin Console</h1>
          <p className="admin-gate-desc">
            Enter the centralized admin passcode to manage connected hospitals, view doctor schedules, inspect token-ordered patient queues, and audit medical histories.
          </p>

          {loginError && (
            <div className="admin-alert admin-alert-error" style={{ marginBottom: '1rem' }}>
              <div className="admin-alert-main">
                <AlertCircleIcon size={18} />
                <span>{loginError}</span>
              </div>
            </div>
          )}

          <form className="admin-form-stack" onSubmit={handlePasscodeSubmit}>
            <label className="admin-field">
              <span>Admin Passcode *</span>
              <div className="admin-passcode-wrap">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoFocus
                  required
                  placeholder="Enter centralized admin passcode"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                />
                <button
                  type="button"
                  className="admin-passcode-toggle"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                >
                  {showPasscode ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <button type="submit" className="btn btn-primary btn-lg" disabled={loginBusy}>
              <LockIcon size={16} />
              <span>{loginBusy ? 'Verifying Passcode...' : 'Unlock Central Admin'}</span>
            </button>
          </form>

          <div className="admin-gate-hint">
            <EyeOffIcon size={15} />
            <span>
              Configured via <code>ADMIN_PASSCODE</code> in <code>backend/.env</code>. Separate from Google Patient/Doctor accounts.
            </span>
          </div>
        </div>
      </div>
    );
  }

  const todayIso = getTodayIsoDate();
  const hasActiveFilters = Boolean(selectedHospitalId || selectedDate || searchQuery.trim());

  // Patient History Modal normalized fields
  const modalPatient = historyModal.data?.patient || historyModal.seedPatient || {};
  const modalTimeline = historyModal.data?.timeline?.length
    ? historyModal.data.timeline
    : historyModal.data?.medicalRecords || [];
  const modalHospitalsVisited = historyModal.data?.hospitalsVisited?.length
    ? historyModal.data.hospitalsVisited
    : [];
  const modalReferrals = historyModal.data?.referrals || [];
  const modalReports = historyModal.data?.reports || [];

  return (
    <div className="admin-console-page">
      {/* Framed Atmospheric Admin Hero Header */}
      <div className="admin-hero-outer">
        <div className="admin-hero-stage">
          <div className="admin-sky-clouds" aria-hidden="true">
            <div className="admin-cloud admin-cloud-1" />
            <div className="admin-cloud admin-cloud-2" />
          </div>

          <header className="admin-topbar">
            <div className="admin-brand-group">
              <a
                href="/"
                className="admin-brand-pill"
                onClick={(e) => {
                  e.preventDefault();
                  onBackToHome();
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
              <span className="admin-role-chip">
                <ShieldCheckIcon size={13} />
                <span>Central Admin · /admin</span>
              </span>
            </div>

            <div className="admin-topbar-actions">
              <button type="button" className="admin-header-btn" onClick={onBackToHome}>
                Return to Home
              </button>

              <button
                type="button"
                className="admin-header-btn"
                onClick={() => loadOverview({ silent: true })}
                disabled={refreshing || loadingOverview}
              >
                <RefreshIcon size={15} />
                <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary admin-header-btn-dark"
                onClick={() => {
                  setHospitalFormError('');
                  setAddHospitalOpen(true);
                }}
              >
                <HospitalIcon size={15} />
                <span>+ Add Hospital</span>
              </button>

              <button
                type="button"
                className="admin-header-btn"
                onClick={handleSignOutAdmin}
              >
                <LogOutIcon size={15} />
                <span>Sign Out Admin</span>
              </button>
            </div>
          </header>

          <div className="admin-hero-intro">
            <div className="admin-hero-badge">
              <span className="admin-hero-badge-icon" aria-hidden="true">
                <ShieldCheckIcon size={13} />
              </span>
              <span className="font-mono-tag">Centralized Governance · Live Supabase Overview</span>
            </div>
            <h1 className="admin-hero-title font-serif-display">
              Central Hospital Operations &amp; Token Queues
            </h1>
            <p className="admin-hero-subtitle">
              Monitor connected hospitals, multi-hospital doctor schedules, token-ordered patient queues, specialist referrals, and complete cross-hospital patient histories.
            </p>
          </div>

          <svg
            className="admin-meadow-svg"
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

      <main className="admin-main-wrap">
        {banner && (
          <div className={`admin-alert admin-alert-${banner.type || 'success'}`}>
            <div className="admin-alert-main">
              {banner.type === 'error' ? <AlertCircleIcon size={18} /> : <CheckCircleIcon size={18} />}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              className="admin-alert-dismiss"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        )}

        {/* Summary KPI Strip */}
        <section className="admin-kpi-grid" aria-label="Centralized database statistics">
          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-blue">
              <HospitalIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Hospitals</span>
              <strong className="admin-kpi-value">{stats.hospitalsCount ?? rawHospitals.length}</strong>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-olive">
              <StethoscopeIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Doctors</span>
              <strong className="admin-kpi-value">{stats.doctorsCount ?? allDoctors.length}</strong>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-slate">
              <PatientIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Registered Patients</span>
              <strong className="admin-kpi-value">{stats.patientsCount ?? allPatients.length}</strong>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-amber">
              <CalendarIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Token Queue Entries</span>
              <strong className="admin-kpi-value">
                {stats.activeTokensCount ?? stats.totalAppointmentsCount ?? totalQueueCount}
              </strong>
              {stats.totalAppointmentsCount != null && (
                <span className="admin-kpi-sub">{stats.totalAppointmentsCount} total visits</span>
              )}
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-blue">
              <NetworkIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Referrals</span>
              <strong className="admin-kpi-value">{stats.referralsCount ?? 0}</strong>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon admin-kpi-olive">
              <FileTextIcon size={20} />
            </div>
            <div>
              <span className="admin-kpi-label">Test Reports</span>
              <strong className="admin-kpi-value">{stats.reportsCount ?? 0}</strong>
            </div>
          </div>
        </section>

        {/* View Tabs & Filter Controls */}
        <section className="admin-card admin-controls-bar">
          <div className="admin-tabs-row">
            <div className="admin-tabs" role="tablist" aria-label="Admin console views">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'queues'}
                className={`admin-tab ${activeTab === 'queues' ? 'admin-tab-active' : ''}`}
                onClick={() => setActiveTab('queues')}
              >
                Hospital Queues &amp; Schedules ({filteredHospitals.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'doctors'}
                className={`admin-tab ${activeTab === 'doctors' ? 'admin-tab-active' : ''}`}
                onClick={() => setActiveTab('doctors')}
              >
                All Doctors ({filteredDoctors.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'patients'}
                className={`admin-tab ${activeTab === 'patients' ? 'admin-tab-active' : ''}`}
                onClick={() => setActiveTab('patients')}
              >
                Registered Patients ({filteredPatients.length})
              </button>
            </div>

            <div className="admin-privacy-pill">
              <ActivityIcon size={14} />
              <span>{totalQueueCount} Matching Token Entries</span>
            </div>
          </div>

          <div className="admin-filter-grid">
            <label className="admin-field">
              <span>Filter by Hospital</span>
              <select
                value={selectedHospitalId}
                onChange={(e) => handleFilterChange({ hospitalId: e.target.value })}
              >
                <option value="">All Hospitals</option>
                {dropdownHospitals.map((hosp) => (
                  <option key={hosp.id} value={hosp.id}>
                    {hosp.hospitalName}
                  </option>
                ))}
              </select>
            </label>

            <div className="admin-field">
              <span>Filter by Date</span>
              <div className="admin-date-group">
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={selectedDate}
                  onChange={(e) => handleFilterChange({ date: e.target.value })}
                />
                <button
                  type="button"
                  className={`admin-date-toggle ${selectedDate === '' ? 'is-active' : ''}`}
                  onClick={() => handleFilterChange({ date: '' })}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`admin-date-toggle ${selectedDate === todayIso ? 'is-active' : ''}`}
                  onClick={() => handleFilterChange({ date: todayIso })}
                >
                  Today
                </button>
              </div>
            </div>

            <label className="admin-field">
              <span>Search Patient, Doctor, or Token #</span>
              <div className="admin-search-box">
                <SearchIcon size={16} />
                <input
                  type="text"
                  placeholder="e.g. Token #1, Cardiology, Dr. Rao, patient name..."
                  value={searchQuery}
                  onChange={(e) => handleFilterChange({ search: e.target.value, debounceSearch: true })}
                />
              </div>
            </label>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ height: '40px' }}
              disabled={!hasActiveFilters}
              onClick={handleResetFilters}
            >
              Clear Filters
            </button>
          </div>
        </section>

        {/* Main Data Views */}
        {loadingOverview && !overview ? (
          <div className="admin-card">
            <div className="admin-empty-state">
              <p>Loading hospital networks, doctor schedules, and token queues from Supabase...</p>
            </div>
          </div>
        ) : activeTab === 'queues' ? (
          filteredHospitals.length === 0 ? (
            <div className="admin-card">
              <div className="admin-empty-state">
                <HospitalIcon size={24} />
                <p>No hospitals match the selected filters.</p>
              </div>
            </div>
          ) : (
            <section className="admin-hospitals-stack" aria-label="Hospital-wise queues and schedules">
              {filteredHospitals.map((hospital) => {
                const docs = hospital.doctorsScheduled || [];
                const queue = hospital.patientQueue || [];
                return (
                  <article key={hospital.id} className="admin-hospital-card">
                    <div className="admin-hospital-header">
                      <div className="admin-hospital-title-row">
                        <div className="admin-hospital-icon-tile">
                          <HospitalIcon size={21} />
                        </div>
                        <div>
                          <h3>{hospital.hospitalName || hospital.hospital_name}</h3>
                          <div className="admin-hospital-meta">
                            <span>
                              Reg. No: <strong>{hospital.registrationNumber || hospital.registration_number || '—'}</strong>
                            </span>
                            {(hospital.address || hospital.hospitalAddress) && (
                              <span>{hospital.address || hospital.hospitalAddress}</span>
                            )}
                            {(hospital.contactPhone || hospital.contact_phone) && (
                              <span>Tel: {hospital.contactPhone || hospital.contact_phone}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="admin-hospital-badges">
                        <span className="admin-count-badge">{docs.length} Scheduled Slots</span>
                        <span className="admin-count-badge">{queue.length} Token Entries</span>
                      </div>
                    </div>

                    {/* Doctors Scheduled at this Hospital */}
                    <div>
                      <div className="admin-subsection-title">
                        <h4>Doctors Scheduled at Facility</h4>
                      </div>
                      {docs.length === 0 ? (
                        <div className="admin-empty-state" style={{ padding: '1rem' }}>
                          <p>No doctor schedule windows match the active date/search filter at this hospital.</p>
                        </div>
                      ) : (
                        <div className="admin-doctors-strip">
                          {docs.map((doc, idx) => (
                            <div
                              key={doc.scheduleId || `${hospital.id}-${doc.doctorId}-${idx}`}
                              className="admin-sched-card"
                            >
                              <div className="admin-sched-top">
                                <strong>{doc.fullName || doc.doctorName || 'Doctor'}</strong>
                                <span className="admin-spec-pill">
                                  {doc.specialization || 'General'}
                                </span>
                              </div>
                              <div className="admin-sched-window">
                                <CalendarIcon size={13} />
                                <span>{formatDate(doc.scheduleDate || doc.schedule_date)}</span>
                                <span>·</span>
                                <ClockIcon size={13} />
                                <span>
                                  {formatTimeRange(
                                    doc.startTime || doc.start_time,
                                    doc.endTime || doc.end_time,
                                    doc.slotLabel || doc.slot_label
                                  )}
                                </span>
                              </div>
                              {(doc.bookedCount != null || doc.maxTokens != null) && (
                                <div className="admin-sched-window">
                                  <span>
                                    Tokens Booked: <strong>{doc.bookedCount ?? 0}</strong> /{' '}
                                    {doc.maxTokens ?? doc.max_tokens ?? '—'}
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Token-wise Patient Queue */}
                    <div>
                      <div className="admin-subsection-title">
                        <h4>Token-Wise Patient Queue</h4>
                      </div>
                      {queue.length === 0 ? (
                        <div className="admin-empty-state" style={{ padding: '1.15rem' }}>
                          <p>No token queue entries match the current filter for this hospital.</p>
                        </div>
                      ) : (
                        <div className="admin-table-wrap">
                          <table className="admin-queue-table">
                            <thead>
                              <tr>
                                <th>Token</th>
                                <th>Patient</th>
                                <th>Blood Group</th>
                                <th>Doctor &amp; Specialty</th>
                                <th>Disease / Condition</th>
                                <th>Date &amp; Time</th>
                                <th>Status &amp; Referral</th>
                                <th>History</th>
                              </tr>
                            </thead>
                            <tbody>
                              {queue.map((row) => {
                                const statusInfo = STATUS_META[row.status] || STATUS_META.accepted;
                                const referrerName =
                                  row.referredByDoctorName || row.referredByDoctor?.fullName || '';
                                return (
                                  <tr key={row.appointmentId || `${hospital.id}-${row.patientId}-${row.tokenNumber}`}>
                                    <td>
                                      <span
                                        className={`admin-token-pill ${
                                          row.tokenNumber == null ? 'admin-token-muted' : ''
                                        }`}
                                      >
                                        {row.tokenNumber != null ? `Token #${row.tokenNumber}` : 'Unassigned'}
                                      </span>
                                    </td>
                                    <td>
                                      <span className="admin-cell-primary">
                                        {row.patientName || 'Patient'}
                                      </span>
                                      <span className="admin-cell-sub">
                                        {row.patientEmail || row.phone || '—'}
                                      </span>
                                    </td>
                                    <td>
                                      {row.bloodGroup ? (
                                        <span className="admin-blood-pill">{row.bloodGroup}</span>
                                      ) : (
                                        <span className="admin-cell-sub">Not set</span>
                                      )}
                                    </td>
                                    <td>
                                      <span className="admin-cell-primary">
                                        {row.doctorName || 'Doctor'}
                                      </span>
                                      <span className="admin-cell-sub">
                                        {row.specialization || 'General'}
                                      </span>
                                    </td>
                                    <td>
                                      <span className="admin-cell-primary">
                                        {row.diseaseTitle || 'Consultation'}
                                      </span>
                                    </td>
                                    <td>
                                      <span className="admin-cell-primary">
                                        {formatDate(row.preferredDate)}
                                      </span>
                                      <span className="admin-cell-sub">
                                        {formatTime(row.appointmentTime || row.preferredTime) || 'Scheduled'}
                                      </span>
                                    </td>
                                    <td>
                                      <div>
                                        <span className={`admin-status-pill admin-status-${statusInfo.tone}`}>
                                          {statusInfo.label}
                                        </span>
                                      </div>
                                      {referrerName && (
                                        <span className="admin-referral-badge">
                                          <NetworkIcon size={11} />
                                          <span>Referred by {referrerName}</span>
                                        </span>
                                      )}
                                    </td>
                                    <td>
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() =>
                                          handleInspectPatient(row.patientId, {
                                            fullName: row.patientName,
                                            email: row.patientEmail,
                                            bloodGroup: row.bloodGroup,
                                            phone: row.phone,
                                          })
                                        }
                                      >
                                        <FileTextIcon size={14} />
                                        <span>Inspect Full History</span>
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )
        ) : activeTab === 'doctors' ? (
          <section className="admin-card">
            <div className="admin-subsection-title">
              <h4>Registered Doctors Directory</h4>
              <span className="admin-count-badge">{filteredDoctors.length} Doctors</span>
            </div>
            {filteredDoctors.length === 0 ? (
              <div className="admin-empty-state">
                <StethoscopeIcon size={24} />
                <p>No doctors match the active filters.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-queue-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Specialization</th>
                      <th>License No.</th>
                      <th>Primary Hospital</th>
                      <th>Verification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDoctors.map((doc) => (
                      <tr key={doc.id || doc.doctorId}>
                        <td>
                          <span className="admin-cell-primary">{doc.fullName}</span>
                          <span className="admin-cell-sub">{doc.email || '—'}</span>
                        </td>
                        <td>
                          <span className="admin-spec-pill">{doc.specialization}</span>
                        </td>
                        <td className="font-mono-tag">{doc.medicalLicenseNumber || '—'}</td>
                        <td>{doc.hospitalName || doc.affiliatedHospitalName || 'Multi-Hospital'}</td>
                        <td>
                          <span className="admin-status-pill admin-status-success">
                            {doc.verificationStatus || 'verified'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
          <section className="admin-card">
            <div className="admin-subsection-title">
              <h4>Registered Patients Directory</h4>
              <span className="admin-count-badge">{filteredPatients.length} Patients</span>
            </div>
            {filteredPatients.length === 0 ? (
              <div className="admin-empty-state">
                <PatientIcon size={24} />
                <p>No patients match the search filter.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-queue-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Blood Group</th>
                      <th>Date of Birth</th>
                      <th>Phone &amp; Emergency Contact</th>
                      <th>Activity</th>
                      <th>Full History</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPatients.map((patient) => (
                      <tr key={patient.id || patient.patientId}>
                        <td>
                          <span className="admin-cell-primary">{patient.fullName}</span>
                          <span className="admin-cell-sub">{patient.email || '—'}</span>
                        </td>
                        <td>
                          {patient.bloodGroup ? (
                            <span className="admin-blood-pill">{patient.bloodGroup}</span>
                          ) : (
                            <span className="admin-cell-sub">Not set</span>
                          )}
                        </td>
                        <td>{formatDate(patient.dateOfBirth)}</td>
                        <td>
                          <span className="admin-cell-primary">{patient.phone || '—'}</span>
                          <span className="admin-cell-sub">
                            {patient.emergencyContact ? `Emergency: ${patient.emergencyContact}` : '—'}
                          </span>
                        </td>
                        <td>
                          <span className="admin-cell-primary">
                            {patient.totalAppointments ?? 0} visits
                          </span>
                          <span className="admin-cell-sub">
                            {patient.totalReferrals ?? 0} referrals · {patient.totalReports ?? 0} reports
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              handleInspectPatient(patient.id || patient.patientId, patient)
                            }
                          >
                            <FileTextIcon size={14} />
                            <span>Inspect Full History</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Patient Full History & Reports Modal */}
      {historyModal.open && (
        <div
          className="modal-backdrop"
          onClick={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-patient-history-title"
        >
          <div
            className="modal-container admin-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
              aria-label="Close patient history"
            >
              <CloseIcon size={20} />
            </button>

            <div className="modal-badge">
              <FileTextIcon size={16} />
              <span>Cross-Hospital Patient Audit</span>
            </div>

            <div className="admin-modal-header">
              <div>
                <h3 id="admin-patient-history-title" className="modal-title">
                  {modalPatient.fullName || 'Patient Medical History'}
                </h3>
                <p className="auth-subtitle" style={{ marginBottom: 0 }}>
                  Complete record of hospitals visited, attending physicians, tablets/prescriptions, referrals, and test reports.
                </p>
              </div>
            </div>

            <div className="admin-patient-banner">
              <div className="admin-patient-banner-left">
                <div className="admin-patient-avatar">
                  <UserAvatar
                    src={modalPatient.avatarUrl}
                    name={modalPatient.fullName}
                    email={modalPatient.email}
                    imgClassName="avatar-fill"
                    fallbackClassName="avatar-initial-fill"
                  />
                </div>
                <div>
                  <strong>{modalPatient.fullName || 'Registered Patient'}</strong>
                  <div className="admin-cell-sub">
                    {modalPatient.email || '—'}
                    {modalPatient.phone ? ` · ${modalPatient.phone}` : ''}
                  </div>
                </div>
              </div>

              <div className="admin-patient-chips">
                <span className="admin-meta-chip">
                  Blood Group: {modalPatient.bloodGroup || 'Not set'}
                </span>
                <span className="admin-meta-chip">
                  DOB: {formatDate(modalPatient.dateOfBirth)}
                </span>
                {modalPatient.emergencyContact && (
                  <span className="admin-meta-chip">
                    Emergency: {modalPatient.emergencyContact}
                  </span>
                )}
              </div>
            </div>

            {historyModal.loading ? (
              <div className="admin-empty-state">
                <p>Loading cross-hospital medical records, referrals, and reports...</p>
              </div>
            ) : historyModal.error ? (
              <div className="admin-alert admin-alert-error">
                <div className="admin-alert-main">
                  <AlertCircleIcon size={18} />
                  <span>{historyModal.error}</span>
                </div>
              </div>
            ) : (
              <div className="admin-history-sections">
                {/* Hospitals Visited */}
                <section className="admin-history-section">
                  <h4>Hospitals Visited ({modalHospitalsVisited.length})</h4>
                  {modalHospitalsVisited.length === 0 ? (
                    <div className="admin-empty-state" style={{ padding: '1rem' }}>
                      <p>No hospital visits recorded yet.</p>
                    </div>
                  ) : (
                    <div className="admin-hospitals-visited-grid">
                      {modalHospitalsVisited.map((hosp, idx) => (
                        <div key={hosp.hospitalKey || hosp.hospitalId || idx} className="admin-hospital-visit-mini">
                          <strong>{hosp.hospitalName}</strong>
                          <span>
                            {hosp.visitCount ?? 1} {hosp.visitCount === 1 ? 'visit' : 'visits'} · Last:{' '}
                            {formatDate(hosp.lastVisitDate)}
                          </span>
                          {hosp.doctorsConsulted?.length > 0 && (
                            <span>Doctors: {hosp.doctorsConsulted.join(', ')}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Clinical Timeline & Prescriptions / Tablets */}
                <section className="admin-history-section">
                  <h4>Visits, Diagnoses &amp; Tablets / Prescriptions ({modalTimeline.length})</h4>
                  {modalTimeline.length === 0 ? (
                    <div className="admin-empty-state" style={{ padding: '1rem' }}>
                      <p>No clinical visits or prescriptions recorded yet.</p>
                    </div>
                  ) : (
                    <div className="admin-history-list">
                      {modalTimeline.map((item, idx) => {
                        const statusInfo = STATUS_META[item.status] || STATUS_META.completed;
                        return (
                          <article key={item.id || idx} className="admin-history-item">
                            <div className="admin-history-item-top">
                              <div className="admin-history-badges">
                                <span className="admin-hospital-pill">
                                  <HospitalIcon size={13} />
                                  <span>{item.hospitalName || 'Hospital'}</span>
                                </span>
                                {item.tokenNumber != null && (
                                  <span className="admin-token-pill">Token #{item.tokenNumber}</span>
                                )}
                                <span className={`admin-status-pill admin-status-${statusInfo.tone}`}>
                                  {statusInfo.label}
                                </span>
                                {item.referredByDoctorName && (
                                  <span className="admin-referral-badge" style={{ marginTop: 0 }}>
                                    <NetworkIcon size={11} />
                                    <span>Referred by {item.referredByDoctorName}</span>
                                  </span>
                                )}
                              </div>
                              <span className="admin-sched-window">
                                <CalendarIcon size={13} />
                                {item.appointmentTime ? (
                                  <>
                                    <span>{formatDate(item.visitedAt || item.date || item.preferredDate)}</span>
                                    <span>·</span>
                                    <span>{formatTime(item.appointmentTime)}</span>
                                  </>
                                ) : (
                                  <span>{formatDateTime(item.visitedAt || item.date || item.preferredDate)}</span>
                                )}
                              </span>
                            </div>

                            <div>
                              <strong style={{ fontSize: '1rem' }}>
                                {item.title || item.diagnosis || item.diseaseTitle || 'Consultation'}
                              </strong>
                              <div
                                className="admin-cell-sub"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                              >
                                <StethoscopeIcon size={13} />
                                <strong>{item.doctorName || 'Doctor'}</strong>
                                {item.specialization ? ` · ${item.specialization}` : ''}
                              </div>
                            </div>

                            {item.prescription && (
                              <div className="admin-detail-box admin-detail-rx">
                                <span>Tablets / Prescription</span>
                                <p>{item.prescription}</p>
                              </div>
                            )}

                            {(item.notes || item.treatmentNotes) && (
                              <div className="admin-detail-box">
                                <span>Treatment &amp; Clinical Notes</span>
                                <p>{item.notes || item.treatmentNotes}</p>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Referrals */}
                <section className="admin-history-section">
                  <h4>Specialist Referrals ({modalReferrals.length})</h4>
                  {modalReferrals.length === 0 ? (
                    <div className="admin-empty-state" style={{ padding: '1rem' }}>
                      <p>No specialist referrals logged for this patient.</p>
                    </div>
                  ) : (
                    <div className="admin-history-list">
                      {modalReferrals.map((ref, idx) => (
                        <article key={ref.id || idx} className="admin-history-item">
                          <div className="admin-history-item-top">
                            <div className="admin-history-badges">
                              <span className="admin-referral-badge" style={{ marginTop: 0 }}>
                                <NetworkIcon size={12} />
                                <span>{ref.targetSpecialization || 'Specialist Referral'}</span>
                              </span>
                              <span className="admin-hospital-pill">
                                {ref.fromHospitalName} → {ref.toHospitalName}
                              </span>
                              {ref.referredAppointmentTokenNumber != null && (
                                <span className="admin-token-pill">
                                  Token #{ref.referredAppointmentTokenNumber}
                                </span>
                              )}
                            </div>
                            <span className="admin-sched-window">
                              <ClockIcon size={13} />
                              <span>{formatDateTime(ref.referredAt)}</span>
                            </span>
                          </div>
                          <div>
                            <strong>
                              {ref.fromDoctorName || 'Referring Doctor'} → {ref.toDoctorName || 'Target Specialist'}
                            </strong>
                            {ref.reason && <p className="admin-cell-sub" style={{ fontSize: '0.84rem' }}>{ref.reason}</p>}
                          </div>
                          {ref.notes && (
                            <div className="admin-detail-box">
                              <span>Referral Notes</span>
                              <p>{ref.notes}</p>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {/* Test Reports */}
                <section className="admin-history-section">
                  <h4>Diagnostic &amp; Test Reports ({modalReports.length})</h4>
                  {modalReports.length === 0 ? (
                    <div className="admin-empty-state" style={{ padding: '1rem' }}>
                      <p>No diagnostic or lab test reports recorded for this patient.</p>
                    </div>
                  ) : (
                    <div className="admin-history-list">
                      {modalReports.map((rep, idx) => (
                        <article key={rep.id || idx} className="admin-history-item">
                          <div className="admin-history-item-top">
                            <div className="admin-history-badges">
                              <span className="admin-spec-pill">{rep.reportCategory || 'Lab Test'}</span>
                              <span className="admin-hospital-pill">
                                <HospitalIcon size={13} />
                                <span>{rep.hospitalName || 'Hospital'}</span>
                              </span>
                            </div>
                            <span className="admin-sched-window">
                              <CalendarIcon size={13} />
                              <span>{formatDateTime(rep.testedAt)}</span>
                            </span>
                          </div>

                          <div>
                            <strong style={{ fontSize: '0.98rem' }}>{rep.reportTitle}</strong>
                            {rep.doctorName && (
                              <div className="admin-cell-sub">Ordered / Reviewed by {rep.doctorName}</div>
                            )}
                          </div>

                          {rep.testResults && (
                            <div className="admin-detail-box">
                              <span>Test Results</span>
                              <p>{rep.testResults}</p>
                            </div>
                          )}

                          {rep.findingsSummary && (
                            <div className="admin-detail-box admin-detail-rx">
                              <span>Findings Summary</span>
                              <p>{rep.findingsSummary}</p>
                            </div>
                          )}

                          {rep.reportUrl && (
                            <div>
                              <a
                                href={rep.reportUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-secondary btn-sm"
                              >
                                Open External Report Document
                              </a>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Hospital Modal */}
      {addHospitalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => !addingHospital && setAddHospitalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-hospital-title"
        >
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close-btn"
              disabled={addingHospital}
              onClick={() => setAddHospitalOpen(false)}
              aria-label="Close add hospital modal"
            >
              <CloseIcon size={20} />
            </button>

            <div className="modal-badge">
              <HospitalIcon size={16} />
              <span>Central Facility Registry</span>
            </div>

            <h3 id="add-hospital-title" className="modal-title">
              Register New Hospital
            </h3>
            <p className="auth-subtitle">
              Add a medical facility directly to the centralized hospital database so doctors can publish schedules there.
            </p>

            {hospitalFormError && (
              <div className="admin-alert admin-alert-error" style={{ marginBottom: '1rem' }}>
                <div className="admin-alert-main">
                  <AlertCircleIcon size={18} />
                  <span>{hospitalFormError}</span>
                </div>
              </div>
            )}

            <form className="admin-form-stack" onSubmit={handleAddHospitalSubmit}>
              <label className="admin-field">
                <span>Hospital Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Narayana Multi-Specialty Institute"
                  value={hospitalForm.hospitalName}
                  onChange={(e) =>
                    setHospitalForm((prev) => ({ ...prev, hospitalName: e.target.value }))
                  }
                />
              </label>

              <label className="admin-field">
                <span>Registration Number *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. REG-IND-2026-09"
                  value={hospitalForm.registrationNumber}
                  onChange={(e) =>
                    setHospitalForm((prev) => ({ ...prev, registrationNumber: e.target.value }))
                  }
                />
              </label>

              <label className="admin-field">
                <span>Facility Address</span>
                <input
                  type="text"
                  placeholder="Street, City, State"
                  value={hospitalForm.address}
                  onChange={(e) =>
                    setHospitalForm((prev) => ({ ...prev, address: e.target.value }))
                  }
                />
              </label>

              <label className="admin-field">
                <span>Contact Phone</span>
                <input
                  type="tel"
                  placeholder="+91 80 4455 7788"
                  value={hospitalForm.contactPhone}
                  onChange={(e) =>
                    setHospitalForm((prev) => ({ ...prev, contactPhone: e.target.value }))
                  }
                />
              </label>

              <div className="modal-actions-row" style={{ marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={addingHospital}
                  onClick={() => setAddHospitalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addingHospital}>
                  {addingHospital ? 'Registering Hospital...' : 'Add Hospital'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
