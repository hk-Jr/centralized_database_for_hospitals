import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIcon,
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  HospitalIcon,
  PatientIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../icons/Icons';
import {
  completeAppointmentWithRecord,
  fetchDoctorPatientTimeline,
  respondToAppointmentRequest,
} from '../../services/dashboardApi';
import TimelineView from './TimelineView';
import { formatDisplayDate, STATUS_META } from './dashboardUtils';

export default function DoctorDashboard({ data, onRefresh }) {
  const [activeTab, setActiveTab] = useState('queue');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [respondingId, setRespondingId] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Complete Consultation Modal / Form State
  const [completingAppt, setCompletingAppt] = useState(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [prescription, setPrescription] = useState('');
  const [treatmentNotes, setTreatmentNotes] = useState('');
  const [savingRecord, setSavingRecord] = useState(false);

  // Patient Timeline State
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [timelineState, setTimelineState] = useState({
    loadedFor: '',
    error: '',
    data: null,
  });

  const stats = data?.stats || {};
  const pendingRequests = data?.pendingRequests || [];
  const acceptedAppointments = data?.acceptedAppointments || [];
  const recentHistory = data?.recentHistory || [];
  const treatedPatients = useMemo(() => data?.treatedPatients || [], [data?.treatedPatients]);

  const effectivePatientId = useMemo(() => {
    if (selectedPatientId && treatedPatients.some((p) => p.patientId === selectedPatientId)) {
      return selectedPatientId;
    }
    return treatedPatients[0]?.patientId || '';
  }, [selectedPatientId, treatedPatients]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return treatedPatients;
    return treatedPatients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.latestDisease || '').toLowerCase().includes(q)
    );
  }, [treatedPatients, patientSearch]);

  useEffect(() => {
    if (activeTab !== 'patients' || !effectivePatientId) return;
    let active = true;

    fetchDoctorPatientTimeline(effectivePatientId)
      .then((res) => {
        if (!active) return;
        setTimelineState({ loadedFor: effectivePatientId, error: '', data: res });
      })
      .catch((err) => {
        if (!active) return;
        setTimelineState({
          loadedFor: effectivePatientId,
          error: err.message || 'Unable to load patient timeline.',
          data: null,
        });
      });

    return () => {
      active = false;
    };
  }, [activeTab, effectivePatientId, data]);

  const isTimelineLoading =
    activeTab === 'patients' &&
    Boolean(effectivePatientId) &&
    timelineState.loadedFor !== effectivePatientId;

  const handleDecision = async (appointmentId, action) => {
    setRespondingId(`${appointmentId}:${action}`);
    setFeedback(null);
    try {
      await respondToAppointmentRequest(appointmentId, {
        action,
        doctorNotes: noteDrafts[appointmentId] || '',
      });
      setFeedback({
        type: 'success',
        message:
          action === 'accept'
            ? 'Appointment accepted. You now have authorized access to this patient’s cross-hospital timeline.'
            : 'Appointment request rejected.',
      });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update request.' });
    } finally {
      setRespondingId('');
    }
  };

  const openPatientTimeline = (patientId) => {
    setSelectedPatientId(patientId);
    setActiveTab('patients');
  };

  const openCompleteModal = (appt) => {
    setCompletingAppt(appt);
    setDiagnosis(appt.diseaseTitle || '');
    setPrescription('');
    setTreatmentNotes(appt.doctorNotes || '');
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    if (!completingAppt) return;
    setSavingRecord(true);
    setFeedback(null);

    try {
      await completeAppointmentWithRecord(completingAppt.id, {
        diagnosis,
        prescription,
        treatmentNotes,
      });
      setCompletingAppt(null);
      setFeedback({
        type: 'success',
        message: 'Clinical record saved to Supabase and appointment marked completed.',
      });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save clinical record.' });
    } finally {
      setSavingRecord(false);
    }
  };

  return (
    <div className="role-dashboard">
      <div className="dash-kpi-grid">
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-amber">
            <ClockIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Pending Requests</span>
            <strong className="kpi-value">{stats.pendingCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-teal">
            <CheckCircleIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Accepted Active</span>
            <strong className="kpi-value">{stats.acceptedCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-blue">
            <PatientIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Treated / Authorized</span>
            <strong className="kpi-value">{stats.treatedPatientsCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-slate">
            <ActivityIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Completed Visits</span>
            <strong className="kpi-value">{stats.completedCount ?? 0}</strong>
          </div>
        </div>
      </div>

      <div className="dash-tabs-bar">
        <div className="dash-tabs">
          <button
            type="button"
            className={`dash-tab ${activeTab === 'queue' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('queue')}
          >
            Appointments & Requests ({pendingRequests.length} Pending)
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'patients' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('patients')}
          >
            Treated Patients & Timelines ({treatedPatients.length})
          </button>
        </div>

        <div className="privacy-pill">
          <ShieldCheckIcon size={14} />
          <span>
            {data?.doctorProfile?.hospitalName || 'Affiliated Practice'} · Authorized Treatment Scope
          </span>
        </div>
      </div>

      {feedback && (
        <div className={`dash-alert dash-alert-${feedback.type}`}>
          {feedback.type === 'error' ? <AlertCircleIcon size={18} /> : <CheckCircleIcon size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {activeTab === 'queue' ? (
        <div className="doctor-queue-stack">
          {/* Pending Requests */}
          <section className="dash-card">
            <div className="dash-card-header">
              <div>
                <h3>Incoming Patient Requests</h3>
                <p>Accepting grants authorized treatment access to view the patient’s cross-hospital timeline.</p>
              </div>
              <span className="dash-count-badge">{pendingRequests.length} Pending</span>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="dash-empty-state">
                <ClockIcon size={24} />
                <p>No pending appointment requests right now.</p>
              </div>
            ) : (
              <div className="appointment-cards-stack">
                {pendingRequests.map((appt) => (
                  <article key={appt.id} className="appointment-item-card">
                    <div className="appointment-item-top">
                      <div className="patient-header-row">
                        <div className="mini-avatar">
                          {appt.patient?.avatarUrl ? (
                            <img src={appt.patient.avatarUrl} alt={appt.patient.fullName} />
                          ) : (
                            <span>{(appt.patient?.fullName || 'P').charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <h4>{appt.diseaseTitle}</h4>
                          <p className="appointment-subline">
                            <strong>{appt.patient?.fullName}</strong>
                            {appt.patient?.bloodGroup ? ` · Blood Group: ${appt.patient.bloodGroup}` : ''}
                            {appt.patient?.phone ? ` · ${appt.patient.phone}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="status-pill status-warning">Pending Review</span>
                    </div>

                    <div className="appointment-meta-chips">
                      <span className="hospital-pill">
                        <HospitalIcon size={13} />
                        <span>{appt.hospitalName}</span>
                      </span>
                      <span className="meta-chip">
                        <CalendarIcon size={13} />
                        <span>{formatDisplayDate(appt.preferredDate)}</span>
                      </span>
                      {appt.preferredTime && (
                        <span className="meta-chip">
                          <ClockIcon size={13} />
                          <span>{appt.preferredTime}</span>
                        </span>
                      )}
                    </div>

                    {appt.symptoms && <p className="appointment-symptoms">{appt.symptoms}</p>}

                    <div className="doctor-decision-row">
                      <input
                        type="text"
                        className="doctor-note-input"
                        placeholder="Optional response note or instruction for patient..."
                        value={noteDrafts[appt.id] || ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [appt.id]: e.target.value }))
                        }
                      />
                      <div className="decision-btn-group">
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-sm"
                          disabled={Boolean(respondingId)}
                          onClick={() => handleDecision(appt.id, 'reject')}
                        >
                          {respondingId === `${appt.id}:reject` ? 'Rejecting...' : 'Reject'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={Boolean(respondingId)}
                          onClick={() => handleDecision(appt.id, 'accept')}
                        >
                          {respondingId === `${appt.id}:accept` ? 'Accepting...' : 'Accept'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Accepted Active Consultations */}
          <section className="dash-card">
            <div className="dash-card-header">
              <div>
                <h3>Accepted Active Consultations</h3>
                <p>Inspect patient history across hospitals or complete the consultation with a clinical record.</p>
              </div>
              <span className="dash-count-badge">{acceptedAppointments.length} Active</span>
            </div>

            {acceptedAppointments.length === 0 ? (
              <div className="dash-empty-state">
                <CheckCircleIcon size={24} />
                <p>No active accepted consultations right now.</p>
              </div>
            ) : (
              <div className="appointment-cards-stack">
                {acceptedAppointments.map((appt) => (
                  <article key={appt.id} className="appointment-item-card">
                    <div className="appointment-item-top">
                      <div>
                        <h4>{appt.diseaseTitle}</h4>
                        <p className="appointment-subline">
                          <strong>{appt.patient?.fullName}</strong> ·{' '}
                          {formatDisplayDate(appt.preferredDate)}
                          {appt.preferredTime ? ` (${appt.preferredTime})` : ''}
                        </p>
                      </div>
                      <span className="status-pill status-teal">Accepted</span>
                    </div>

                    {appt.symptoms && <p className="appointment-symptoms">{appt.symptoms}</p>}

                    <div className="appointment-card-footer">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openPatientTimeline(appt.patientId)}
                      >
                        View Cross-Hospital Timeline
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openCompleteModal(appt)}
                      >
                        <FileTextIcon size={15} />
                        <span>Complete & Log Record</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {recentHistory.length > 0 && (
            <section className="dash-card">
              <div className="dash-card-header">
                <div>
                  <h3>Completed & Closed Requests</h3>
                  <p>Recent consultations and rejected/cancelled requests.</p>
                </div>
              </div>
              <div className="appointment-cards-stack">
                {recentHistory.slice(0, 6).map((appt) => {
                  const statusInfo = STATUS_META[appt.status] || STATUS_META.completed;
                  return (
                    <article key={appt.id} className="appointment-item-card compact-card">
                      <div className="appointment-item-top">
                        <div>
                          <h4>{appt.diseaseTitle}</h4>
                          <p className="appointment-subline">
                            <strong>{appt.patient?.fullName}</strong> · {formatDisplayDate(appt.preferredDate)}
                          </p>
                        </div>
                        <div className="compact-card-actions">
                          <span className={`status-pill status-${statusInfo.tone}`}>
                            {statusInfo.label}
                          </span>
                          {appt.status === 'completed' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openPatientTimeline(appt.patientId)}
                            >
                              Timeline
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Patients & Cross-Hospital Timeline Tab */
        <div className="doctor-patients-split">
          <aside className="dash-card patients-sidebar-card">
            <div className="dash-card-header">
              <div>
                <h3>Authorized Patients</h3>
                <p>Patients you have accepted or treated.</p>
              </div>
            </div>

            <div className="dash-search-box">
              <SearchIcon size={16} />
              <input
                type="text"
                placeholder="Search patient or condition..."
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
              />
            </div>

            {filteredPatients.length === 0 ? (
              <div className="dash-empty-compact">
                No treated or accepted patients match yet. Accept an appointment request first.
              </div>
            ) : (
              <div className="patients-list">
                {filteredPatients.map((patient) => {
                  const isSelected = patient.patientId === effectivePatientId;
                  return (
                    <button
                      key={patient.patientId}
                      type="button"
                      className={`patient-list-item ${isSelected ? 'patient-list-selected' : ''}`}
                      onClick={() => setSelectedPatientId(patient.patientId)}
                    >
                      <div className="mini-avatar">
                        {patient.avatarUrl ? (
                          <img src={patient.avatarUrl} alt={patient.fullName} />
                        ) : (
                          <span>{patient.fullName.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="patient-list-info">
                        <strong>{patient.fullName}</strong>
                        <span>
                          {patient.latestDisease} · {patient.visitCount}{' '}
                          {patient.visitCount === 1 ? 'visit' : 'visits'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          <section className="patient-timeline-pane">
            {!effectivePatientId ? (
              <div className="dash-card">
                <div className="dash-empty-state">
                  <PatientIcon size={28} />
                  <p>
                    Once you accept or complete a patient appointment, select the patient on the left to inspect all hospitals and doctors they have visited.
                  </p>
                </div>
              </div>
            ) : isTimelineLoading ? (
              <div className="dash-card">
                <div className="dash-empty-state">
                  <p>Loading patient’s cross-hospital medical timeline...</p>
                </div>
              </div>
            ) : timelineState.error ? (
              <div className="dash-alert dash-alert-error">
                <AlertCircleIcon size={18} />
                <span>{timelineState.error}</span>
              </div>
            ) : timelineState.data ? (
              <div className="timeline-section-stack">
                <div className="dash-card patient-profile-header-card">
                  <div className="patient-header-row">
                    <div className="patient-header-avatar">
                      {timelineState.data.patient.avatarUrl ? (
                        <img
                          src={timelineState.data.patient.avatarUrl}
                          alt={timelineState.data.patient.fullName}
                        />
                      ) : (
                        <span>
                          {timelineState.data.patient.fullName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div>
                      <h3>{timelineState.data.patient.fullName}</h3>
                      <p className="appointment-subline">
                        {timelineState.data.patient.email}
                        {timelineState.data.patient.phone
                          ? ` · ${timelineState.data.patient.phone}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="patient-vitals-chips">
                    <span className="meta-chip">
                      Blood Group: {timelineState.data.patient.bloodGroup || 'Not set'}
                    </span>
                    <span className="meta-chip">
                      DOB: {formatDisplayDate(timelineState.data.patient.dateOfBirth)}
                    </span>
                    <span className="meta-chip">
                      Total Authorized Visits: {timelineState.data.totalVisits}
                    </span>
                  </div>
                </div>

                <TimelineView
                  hospitalsVisited={timelineState.data.hospitalsVisited}
                  timeline={timelineState.data.timeline}
                  emptyHospitalsText="No hospital visits recorded for this patient yet."
                  emptyTimelineText="No completed or accepted visits recorded on this patient's timeline yet."
                />
              </div>
            ) : null}
          </section>
        </div>
      )}

      {/* Complete Consultation & Save Clinical Record Modal */}
      {completingAppt && (
        <div
          className="modal-backdrop"
          onClick={() => !savingRecord && setCompletingAppt(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-record-title"
        >
          <div className="modal-container auth-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-badge">
              <FileTextIcon size={18} className="modal-badge-icon" />
              <span>Record Clinical Consultation</span>
            </div>

            <h3 id="complete-record-title" className="modal-title">
              Complete Visit · {completingAppt.patient?.fullName}
            </h3>
            <p className="auth-subtitle">
              Saving this clinical record logs the diagnosis and prescription to the centralized patient timeline under{' '}
              <strong>{completingAppt.hospitalName}</strong>.
            </p>

            <form className="dash-form" onSubmit={handleSaveRecord}>
              <label className="dash-field">
                <span>Confirmed Diagnosis *</span>
                <input
                  type="text"
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Enter confirmed clinical diagnosis"
                />
              </label>

              <label className="dash-field">
                <span>Prescription / Medications</span>
                <textarea
                  rows={2}
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder="e.g. Tab. Paracetamol 500mg twice daily for 3 days"
                />
              </label>

              <label className="dash-field">
                <span>Treatment & Follow-up Notes</span>
                <textarea
                  rows={3}
                  value={treatmentNotes}
                  onChange={(e) => setTreatmentNotes(e.target.value)}
                  placeholder="Clinical observations, lab recommendations, follow-up instructions..."
                />
              </label>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingRecord}
                  onClick={() => setCompletingAppt(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingRecord}>
                  {savingRecord ? 'Saving Record...' : 'Save Record & Complete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
