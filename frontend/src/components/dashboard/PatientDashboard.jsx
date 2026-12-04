import React, { useMemo, useState } from 'react';
import {
  ActivityIcon,
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  HospitalIcon,
  LockIcon,
  SearchIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import { cancelAppointmentRequest, createAppointmentRequest } from '../../services/dashboardApi';
import TimelineView from './TimelineView';
import { formatDisplayDate, getTodayIsoDate, STATUS_META } from './dashboardUtils';

const TIME_SLOTS = [
  '09:00 AM - 10:30 AM',
  '10:30 AM - 12:00 PM',
  '02:00 PM - 04:00 PM',
  '04:30 PM - 06:30 PM',
];

export default function PatientDashboard({ data, doctors = [], onRefresh }) {
  const [activeTab, setActiveTab] = useState('appointments');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState(doctors[0]?.id || '');
  const [diseaseTitle, setDiseaseTitle] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [preferredDate, setPreferredDate] = useState(getTodayIsoDate);
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const filteredDoctors = useMemo(() => {
    const query = doctorSearch.trim().toLowerCase();
    if (!query) return doctors;
    return doctors.filter(
      (doc) =>
        doc.fullName.toLowerCase().includes(query) ||
        doc.specialization.toLowerCase().includes(query) ||
        doc.hospitalName.toLowerCase().includes(query)
    );
  }, [doctors, doctorSearch]);

  const effectiveDoctorId =
    doctors.some((d) => d.id === selectedDoctorId) ? selectedDoctorId : doctors[0]?.id || '';
  const selectedDoctor = doctors.find((d) => d.id === effectiveDoctorId) || null;

  const stats = data?.stats || {};
  const appointments = data?.appointments || [];
  const previousHospitals = data?.previousHospitals || [];
  const timeline = data?.timeline || [];

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!effectiveDoctorId) {
      setFeedback({ type: 'error', message: 'Please select a doctor first.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      await createAppointmentRequest({
        doctorId: effectiveDoctorId,
        diseaseTitle,
        symptoms,
        preferredDate,
        preferredTime,
      });
      setDiseaseTitle('');
      setSymptoms('');
      setFeedback({
        type: 'success',
        message: `Appointment request sent to ${selectedDoctor?.fullName} (${selectedDoctor?.hospitalName}).`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not submit appointment request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (appointmentId) => {
    setCancellingId(appointmentId);
    setFeedback(null);
    try {
      await cancelAppointmentRequest(appointmentId);
      setFeedback({ type: 'success', message: 'Pending appointment request cancelled.' });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to cancel appointment.' });
    } finally {
      setCancellingId('');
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
            <span className="kpi-label">Accepted Visits</span>
            <strong className="kpi-value">{stats.acceptedCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-blue">
            <ActivityIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Completed Care</span>
            <strong className="kpi-value">{stats.completedCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-slate">
            <HospitalIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Hospitals Visited</span>
            <strong className="kpi-value">{stats.hospitalsVisitedCount ?? 0}</strong>
          </div>
        </div>
      </div>

      <div className="dash-tabs-bar">
        <div className="dash-tabs">
          <button
            type="button"
            className={`dash-tab ${activeTab === 'appointments' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            Book & Manage Appointments
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'history' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Previous Hospitals & History ({previousHospitals.length})
          </button>
        </div>

        <div className="privacy-pill">
          <LockIcon size={14} />
          <span>Self-History Only · Cross-Patient & Caseload Data Masked</span>
        </div>
      </div>

      {feedback && (
        <div className={`dash-alert dash-alert-${feedback.type}`}>
          {feedback.type === 'error' ? <AlertCircleIcon size={18} /> : <CheckCircleIcon size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {activeTab === 'appointments' ? (
        <div className="patient-workspace-grid">
          {/* Booking Form */}
          <section className="dash-card">
            <div className="dash-card-header">
              <div>
                <h3>Request Doctor Appointment</h3>
                <p>Select a doctor and specify the new disease or condition requiring care.</p>
              </div>
            </div>

            <form className="dash-form" onSubmit={handleBookAppointment}>
              <div className="dash-search-box">
                <SearchIcon size={16} />
                <input
                  type="text"
                  placeholder="Search doctor, specialization, or hospital..."
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                />
              </div>

              <div className="doctor-picker-list" role="radiogroup" aria-label="Select a doctor">
                {filteredDoctors.length === 0 ? (
                  <div className="dash-empty-compact">
                    No matching doctors available right now.
                  </div>
                ) : (
                  filteredDoctors.map((doc) => {
                    const isSelected = doc.id === effectiveDoctorId;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`doctor-pick-card ${isSelected ? 'doctor-pick-selected' : ''}`}
                        onClick={() => setSelectedDoctorId(doc.id)}
                      >
                        <div className="doctor-pick-avatar">
                          {doc.avatarUrl ? (
                            <img src={doc.avatarUrl} alt={doc.fullName} />
                          ) : (
                            <span>{doc.fullName.charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="doctor-pick-info">
                          <strong>{doc.fullName}</strong>
                          <span>
                            {doc.specialization} · {doc.hospitalName}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedDoctor && (
                <div className="selected-doctor-summary">
                  <StethoscopeIcon size={16} />
                  <span>
                    Booking with <strong>{selectedDoctor.fullName}</strong> ({selectedDoctor.specialization}) at{' '}
                    <strong>{selectedDoctor.hospitalName}</strong>
                  </span>
                </div>
              )}

              <label className="dash-field">
                <span>New Disease / Condition *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Persistent chest discomfort, Seasonal fever, Migraine"
                  value={diseaseTitle}
                  onChange={(e) => setDiseaseTitle(e.target.value)}
                />
              </label>

              <label className="dash-field">
                <span>Symptoms & Context (Optional)</span>
                <textarea
                  rows={3}
                  placeholder="Describe duration, severity, or relevant background..."
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                />
              </label>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Preferred Date *</span>
                  <input
                    type="date"
                    required
                    min={getTodayIsoDate()}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                  />
                </label>

                <label className="dash-field">
                  <span>Preferred Time Slot</span>
                  <select value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)}>
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="submit"
                className="btn btn-primary dash-submit-btn"
                disabled={submitting || doctors.length === 0}
              >
                {submitting ? 'Submitting Request...' : 'Send Appointment Request'}
              </button>
            </form>
          </section>

          {/* My Appointments List */}
          <section className="dash-card">
            <div className="dash-card-header">
              <div>
                <h3>My Appointments</h3>
                <p>Track acceptance status, hospital details, and doctor feedback.</p>
              </div>
              <span className="dash-count-badge">{appointments.length} Total</span>
            </div>

            {appointments.length === 0 ? (
              <div className="dash-empty-state">
                <CalendarIcon size={24} />
                <p>No appointments yet. Request your first consultation on the left.</p>
              </div>
            ) : (
              <div className="appointment-cards-stack">
                {appointments.map((appt) => {
                  const statusInfo = STATUS_META[appt.status] || STATUS_META.pending;
                  return (
                    <article key={appt.id} className="appointment-item-card">
                      <div className="appointment-item-top">
                        <div>
                          <h4>{appt.diseaseTitle}</h4>
                          <p className="appointment-subline">
                            <strong>{appt.doctor?.fullName || 'Assigned Doctor'}</strong>
                            {appt.doctor?.specialization ? ` · ${appt.doctor.specialization}` : ''}
                          </p>
                        </div>
                        <span className={`status-pill status-${statusInfo.tone}`}>
                          {statusInfo.label}
                        </span>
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

                      {appt.doctorNotes && (
                        <div className="doctor-note-callout">
                          <span>Doctor Note:</span> {appt.doctorNotes}
                        </div>
                      )}

                      {appt.status === 'pending' && (
                        <div className="appointment-card-footer">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleCancel(appt.id)}
                            disabled={cancellingId === appt.id}
                          >
                            {cancellingId === appt.id ? 'Cancelling...' : 'Cancel Request'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <TimelineView
          hospitalsVisited={previousHospitals}
          timeline={timeline}
          emptyHospitalsText="You have no accepted or completed hospital visits yet. Once a doctor accepts or completes your appointment, the hospital will appear here."
          emptyTimelineText="Your medical history timeline will appear here as appointments are accepted and completed."
        />
      )}
    </div>
  );
}
