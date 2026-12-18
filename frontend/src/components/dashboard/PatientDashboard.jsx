import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  HospitalIcon,
  LockIcon,
  RefreshIcon,
  SearchIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import {
  cancelAppointmentRequest,
  createAppointmentRequest,
  createPatientReport,
  fetchAvailableDoctorSlots,
  fetchHospitalsList,
  fetchPatientReports,
} from '../../services/dashboardApi';
import TimelineView from './TimelineView';
import UserAvatar from '../icons/UserAvatar';
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTime,
  formatTimeRange,
  getNowLocalDateTimeInput,
  getTodayIsoDate,
  normalizeTimeForInput,
  REPORT_CATEGORIES,
  SPECIALIZATIONS,
  STATUS_META,
  suggestSpecialization,
} from './dashboardUtils';

const QUICK_CONDITIONS = [
  'Heart problem / chest pain',
  'Skin rash',
  'Anxiety',
  'Knee pain',
  'Fever',
];

export default function PatientDashboard({ data, doctors = [], onRefresh }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [diseaseTitle, setDiseaseTitle] = useState('');
  const [specializationOverride, setSpecializationOverride] = useState('');
  const [preferredDate, setPreferredDate] = useState(getTodayIsoDate);
  const [preferredTime, setPreferredTime] = useState('');
  const [symptoms, setSymptoms] = useState('');

  const [slotSearchState, setSlotSearchState] = useState({
    loading: false,
    error: '',
    detectedSpecialization: '',
    slots: [],
  });
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [bookingConfirmation, setBookingConfirmation] = useState(null);

  // Reports tab state
  const [reportsState, setReportsState] = useState({ forData: null, items: null });
  const [reportsLoading, setReportsLoading] = useState(false);
  const [hospitals, setHospitals] = useState([]);
  const [showAddReport, setShowAddReport] = useState(false);
  const [savingReport, setSavingReport] = useState(false);
  const [reportForm, setReportForm] = useState({
    reportTitle: '',
    reportCategory: REPORT_CATEGORIES[0],
    hospitalId: '',
    customHospitalName: '',
    testedAt: getNowLocalDateTimeInput(),
    testResults: '',
    findingsSummary: '',
    reportUrl: '',
  });

  const stats = data?.stats || {};
  const appointments = useMemo(() => data?.appointments || [], [data?.appointments]);
  const medicalRecords = useMemo(() => data?.medicalRecords || [], [data?.medicalRecords]);
  const previousHospitals = useMemo(
    () => data?.previousHospitals || [],
    [data?.previousHospitals]
  );
  const timeline = useMemo(() => data?.timeline || [], [data?.timeline]);
  const referrals = useMemo(() => data?.referrals || [], [data?.referrals]);
  const reports = useMemo(() => {
    if (reportsState.forData === data && reportsState.items !== null) {
      return reportsState.items;
    }
    return data?.reports || [];
  }, [reportsState, data]);

  const recordByAppointmentId = useMemo(() => {
    const map = new Map();
    for (const rec of medicalRecords) {
      if (rec.appointmentId) {
        map.set(rec.appointmentId, rec);
      }
    }
    return map;
  }, [medicalRecords]);

  const localDetectedSpec = useMemo(
    () => suggestSpecialization(diseaseTitle),
    [diseaseTitle]
  );

  const loadAvailableSlots = useCallback(
    async ({ disease, specialization, date, time }) => {
      setSlotSearchState((prev) => ({ ...prev, loading: true, error: '' }));
      try {
        const res = await fetchAvailableDoctorSlots({
          disease: (disease || '').trim(),
          specialization: specialization || '',
          date: date || getTodayIsoDate(),
          time: normalizeTimeForInput(time),
        });
        const slots = res?.slots || [];
        setSlotSearchState({
          loading: false,
          error: '',
          detectedSpecialization: res?.detectedSpecialization || '',
          slots,
        });
        setSelectedScheduleId((prev) => {
          if (prev && slots.some((s) => s.scheduleId === prev && s.spotsRemaining > 0)) {
            return prev;
          }
          const firstOpen = slots.find((s) => s.spotsRemaining > 0) || slots[0];
          return firstOpen?.scheduleId || '';
        });
      } catch (err) {
        setSlotSearchState({
          loading: false,
          error: err.message || 'Unable to fetch available doctor schedules.',
          detectedSpecialization: '',
          slots: [],
        });
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAvailableSlots({
        disease: diseaseTitle,
        specialization: specializationOverride,
        date: preferredDate,
        time: preferredTime,
      });
    }, 220);

    return () => clearTimeout(timer);
  }, [
    diseaseTitle,
    specializationOverride,
    preferredDate,
    preferredTime,
    loadAvailableSlots,
  ]);

  const loadReportsAndHospitals = useCallback(async () => {
    setReportsLoading(true);
    try {
      const [repRes, hospRes] = await Promise.all([
        fetchPatientReports(),
        hospitals.length === 0 ? fetchHospitalsList() : Promise.resolve(null),
      ]);
      if (repRes?.reports) {
        setReportsState({ forData: data, items: repRes.reports });
      }
      if (hospRes?.hospitals) {
        setHospitals(hospRes.hospitals);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to load diagnostic reports.',
      });
    } finally {
      setReportsLoading(false);
    }
  }, [data, hospitals.length]);

  useEffect(() => {
    if (activeTab !== 'reports' && activeTab !== 'overview') return;
    let active = true;

    Promise.all([
      activeTab === 'reports' ? fetchPatientReports() : Promise.resolve(null),
      hospitals.length === 0 ? fetchHospitalsList() : Promise.resolve(null),
    ])
      .then(([repRes, hospRes]) => {
        if (!active) return;
        if (repRes?.reports) {
          setReportsState({ forData: data, items: repRes.reports });
        }
        if (hospRes?.hospitals) {
          setHospitals(hospRes.hospitals);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (activeTab === 'reports') {
          setFeedback({
            type: 'error',
            message: err.message || 'Unable to load diagnostic reports.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, data, hospitals.length]);

  const selectedSlot = useMemo(
    () =>
      slotSearchState.slots.find((s) => s.scheduleId === selectedScheduleId) || null,
    [slotSearchState.slots, selectedScheduleId]
  );

  const effectiveSpecializationLabel =
    specializationOverride ||
    slotSearchState.detectedSpecialization ||
    localDetectedSpec;

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!diseaseTitle.trim()) {
      setFeedback({
        type: 'error',
        message: 'Please enter the main disease or condition first.',
      });
      return;
    }
    if (!selectedSlot) {
      setFeedback({
        type: 'error',
        message: 'Please select an available doctor schedule slot.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    setBookingConfirmation(null);

    const apptDate = selectedSlot.scheduleDate || preferredDate;
    const apptTime24 =
      normalizeTimeForInput(preferredTime) ||
      normalizeTimeForInput(selectedSlot.startTime);
    const apptTimeLabel = preferredTime
      ? formatDisplayTime(preferredTime)
      : formatTimeRange(selectedSlot.startTime, selectedSlot.endTime);

    try {
      const res = await createAppointmentRequest({
        scheduleId: selectedSlot.scheduleId,
        doctorId: selectedSlot.doctorId,
        diseaseTitle: diseaseTitle.trim(),
        symptoms: symptoms.trim(),
        preferredDate: apptDate,
        appointmentTime: apptTime24,
        preferredTime: apptTimeLabel,
      });

      const created = res?.appointment || res || {};
      const confirmedToken =
        created.tokenNumber ?? selectedSlot.nextTokenNumber ?? 1;
      const confirmedDoctor =
        created.doctor?.fullName || selectedSlot.fullName || 'Doctor';
      const confirmedHospital =
        created.hospitalName || selectedSlot.hospitalName || 'Hospital';

      setBookingConfirmation({
        tokenNumber: confirmedToken,
        doctorName: confirmedDoctor,
        specialization:
          created.doctor?.specialization || selectedSlot.specialization,
        hospitalName: confirmedHospital,
        date: created.preferredDate || apptDate,
        time: created.appointmentTime || created.preferredTime || apptTimeLabel,
        diseaseTitle: created.diseaseTitle || diseaseTitle.trim(),
      });

      setDiseaseTitle('');
      setSymptoms('');
      await Promise.all([
        onRefresh(),
        loadAvailableSlots({
          disease: '',
          specialization: specializationOverride,
          date: preferredDate,
          time: preferredTime,
        }),
      ]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not confirm appointment.',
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
      setFeedback({ type: 'success', message: 'Appointment cancelled.' });
      await Promise.all([
        onRefresh(),
        loadAvailableSlots({
          disease: diseaseTitle,
          specialization: specializationOverride,
          date: preferredDate,
          time: preferredTime,
        }),
      ]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to cancel appointment.',
      });
    } finally {
      setCancellingId('');
    }
  };

  const handleCreateReport = async (e) => {
    e.preventDefault();
    const chosenHospital = hospitals.find((h) => h.id === reportForm.hospitalId);
    const resolvedHospitalName =
      reportForm.hospitalId === '__external__'
        ? reportForm.customHospitalName.trim()
        : chosenHospital?.hospitalName || reportForm.customHospitalName.trim();

    if (!reportForm.reportTitle.trim() || !reportForm.testResults.trim()) {
      setFeedback({
        type: 'error',
        message: 'Report title and test results are required.',
      });
      return;
    }

    if (!resolvedHospitalName) {
      setFeedback({
        type: 'error',
        message: 'Please select a hospital or enter an external lab/hospital name.',
      });
      return;
    }

    setSavingReport(true);
    setFeedback(null);
    try {
      await createPatientReport({
        hospitalId:
          reportForm.hospitalId && reportForm.hospitalId !== '__external__'
            ? reportForm.hospitalId
            : null,
        hospitalName: resolvedHospitalName,
        reportTitle: reportForm.reportTitle.trim(),
        reportCategory: reportForm.reportCategory,
        testResults: reportForm.testResults.trim(),
        findingsSummary: reportForm.findingsSummary.trim(),
        reportUrl: reportForm.reportUrl.trim() || null,
        testedAt: reportForm.testedAt
          ? new Date(reportForm.testedAt).toISOString()
          : new Date().toISOString(),
      });

      setReportForm({
        reportTitle: '',
        reportCategory: REPORT_CATEGORIES[0],
        hospitalId: '',
        customHospitalName: '',
        testedAt: getNowLocalDateTimeInput(),
        testResults: '',
        findingsSummary: '',
        reportUrl: '',
      });
      setShowAddReport(false);
      setFeedback({
        type: 'success',
        message: 'External diagnostic report added to your centralized record.',
      });
      await Promise.all([loadReportsAndHospitals(), onRefresh()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not save diagnostic report.',
      });
    } finally {
      setSavingReport(false);
    }
  };

  const acceptedCount =
    stats.acceptedCount ??
    appointments.filter((a) => a.status === 'accepted').length;
  const completedCount =
    stats.completedCount ??
    appointments.filter((a) => a.status === 'completed').length;

  const hasDisease = Boolean(diseaseTitle.trim());
  const hasSlotSelected = Boolean(selectedSlot);

  const renderStep1AppointmentsAndBooking = () => (
    <section className="flow-step-section" aria-labelledby="patient-step-1">
      <div className="flow-step-banner flow-step-banner-dark">
        <div className="flow-step-banner-left">
          <span className="flow-step-num">STEP 01</span>
          <div>
            <h2 id="patient-step-1" className="flow-step-title">
              Appointment List &amp; Instant Token Booking
            </h2>
            <p className="flow-step-sub">
              Start by reviewing your active tokens and completed visits, or book a new specialist slot on the right.
            </p>
          </div>
        </div>
        <span className="flow-step-pill">{appointments.length} Total Appointments</span>
      </div>

      <div className="patient-guided-grid">
        {/* LEFT / PRIMARY: My Appointment List (literally FIRST in order!) */}
        <section className="dash-card dash-card-accent-dark">
          <div className="dash-card-header">
            <div>
              <h3>APPOINTMENT LIST · YOUR TOKENS</h3>
              <p>
                Auto-accepted queue tokens, referral sources, doctor notes, and prescribed tablets.
              </p>
            </div>
            <span className="dash-count-badge">{appointments.length} Total</span>
          </div>

          {appointments.length === 0 ? (
            <div className="dash-empty-state">
              <CalendarIcon size={24} />
              <p>No appointments yet. Use the booking panel on the right to reserve your first token.</p>
            </div>
          ) : (
            <div className="appointment-cards-stack">
              {appointments.map((appt) => {
                const statusInfo = STATUS_META[appt.status] || STATUS_META.accepted;
                const referredByName =
                  appt.referredByDoctor?.fullName || appt.referredByDoctorName || '';
                const apptTimeDisplay = appt.appointmentTime
                  ? formatDisplayTime(appt.appointmentTime)
                  : appt.preferredTime
                    ? formatDisplayTime(appt.preferredTime)
                    : '';
                const canCancel =
                  appt.status === 'accepted' || appt.status === 'pending';
                const linkedRecord = recordByAppointmentId.get(appt.id);

                return (
                  <article
                    key={appt.id}
                    className="appointment-item-card appointment-item-card-bold"
                  >
                    <div className="appointment-item-top">
                      <div>
                        <div className="appointment-title-row">
                          {appt.tokenNumber != null && (
                            <span className="token-badge">Token #{appt.tokenNumber}</span>
                          )}
                          <h4>{appt.diseaseTitle}</h4>
                        </div>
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
                      {apptTimeDisplay && (
                        <span className="meta-chip">
                          <ClockIcon size={13} />
                          <span>{apptTimeDisplay}</span>
                        </span>
                      )}
                      {referredByName && (
                        <span className="referral-source-pill">
                          <ArrowRightIcon size={12} />
                          <span>Referred by {referredByName}</span>
                        </span>
                      )}
                    </div>

                    {appt.symptoms && <p className="appointment-symptoms">{appt.symptoms}</p>}

                    {linkedRecord?.prescription && (
                      <div className="timeline-detail-box timeline-prescription-box">
                        <span>Tablets / Prescription Given</span>
                        <p>{linkedRecord.prescription}</p>
                      </div>
                    )}

                    {(linkedRecord?.treatmentNotes || appt.doctorNotes) && (
                      <div className="doctor-note-callout">
                        <span>Doctor Note:</span> {linkedRecord?.treatmentNotes || appt.doctorNotes}
                      </div>
                    )}

                    {canCancel && (
                      <div className="appointment-card-footer">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleCancel(appt.id)}
                          disabled={cancellingId === appt.id}
                        >
                          {cancellingId === appt.id ? 'Cancelling...' : 'Cancel Appointment'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT: Smart Disease-to-Schedule Booking Form */}
        <section className="dash-card dash-card-accent-olive">
          <div className="dash-card-header">
            <div>
              <h3>Book Doctor Appointment</h3>
              <p>Follow the 3 quick sub-steps below for instant auto-accepted token confirmation.</p>
            </div>
          </div>

          <form className="dash-form" onSubmit={handleBookAppointment}>
            <div className="substep-pill-strip" aria-label="Booking sub-steps">
              <span className={`substep-pill ${hasDisease ? 'substep-pill-active' : ''}`}>
                1. Disease
              </span>
              <ArrowRightIcon size={12} />
              <span className={`substep-pill ${preferredDate ? 'substep-pill-active' : ''}`}>
                2. Date &amp; Time
              </span>
              <ArrowRightIcon size={12} />
              <span className={`substep-pill ${hasSlotSelected ? 'substep-pill-active' : ''}`}>
                3. Available Doctors &amp; Token #
              </span>
            </div>

            <label className="dash-field">
              <span>1. Main Disease / Condition *</span>
              <input
                type="text"
                required
                placeholder="e.g. Heart problem / chest pain, Skin rash, Anxiety, Knee pain"
                value={diseaseTitle}
                onChange={(e) => setDiseaseTitle(e.target.value)}
              />
            </label>

            <div className="quick-condition-chips">
              {QUICK_CONDITIONS.map((cond) => (
                <button
                  key={cond}
                  type="button"
                  className={`quick-chip-btn ${diseaseTitle === cond ? 'quick-chip-active' : ''}`}
                  onClick={() => setDiseaseTitle(cond)}
                >
                  {cond}
                </button>
              ))}
            </div>

            <label className="dash-field">
              <span>Specialization Override</span>
              <select
                value={specializationOverride}
                onChange={(e) => setSpecializationOverride(e.target.value)}
              >
                <option value="">
                  {localDetectedSpec
                    ? `Auto-detect (${localDetectedSpec})`
                    : 'Auto-detect from condition'}
                </option>
                {SPECIALIZATIONS.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </label>

            <div className="dash-form-row">
              <label className="dash-field">
                <span>2. Preferred Date *</span>
                <input
                  type="date"
                  required
                  min={getTodayIsoDate()}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                />
              </label>

              <label className="dash-field">
                <span>Preferred Time (Optional)</span>
                <div className="time-input-row">
                  <input
                    type="time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                  />
                  {preferredTime && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setPreferredTime('')}
                    >
                      Any
                    </button>
                  )}
                </div>
              </label>
            </div>

            <div className="slot-search-toolbar">
              <div className="slot-detected-hint">
                <StethoscopeIcon size={15} />
                <span>
                  {effectiveSpecializationLabel ? (
                    <>
                      3. Matching: <strong>{effectiveSpecializationLabel}</strong>
                    </>
                  ) : (
                    '3. Showing all specializations scheduled'
                  )}
                  {preferredTime ? ` at ${formatDisplayTime(preferredTime)}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  loadAvailableSlots({
                    disease: diseaseTitle,
                    specialization: specializationOverride,
                    date: preferredDate,
                    time: preferredTime,
                  })
                }
                disabled={slotSearchState.loading}
              >
                <SearchIcon size={14} />
                <span>
                  {slotSearchState.loading ? 'Searching...' : 'Find Available Doctors'}
                </span>
              </button>
            </div>

            {slotSearchState.error && (
              <div className="dash-alert dash-alert-error">
                <AlertCircleIcon size={16} />
                <span>{slotSearchState.error}</span>
              </div>
            )}

            <div className="slot-picker-list" role="radiogroup" aria-label="Available doctor slots">
              {slotSearchState.loading ? (
                <div className="dash-empty-compact">
                  Checking live doctor schedules and token availability...
                </div>
              ) : slotSearchState.slots.length === 0 ? (
                <div className="dash-empty-compact">
                  No doctors scheduled for{' '}
                  <strong>{effectiveSpecializationLabel || 'this criteria'}</strong> on{' '}
                  <strong>{formatDisplayDate(preferredDate)}</strong>
                  {preferredTime ? ` at ${formatDisplayTime(preferredTime)}` : ''}. Try clearing
                  the time filter or picking another date.
                  {doctors.length > 0 && ' (Schedules are managed in real time by doctors.)'}
                </div>
              ) : (
                slotSearchState.slots.map((slot) => {
                  const isSelected = slot.scheduleId === selectedScheduleId;
                  const isFull = slot.spotsRemaining <= 0;
                  return (
                    <button
                      key={slot.scheduleId}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isFull}
                      className={`slot-pick-card ${isSelected ? 'slot-pick-selected' : ''} ${
                        isFull ? 'slot-pick-full' : ''
                      }`}
                      onClick={() => setSelectedScheduleId(slot.scheduleId)}
                    >
                      <div className="slot-pick-top">
                        <div className="slot-pick-doc">
                          <div className="doctor-pick-avatar">
                            <UserAvatar
                              src={slot.avatarUrl}
                              name={slot.fullName}
                              imgClassName="avatar-fill"
                              fallbackClassName="avatar-initial-fill"
                            />
                          </div>
                          <div className="doctor-pick-info">
                            <strong>{slot.fullName}</strong>
                            <span>{slot.specialization}</span>
                          </div>
                        </div>

                        <span className={`token-badge ${isFull ? 'token-badge-full' : ''}`}>
                          {isFull
                            ? 'Schedule Full'
                            : `Your Token will be #${slot.nextTokenNumber}`}
                        </span>
                      </div>

                      <div className="slot-pick-details">
                        <div className="slot-hospital-line">
                          <HospitalIcon size={13} />
                          <span>
                            <strong>{slot.hospitalName}</strong>
                            {slot.hospitalAddress ? ` · ${slot.hospitalAddress}` : ''}
                          </span>
                        </div>
                        <div className="slot-time-line">
                          <ClockIcon size={13} />
                          <span>
                            {formatDisplayDate(slot.scheduleDate)} ·{' '}
                            {formatTimeRange(slot.startTime, slot.endTime)}
                          </span>
                          <span className="slot-capacity-text">
                            {slot.spotsRemaining} / {slot.maxTokens} tokens left
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <label className="dash-field">
              <span>Symptoms &amp; Context (Optional)</span>
              <textarea
                rows={2}
                placeholder="Describe duration, severity, or relevant background..."
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </label>

            {selectedSlot && (
              <div className="selected-doctor-summary">
                <StethoscopeIcon size={16} />
                <span>
                  Instant Confirmation with <strong>{selectedSlot.fullName}</strong> at{' '}
                  <strong>{selectedSlot.hospitalName}</strong> ·{' '}
                  <strong>Token #{selectedSlot.nextTokenNumber}</strong>
                </span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary dash-submit-btn"
              disabled={submitting || !selectedSlot || selectedSlot.spotsRemaining <= 0}
            >
              {submitting
                ? 'Confirming Token...'
                : selectedSlot
                  ? `Book Appointment · Token #${selectedSlot.nextTokenNumber}`
                  : 'Select an Available Slot to Book'}
            </button>
          </form>
        </section>
      </div>
    </section>
  );

  const renderStep2History = () => (
    <section className="flow-step-section" aria-labelledby="patient-step-2">
      <div className="flow-step-banner flow-step-banner-olive">
        <div className="flow-step-banner-left">
          <span className="flow-step-num">STEP 02</span>
          <div>
            <h2 id="patient-step-2" className="flow-step-title">
              Patient History Across Hospitals
            </h2>
            <p className="flow-step-sub">
              All hospitals visited, consulting specialists, prescribed tablets, and cross-hospital referrals.
            </p>
          </div>
        </div>
        <span className="flow-step-pill">{previousHospitals.length} Hospitals Visited</span>
      </div>

      <TimelineView
        hospitalsVisited={previousHospitals}
        timeline={timeline}
        referrals={referrals}
        emptyHospitalsText="You have no accepted or completed hospital visits yet. Once you book or complete an appointment, the hospital will appear here."
        emptyTimelineText="Your medical history timeline will appear here as appointments, prescriptions, and referrals are recorded."
      />
    </section>
  );

  const renderStep3Reports = () => (
    <section className="flow-step-section" aria-labelledby="patient-step-3">
      <div className="flow-step-banner flow-step-banner-dark">
        <div className="flow-step-banner-left">
          <span className="flow-step-num">STEP 03</span>
          <div>
            <h2 id="patient-step-3" className="flow-step-title">
              Diagnostic &amp; Lab Test Reports
            </h2>
            <p className="flow-step-sub">
              Centralized lab results logged by doctors plus your external diagnostic uploads.
            </p>
          </div>
        </div>
        <span className="flow-step-pill">{reports.length} Test Reports</span>
      </div>

      <div className="reports-workspace-stack">
        <section className="dash-card dash-card-accent-dark">
          <div className="dash-card-header">
            <div>
              <h3>Diagnostic &amp; Lab Test Reports</h3>
              <p>
                Centralized test reports logged across hospitals, plus your own external lab records.
              </p>
            </div>
            <div className="reports-header-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={loadReportsAndHospitals}
                disabled={reportsLoading}
              >
                <RefreshIcon size={14} />
                <span>{reportsLoading ? 'Syncing...' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAddReport((prev) => !prev)}
              >
                <FileTextIcon size={14} />
                <span>{showAddReport ? 'Close Form' : '+ Add External Report'}</span>
              </button>
            </div>
          </div>

          {showAddReport && (
            <form className="inline-report-form" onSubmit={handleCreateReport}>
              <div className="inline-report-form-head">
                <h4>Add External Diagnostic / Lab Report</h4>
                <p>Upload results from an external lab or diagnostic center to share with your doctors.</p>
              </div>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Report Title *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lipid Profile, 12-Lead ECG, Thyroid Panel"
                    value={reportForm.reportTitle}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, reportTitle: e.target.value }))
                    }
                  />
                </label>
                <label className="dash-field">
                  <span>Category *</span>
                  <select
                    value={reportForm.reportCategory}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, reportCategory: e.target.value }))
                    }
                  >
                    {REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Hospital / Lab *</span>
                  <select
                    value={reportForm.hospitalId}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, hospitalId: e.target.value }))
                    }
                  >
                    <option value="">Select hospital or external lab...</option>
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.hospitalName}
                      </option>
                    ))}
                    <option value="__external__">Other / External Lab Center</option>
                  </select>
                </label>
                <label className="dash-field">
                  <span>Tested Date &amp; Time</span>
                  <input
                    type="datetime-local"
                    value={reportForm.testedAt}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, testedAt: e.target.value }))
                    }
                  />
                </label>
              </div>

              {(!reportForm.hospitalId || reportForm.hospitalId === '__external__') && (
                <label className="dash-field">
                  <span>Hospital / Diagnostic Center Name *</span>
                  <input
                    type="text"
                    required={!reportForm.hospitalId || reportForm.hospitalId === '__external__'}
                    placeholder="e.g. Metropolis Diagnostics / City Imaging Center"
                    value={reportForm.customHospitalName}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        customHospitalName: e.target.value,
                      }))
                    }
                  />
                </label>
              )}

              <label className="dash-field">
                <span>Test Results *</span>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter key lab metrics, readings, or diagnostic values..."
                  value={reportForm.testResults}
                  onChange={(e) =>
                    setReportForm((prev) => ({ ...prev, testResults: e.target.value }))
                  }
                />
              </label>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Findings Summary (Optional)</span>
                  <input
                    type="text"
                    placeholder="e.g. Mildly elevated LDL; normal sinus rhythm"
                    value={reportForm.findingsSummary}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, findingsSummary: e.target.value }))
                    }
                  />
                </label>
                <label className="dash-field">
                  <span>Report Document URL (Optional)</span>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={reportForm.reportUrl}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, reportUrl: e.target.value }))
                    }
                  />
                </label>
              </div>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowAddReport(false)}
                  disabled={savingReport}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingReport}
                >
                  {savingReport ? 'Saving Report...' : 'Save Report'}
                </button>
              </div>
            </form>
          )}

          {reportsLoading && reports.length === 0 ? (
            <div className="dash-empty-state">
              <p>Loading diagnostic reports...</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="dash-empty-state">
              <FileTextIcon size={24} />
              <p>
                No test reports recorded yet. Reports logged by doctors or added externally will appear here.
              </p>
            </div>
          ) : (
            <div className="reports-grid">
              {reports.map((report) => {
                const doctorName =
                  report.doctorName || report.doctor?.fullName || '';
                return (
                  <article key={report.id} className="report-card">
                    <div className="report-card-top">
                      <div>
                        <span className="report-category-pill">
                          {report.reportCategory || 'Lab Test'}
                        </span>
                        <h4>{report.reportTitle}</h4>
                      </div>
                      <span className="timeline-date">
                        <CalendarIcon size={13} />
                        <span>{formatDisplayDateTime(report.testedAt || report.createdAt)}</span>
                      </span>
                    </div>

                    <div className="appointment-meta-chips">
                      <span className="hospital-pill">
                        <HospitalIcon size={13} />
                        <span>{report.hospitalName}</span>
                      </span>
                      {doctorName && (
                        <span className="meta-chip">
                          <StethoscopeIcon size={13} />
                          <span>{doctorName}</span>
                        </span>
                      )}
                    </div>

                    <div className="report-results-box">
                      <span>Test Results</span>
                      <p>{report.testResults}</p>
                    </div>

                    {report.findingsSummary && (
                      <div className="report-findings-box">
                        <span>Findings Summary</span>
                        <p>{report.findingsSummary}</p>
                      </div>
                    )}

                    {report.reportUrl && (
                      <div className="report-card-footer">
                        <a
                          href={report.reportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-secondary btn-sm"
                        >
                          <ArrowRightIcon size={13} />
                          <span>Open External Report</span>
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </section>
  );

  return (
    <div className="role-dashboard">
      <div className="dash-kpi-grid">
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-teal">
            <CheckCircleIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Accepted Token Visits</span>
            <strong className="kpi-value">{acceptedCount}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-blue">
            <ActivityIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Completed Care</span>
            <strong className="kpi-value">{completedCount}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-slate">
            <HospitalIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Hospitals Visited</span>
            <strong className="kpi-value">
              {stats.hospitalsVisitedCount ?? previousHospitals.length}
            </strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-amber">
            <FileTextIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Diagnostic Reports</span>
            <strong className="kpi-value">{reports.length}</strong>
          </div>
        </div>
      </div>

      {/* Guided Flow Progression Strip */}
      <div className="guided-flow-strip" aria-label="Patient workflow steps">
        <button
          type="button"
          className={`guided-flow-step ${
            activeTab === 'overview' || activeTab === 'appointments'
              ? 'guided-flow-step-active'
              : ''
          }`}
          onClick={() => setActiveTab('appointments')}
        >
          <span className="guided-flow-num">01</span>
          <span>Appointment List &amp; Booking</span>
        </button>
        <span className="guided-flow-arrow" aria-hidden="true">
          <ArrowRightIcon size={15} />
        </span>
        <button
          type="button"
          className={`guided-flow-step ${
            activeTab === 'history' ? 'guided-flow-step-active' : ''
          }`}
          onClick={() => setActiveTab('history')}
        >
          <span className="guided-flow-num">02</span>
          <span>Patient History</span>
        </button>
        <span className="guided-flow-arrow" aria-hidden="true">
          <ArrowRightIcon size={15} />
        </span>
        <button
          type="button"
          className={`guided-flow-step ${
            activeTab === 'reports' ? 'guided-flow-step-active' : ''
          }`}
          onClick={() => setActiveTab('reports')}
        >
          <span className="guided-flow-num">03</span>
          <span>Reports &amp; Uploads</span>
        </button>
      </div>

      <div className="dash-tabs-bar">
        <div className="dash-tabs">
          <button
            type="button"
            className={`dash-tab ${activeTab === 'overview' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Full Guided View
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'appointments' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            1. Appointments &amp; Booking ({appointments.length})
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'history' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            2. Patient History ({previousHospitals.length})
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'reports' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            3. Reports ({reports.length})
          </button>
        </div>

        <div className="privacy-pill">
          <LockIcon size={14} />
          <span>Self-History Only · Instant Token Booking &amp; Linked Referrals</span>
        </div>
      </div>

      {bookingConfirmation && (
        <div className="token-confirmation-banner" role="status">
          <div className="token-confirmation-main">
            <div className="token-confirmation-icon">
              <CheckCircleIcon size={22} />
            </div>
            <div>
              <div className="token-confirmation-headline">
                <strong>
                  Appointment Confirmed &amp; Auto-Accepted · Token #{bookingConfirmation.tokenNumber}
                </strong>{' '}
                with <strong>{bookingConfirmation.doctorName}</strong> at{' '}
                <strong>{bookingConfirmation.hospitalName}</strong>
              </div>
              <p className="token-confirmation-sub">
                {bookingConfirmation.diseaseTitle}
                {bookingConfirmation.specialization
                  ? ` (${bookingConfirmation.specialization})`
                  : ''}{' '}
                · {formatDisplayDateTime(bookingConfirmation.date, bookingConfirmation.time)}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setBookingConfirmation(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {feedback && (
        <div className={`dash-alert dash-alert-${feedback.type}`}>
          {feedback.type === 'error' ? (
            <AlertCircleIcon size={18} />
          ) : (
            <CheckCircleIcon size={18} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {activeTab === 'overview' ? (
        <div className="guided-flow-stack">
          {renderStep1AppointmentsAndBooking()}
          {renderStep2History()}
          {renderStep3Reports()}
        </div>
      ) : activeTab === 'appointments' ? (
        renderStep1AppointmentsAndBooking()
      ) : activeTab === 'history' ? (
        renderStep2History()
      ) : (
        renderStep3Reports()
      )}
    </div>
  );
}
