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
  PatientIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import {
  completeAppointmentWithRecord,
  createDoctorReport,
  createDoctorSchedule,
  deleteDoctorSchedule,
  fetchAvailableDoctorSlots,
  fetchDoctorPatientTimeline,
  fetchDoctorReports,
  fetchDoctorSchedules,
  fetchHospitalsList,
  referPatientToDoctor,
} from '../../services/dashboardApi';
import TimelineView from './TimelineView';
import UserAvatar from '../icons/UserAvatar';
import {
  findScheduleOverlap,
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTime,
  formatTimeRange,
  getNowLocalDateTimeInput,
  getTodayIsoDate,
  normalizeTimeForInput,
  REPORT_CATEGORIES,
  SPECIALIZATIONS,
} from './dashboardUtils';

export default function DoctorDashboard({ data, onRefresh }) {
  const [activeTab, setActiveTab] = useState('take-appointment');
  const [feedback, setFeedback] = useState(null);

  // Take Appointment workspace state
  const [queueFilter, setQueueFilter] = useState('active'); // 'active' | 'patients'
  const [queueSearch, setQueueSearch] = useState('');
  const [selectedApptId, setSelectedApptId] = useState('');
  const [selectedPatientIdFallback, setSelectedPatientIdFallback] = useState('');
  const [consultDrafts, setConsultDrafts] = useState({});
  const [savingRecord, setSavingRecord] = useState(false);

  // Patient timeline state
  const [timelineState, setTimelineState] = useState({
    loadedFor: '',
    error: '',
    data: null,
  });

  // Referral modal state
  const [referModalAppt, setReferModalAppt] = useState(null);
  const [refSpecialization, setRefSpecialization] = useState(SPECIALIZATIONS[2]); // Psychiatry default or first non-self
  const [refDate, setRefDate] = useState(getTodayIsoDate);
  const [refTime, setRefTime] = useState('');
  const [refSlotsState, setRefSlotsState] = useState({
    loading: false,
    error: '',
    slots: [],
  });
  const [selectedRefScheduleId, setSelectedRefScheduleId] = useState('');
  const [refReason, setRefReason] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [submittingReferral, setSubmittingReferral] = useState(false);

  // Schedules tab state
  const [hospitalsState, setHospitalsState] = useState({ forData: null, items: null });
  const [schedulesState, setSchedulesState] = useState({ forData: null, items: null });
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    hospitalId: '',
    scheduleDate: getTodayIsoDate(),
    startTime: '08:00',
    endTime: '12:00',
    maxTokens: 30,
  });

  // Reports tab & quick modal state
  const [reportsState, setReportsState] = useState({ forData: null, items: null });
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportSearch, setReportSearch] = useState('');
  const [savingReport, setSavingReport] = useState(false);
  const [quickReportPatient, setQuickReportPatient] = useState(null);
  const [reportForm, setReportForm] = useState({
    patientId: '',
    appointmentId: '',
    hospitalId: '',
    customHospitalName: '',
    reportTitle: '',
    reportCategory: REPORT_CATEGORIES[0],
    testedAt: getNowLocalDateTimeInput(),
    testResults: '',
    findingsSummary: '',
    reportUrl: '',
  });

  const stats = data?.stats || {};
  const doctorProfile = data?.doctorProfile || {};
  const activeAppointments = useMemo(() => {
    const list = data?.activeAppointments || data?.acceptedAppointments || [];
    return [...list].sort((a, b) => {
      const dateCmp = String(a.preferredDate || '').localeCompare(String(b.preferredDate || ''));
      if (dateCmp !== 0) return dateCmp;
      const tokA = a.tokenNumber ?? Number.MAX_SAFE_INTEGER;
      const tokB = b.tokenNumber ?? Number.MAX_SAFE_INTEGER;
      return tokA - tokB;
    });
  }, [data?.activeAppointments, data?.acceptedAppointments]);

  const completedHistory = useMemo(
    () => data?.completedHistory || data?.recentHistory || [],
    [data?.completedHistory, data?.recentHistory]
  );

  const treatedPatients = useMemo(() => data?.treatedPatients || [], [data?.treatedPatients]);

  const hospitals = useMemo(() => {
    if (hospitalsState.forData === data && hospitalsState.items !== null) {
      return hospitalsState.items;
    }
    return data?.hospitals || [];
  }, [hospitalsState, data]);

  const schedules = useMemo(() => {
    if (schedulesState.forData === data && schedulesState.items !== null) {
      return schedulesState.items;
    }
    return data?.schedules || [];
  }, [schedulesState, data]);

  const reports = useMemo(() => {
    if (reportsState.forData === data && reportsState.items !== null) {
      return reportsState.items;
    }
    return data?.reports || [];
  }, [reportsState, data]);

  const filteredActiveQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    if (!q) return activeAppointments;
    return activeAppointments.filter((appt) => {
      const tokenStr = appt.tokenNumber != null ? `token #${appt.tokenNumber}` : '';
      return (
        (appt.patient?.fullName || '').toLowerCase().includes(q) ||
        (appt.diseaseTitle || '').toLowerCase().includes(q) ||
        (appt.hospitalName || '').toLowerCase().includes(q) ||
        tokenStr.includes(q)
      );
    });
  }, [activeAppointments, queueSearch]);

  const filteredTreatedPatients = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    if (!q) return treatedPatients;
    return treatedPatients.filter(
      (p) =>
        (p.fullName || '').toLowerCase().includes(q) ||
        (p.latestDisease || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q)
    );
  }, [treatedPatients, queueSearch]);

  const effectiveSelectedAppt = useMemo(() => {
    if (queueFilter !== 'active') return null;
    if (selectedApptId) {
      const match = activeAppointments.find((a) => a.id === selectedApptId);
      if (match) return match;
    }
    return filteredActiveQueue[0] || activeAppointments[0] || null;
  }, [queueFilter, selectedApptId, activeAppointments, filteredActiveQueue]);

  const effectiveSelectedPatientId = useMemo(() => {
    if (queueFilter === 'active' && effectiveSelectedAppt) {
      return effectiveSelectedAppt.patientId;
    }
    if (
      selectedPatientIdFallback &&
      treatedPatients.some((p) => p.patientId === selectedPatientIdFallback)
    ) {
      return selectedPatientIdFallback;
    }
    return treatedPatients[0]?.patientId || effectiveSelectedAppt?.patientId || '';
  }, [queueFilter, effectiveSelectedAppt, selectedPatientIdFallback, treatedPatients]);

  const refreshPatientTimeline = useCallback((patientId) => {
    if (!patientId) return;
    fetchDoctorPatientTimeline(patientId)
      .then((res) => {
        setTimelineState({ loadedFor: patientId, error: '', data: res });
      })
      .catch((err) => {
        setTimelineState({
          loadedFor: patientId,
          error: err.message || 'Unable to load patient timeline.',
          data: null,
        });
      });
  }, []);

  useEffect(() => {
    if (activeTab !== 'take-appointment' || !effectiveSelectedPatientId) return;
    let active = true;

    fetchDoctorPatientTimeline(effectiveSelectedPatientId)
      .then((res) => {
        if (!active) return;
        setTimelineState({
          loadedFor: effectiveSelectedPatientId,
          error: '',
          data: res,
        });
      })
      .catch((err) => {
        if (!active) return;
        setTimelineState({
          loadedFor: effectiveSelectedPatientId,
          error: err.message || 'Unable to load patient timeline.',
          data: null,
        });
      });

    return () => {
      active = false;
    };
  }, [activeTab, effectiveSelectedPatientId, data]);

  const isTimelineLoading =
    activeTab === 'take-appointment' &&
    Boolean(effectiveSelectedPatientId) &&
    timelineState.loadedFor !== effectiveSelectedPatientId;

  const loadScheduleResources = useCallback(async () => {
    setSchedulesLoading(true);
    try {
      const [schedRes, hospRes] = await Promise.all([
        fetchDoctorSchedules(),
        fetchHospitalsList(),
      ]);
      if (schedRes?.schedules) {
        setSchedulesState({ forData: data, items: schedRes.schedules });
      }
      if (hospRes?.hospitals) {
        setHospitalsState({ forData: data, items: hospRes.hospitals });
        setScheduleForm((prev) => ({
          ...prev,
          hospitalId: prev.hospitalId || hospRes.hospitals[0]?.id || '',
        }));
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to load schedules or hospitals.',
      });
    } finally {
      setSchedulesLoading(false);
    }
  }, [data]);

  const loadReportResources = useCallback(async () => {
    setReportsLoading(true);
    try {
      const [repRes, hospRes] = await Promise.all([
        fetchDoctorReports(),
        hospitals.length === 0 ? fetchHospitalsList() : Promise.resolve(null),
      ]);
      if (repRes?.reports) {
        setReportsState({ forData: data, items: repRes.reports });
      }
      if (hospRes?.hospitals) {
        setHospitalsState({ forData: data, items: hospRes.hospitals });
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
    let active = true;
    if (activeTab === 'schedule') {
      Promise.all([fetchDoctorSchedules(), fetchHospitalsList()])
        .then(([schedRes, hospRes]) => {
          if (!active) return;
          if (schedRes?.schedules) {
            setSchedulesState({ forData: data, items: schedRes.schedules });
          }
          if (hospRes?.hospitals) {
            setHospitalsState({ forData: data, items: hospRes.hospitals });
            setScheduleForm((prev) => ({
              ...prev,
              hospitalId: prev.hospitalId || hospRes.hospitals[0]?.id || '',
            }));
          }
        })
        .catch((err) => {
          if (!active) return;
          setFeedback({
            type: 'error',
            message: err.message || 'Unable to load schedules or hospitals.',
          });
        });
    } else if (activeTab === 'reports') {
      Promise.all([
        fetchDoctorReports(),
        hospitals.length === 0 ? fetchHospitalsList() : Promise.resolve(null),
      ])
        .then(([repRes, hospRes]) => {
          if (!active) return;
          if (repRes?.reports) {
            setReportsState({ forData: data, items: repRes.reports });
          }
          if (hospRes?.hospitals) {
            setHospitalsState({ forData: data, items: hospRes.hospitals });
          }
        })
        .catch((err) => {
          if (!active) return;
          setFeedback({
            type: 'error',
            message: err.message || 'Unable to load diagnostic reports.',
          });
        });
    }
    return () => {
      active = false;
    };
  }, [activeTab, data, hospitals.length]);

  // Referral slot lookup
  useEffect(() => {
    if (!referModalAppt) return;
    let active = true;

    const timer = setTimeout(() => {
      setRefSlotsState((prev) => ({ ...prev, loading: true, error: '' }));
      fetchAvailableDoctorSlots({
        specialization: refSpecialization,
        date: refDate || getTodayIsoDate(),
        time: normalizeTimeForInput(refTime),
      })
        .then((res) => {
          if (!active) return;
          const allSlots = res?.slots || [];
          const otherDoctorSlots = allSlots.filter(
            (s) => s.doctorId !== doctorProfile.id
          );
          const candidateSlots =
            otherDoctorSlots.length > 0 ? otherDoctorSlots : allSlots;

          setRefSlotsState({ loading: false, error: '', slots: candidateSlots });
          setSelectedRefScheduleId((prev) => {
            if (prev && candidateSlots.some((s) => s.scheduleId === prev && s.spotsRemaining > 0)) {
              return prev;
            }
            const firstOpen =
              candidateSlots.find((s) => s.spotsRemaining > 0) || candidateSlots[0];
            return firstOpen?.scheduleId || '';
          });
        })
        .catch((err) => {
          if (!active) return;
          setRefSlotsState({
            loading: false,
            error: err.message || 'Unable to fetch target specialist schedules.',
            slots: [],
          });
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [referModalAppt, refSpecialization, refDate, refTime, doctorProfile.id]);

  // Consultation draft for selected appointment
  const currentDraft = useMemo(() => {
    if (!effectiveSelectedAppt) {
      return { diagnosis: '', prescription: '', treatmentNotes: '' };
    }
    return (
      consultDrafts[effectiveSelectedAppt.id] || {
        diagnosis: effectiveSelectedAppt.diseaseTitle || '',
        prescription: '',
        treatmentNotes: effectiveSelectedAppt.doctorNotes || '',
      }
    );
  }, [effectiveSelectedAppt, consultDrafts]);

  const updateCurrentDraft = (field, value) => {
    if (!effectiveSelectedAppt) return;
    setConsultDrafts((prev) => {
      const base = prev[effectiveSelectedAppt.id] || {
        diagnosis: effectiveSelectedAppt.diseaseTitle || '',
        prescription: '',
        treatmentNotes: effectiveSelectedAppt.doctorNotes || '',
      };
      return {
        ...prev,
        [effectiveSelectedAppt.id]: {
          ...base,
          [field]: value,
        },
      };
    });
  };

  const handleCompleteAppointment = async (e) => {
    e.preventDefault();
    if (!effectiveSelectedAppt) return;
    if (!currentDraft.diagnosis.trim()) {
      setFeedback({
        type: 'error',
        message: 'Confirmed diagnosis is required before completing the appointment.',
      });
      return;
    }

    setSavingRecord(true);
    setFeedback(null);
    try {
      await completeAppointmentWithRecord(effectiveSelectedAppt.id, {
        diagnosis: currentDraft.diagnosis.trim(),
        prescription: currentDraft.prescription.trim(),
        treatmentNotes: currentDraft.treatmentNotes.trim(),
      });
      setFeedback({
        type: 'success',
        message: `Saved prescription & completed Token #${effectiveSelectedAppt.tokenNumber ?? '—'} for ${effectiveSelectedAppt.patient?.fullName || 'patient'}.`,
      });
      setConsultDrafts((prev) => {
        const next = { ...prev };
        delete next[effectiveSelectedAppt.id];
        return next;
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to save prescription and complete consultation.',
      });
    } finally {
      setSavingRecord(false);
    }
  };

  const openReferralModal = (appt) => {
    const defaultSpec =
      SPECIALIZATIONS.find((s) => s !== doctorProfile.specialization) ||
      SPECIALIZATIONS[0];
    setReferModalAppt(appt);
    setRefSpecialization(defaultSpec);
    setRefDate(getTodayIsoDate());
    setRefTime('');
    setSelectedRefScheduleId('');
    setRefReason('');
    setRefNotes('');
  };

  const selectedRefSlot = useMemo(
    () =>
      refSlotsState.slots.find((s) => s.scheduleId === selectedRefScheduleId) ||
      null,
    [refSlotsState.slots, selectedRefScheduleId]
  );

  const handleSubmitReferral = async (e) => {
    e.preventDefault();
    if (!referModalAppt || !selectedRefSlot) {
      setFeedback({
        type: 'error',
        message: 'Please select a target doctor schedule slot for the referral.',
      });
      return;
    }
    if (!refReason.trim()) {
      setFeedback({
        type: 'error',
        message: 'Please enter a clinical reason for the referral.',
      });
      return;
    }

    setSubmittingReferral(true);
    setFeedback(null);
    try {
      const res = await referPatientToDoctor(referModalAppt.id, {
        toDoctorId: selectedRefSlot.doctorId,
        scheduleId: selectedRefSlot.scheduleId,
        reason: refReason.trim(),
        notes: refNotes.trim(),
        appointmentTime:
          normalizeTimeForInput(refTime) ||
          normalizeTimeForInput(selectedRefSlot.startTime),
      });

      const refAppt = res?.referredAppointment || {};
      const assignedToken =
        refAppt.tokenNumber ?? selectedRefSlot.nextTokenNumber ?? '—';

      setFeedback({
        type: 'success',
        message: `Referral confirmed: ${referModalAppt.patient?.fullName || 'Patient'} referred to ${selectedRefSlot.fullName} (${selectedRefSlot.specialization}) at ${selectedRefSlot.hospitalName} · Assigned Token #${assignedToken}.`,
      });
      const patientIdToRefresh = referModalAppt.patientId;
      setReferModalAppt(null);
      await onRefresh();
      refreshPatientTimeline(patientIdToRefresh);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to complete referral.',
      });
    } finally {
      setSubmittingReferral(false);
    }
  };

  // Schedule conflict preview & submit
  const effectiveScheduleHospitalId =
    scheduleForm.hospitalId || hospitals[0]?.id || '';

  const scheduleOverlapConflict = useMemo(
    () => findScheduleOverlap(schedules, scheduleForm),
    [schedules, scheduleForm]
  );

  const isInvalidScheduleRange =
    Boolean(scheduleForm.startTime && scheduleForm.endTime) &&
    normalizeTimeForInput(scheduleForm.endTime) <=
      normalizeTimeForInput(scheduleForm.startTime);

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    if (!effectiveScheduleHospitalId) {
      setFeedback({ type: 'error', message: 'Please select a hospital.' });
      return;
    }
    if (isInvalidScheduleRange) {
      setFeedback({
        type: 'error',
        message: 'End time must be strictly after start time.',
      });
      return;
    }
    if (scheduleOverlapConflict) {
      setFeedback({
        type: 'error',
        message: `Time overlap detected: you are already scheduled at ${scheduleOverlapConflict.hospitalName} (${formatTimeRange(scheduleOverlapConflict.startTime, scheduleOverlapConflict.endTime)}) on ${formatDisplayDate(scheduleOverlapConflict.scheduleDate)}.`,
      });
      return;
    }

    setSavingSchedule(true);
    setFeedback(null);
    try {
      await createDoctorSchedule({
        hospitalId: effectiveScheduleHospitalId,
        scheduleDate: scheduleForm.scheduleDate,
        startTime: scheduleForm.startTime,
        endTime: scheduleForm.endTime,
        maxTokens: Number(scheduleForm.maxTokens) || 30,
      });
      setFeedback({
        type: 'success',
        message: 'Schedule window published and opened for patient token bookings.',
      });
      await Promise.all([loadScheduleResources(), onRefresh()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to publish schedule window.',
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    setDeletingScheduleId(scheduleId);
    setFeedback(null);
    try {
      await deleteDoctorSchedule(scheduleId);
      setFeedback({
        type: 'success',
        message: 'Schedule window removed / deactivated.',
      });
      await Promise.all([loadScheduleResources(), onRefresh()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to remove schedule window.',
      });
    } finally {
      setDeletingScheduleId('');
    }
  };

  const schedulesByDate = useMemo(() => {
    const groups = new Map();
    const sorted = [...schedules].sort((a, b) => {
      const dateCmp = String(a.scheduleDate || '').localeCompare(String(b.scheduleDate || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(a.startTime || '').localeCompare(String(b.startTime || ''));
    });

    for (const s of sorted) {
      const key = s.scheduleDate || 'Unscheduled';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    return Array.from(groups.entries());
  }, [schedules]);

  // Unique patient options for Reports tab
  const authorizedPatientOptions = useMemo(() => {
    const map = new Map();
    for (const p of treatedPatients) {
      map.set(p.patientId, {
        patientId: p.patientId,
        fullName: p.fullName,
        email: p.email || '',
      });
    }
    for (const a of activeAppointments) {
      if (a.patientId && !map.has(a.patientId)) {
        map.set(a.patientId, {
          patientId: a.patientId,
          fullName: a.patient?.fullName || 'Patient',
          email: a.patient?.email || '',
        });
      }
    }
    return Array.from(map.values());
  }, [treatedPatients, activeAppointments]);

  const effectiveReportPatientId =
    reportForm.patientId || authorizedPatientOptions[0]?.patientId || '';

  const patientAppointmentsForReport = useMemo(
    () =>
      [...activeAppointments, ...completedHistory].filter(
        (a) => a.patientId === effectiveReportPatientId
      ),
    [activeAppointments, completedHistory, effectiveReportPatientId]
  );

  const openQuickReportModal = (patient, appt = null) => {
    if (hospitals.length === 0) {
      fetchHospitalsList()
        .then((res) => {
          if (res?.hospitals) {
            setHospitalsState({ forData: data, items: res.hospitals });
          }
        })
        .catch(() => {});
    }
    setQuickReportPatient(patient);
    setReportForm({
      patientId: patient.id || patient.patientId,
      appointmentId: appt?.id || '',
      hospitalId: appt?.hospitalId || doctorProfile.hospital_id || '',
      customHospitalName: appt?.hospitalName || doctorProfile.hospitalName || '',
      reportTitle: '',
      reportCategory: REPORT_CATEGORIES[0],
      testedAt: getNowLocalDateTimeInput(),
      testResults: '',
      findingsSummary: '',
      reportUrl: '',
    });
  };

  const handleSaveReport = async (e, isQuickModal = false) => {
    e.preventDefault();
    const targetPatientId = isQuickModal
      ? quickReportPatient?.id || quickReportPatient?.patientId
      : effectiveReportPatientId;

    if (!targetPatientId) {
      setFeedback({ type: 'error', message: 'Please select a patient first.' });
      return;
    }
    if (!reportForm.reportTitle.trim() || !reportForm.testResults.trim()) {
      setFeedback({
        type: 'error',
        message: 'Report title and test results are required.',
      });
      return;
    }

    const chosenHospital = hospitals.find((h) => h.id === reportForm.hospitalId);
    const resolvedHospitalName =
      chosenHospital?.hospitalName ||
      reportForm.customHospitalName.trim() ||
      doctorProfile.hospitalName ||
      'Centralized Hospital Lab';

    setSavingReport(true);
    setFeedback(null);
    try {
      await createDoctorReport({
        patientId: targetPatientId,
        appointmentId: reportForm.appointmentId || null,
        hospitalId: chosenHospital?.id || reportForm.hospitalId || null,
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

      setReportForm((prev) => ({
        ...prev,
        reportTitle: '',
        testResults: '',
        findingsSummary: '',
        reportUrl: '',
        testedAt: getNowLocalDateTimeInput(),
      }));
      if (isQuickModal) {
        setQuickReportPatient(null);
      }
      setFeedback({
        type: 'success',
        message: 'Diagnostic test report logged to the patient’s centralized record.',
      });
      await Promise.all([loadReportResources(), onRefresh()]);
      if (effectiveSelectedPatientId === targetPatientId) {
        refreshPatientTimeline(targetPatientId);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to save diagnostic report.',
      });
    } finally {
      setSavingReport(false);
    }
  };

  const selectedPatientReports = useMemo(() => {
    if (timelineState.data?.reports) return timelineState.data.reports;
    return reports.filter((r) => r.patientId === effectiveSelectedPatientId);
  }, [timelineState.data, reports, effectiveSelectedPatientId]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        (r.reportTitle || '').toLowerCase().includes(q) ||
        (r.reportCategory || '').toLowerCase().includes(q) ||
        (r.hospitalName || '').toLowerCase().includes(q) ||
        (r.patientName || r.patient?.fullName || '').toLowerCase().includes(q)
    );
  }, [reports, reportSearch]);

  const selectedPatientProfile =
    timelineState.data?.patient ||
    (effectiveSelectedAppt?.patient
      ? {
          id: effectiveSelectedAppt.patientId,
          ...effectiveSelectedAppt.patient,
        }
      : null);

  return (
    <div className="role-dashboard">
      {/* KPI Strip */}
      <div className="dash-kpi-grid">
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-teal">
            <ClockIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Active Token Queue</span>
            <strong className="kpi-value">
              {stats.acceptedCount ?? activeAppointments.length}
            </strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-amber">
            <CalendarIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Hospital Schedules</span>
            <strong className="kpi-value">
              {stats.schedulesCount ?? schedules.length}
            </strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-blue">
            <PatientIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Authorized Patients</span>
            <strong className="kpi-value">
              {stats.treatedPatientsCount ?? treatedPatients.length}
            </strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-slate">
            <ActivityIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Completed Visits</span>
            <strong className="kpi-value">
              {stats.completedCount ?? completedHistory.length}
            </strong>
          </div>
        </div>
      </div>

      {/* Prominent Primary Action Buttons / Tabs */}
      <div className="dash-tabs-bar">
        <div className="dash-tabs dash-tabs-primary">
          <button
            type="button"
            className={`dash-tab ${activeTab === 'take-appointment' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('take-appointment')}
          >
            <StethoscopeIcon size={15} />
            <span>Take Appointment ({activeAppointments.length})</span>
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'schedule' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('schedule')}
          >
            <CalendarIcon size={15} />
            <span>Update Schedule ({schedules.length})</span>
          </button>
          <button
            type="button"
            className={`dash-tab ${activeTab === 'reports' ? 'dash-tab-active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            <FileTextIcon size={15} />
            <span>Reports ({reports.length})</span>
          </button>
        </div>

        <div className="privacy-pill">
          <ShieldCheckIcon size={14} />
          <span>
            {doctorProfile.specialization || 'Authorized Specialist'} · Multi-Hospital Scope
          </span>
        </div>
      </div>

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

      {/* TAB 1: TAKE APPOINTMENT */}
      {activeTab === 'take-appointment' && (
        <div className="guided-flow-stack">
          <div className="guided-flow-strip" aria-label="Doctor consultation workflow">
            <span className="guided-flow-step guided-flow-step-active">
              <span className="guided-flow-num">01</span>
              <span>Pick Appointment from Queue</span>
            </span>
            <span className="guided-flow-arrow" aria-hidden="true">
              <ArrowRightIcon size={15} />
            </span>
            <span className="guided-flow-step guided-flow-step-active">
              <span className="guided-flow-num">02</span>
              <span>Review Patient Complete History &amp; Reports</span>
            </span>
            <span className="guided-flow-arrow" aria-hidden="true">
              <ArrowRightIcon size={15} />
            </span>
            <span className="guided-flow-step guided-flow-step-active">
              <span className="guided-flow-num">03</span>
              <span>Prescribe Tablets, Refer or Complete</span>
            </span>
          </div>

          <div className="doctor-take-split">
            {/* LEFT: STEP 01 APPOINTMENT LIST */}
            <aside className="dash-card dash-card-accent-dark queue-sidebar-card">
              <div className="flow-step-banner flow-step-banner-dark">
                <div className="flow-step-banner-left">
                  <span className="flow-step-num">01</span>
                  <div>
                    <h3 className="flow-step-title">APPOINTMENT LIST</h3>
                    <p className="flow-step-sub">
                      Sorted by date &amp; Token # across hospitals.
                    </p>
                  </div>
                </div>
                <span className="flow-step-pill">{activeAppointments.length} Active</span>
              </div>

              <div className="queue-mode-pills">
                <button
                  type="button"
                  className={`queue-mode-btn ${queueFilter === 'active' ? 'queue-mode-active' : ''}`}
                  onClick={() => setQueueFilter('active')}
                >
                  Active Queue ({activeAppointments.length})
                </button>
                <button
                  type="button"
                  className={`queue-mode-btn ${queueFilter === 'patients' ? 'queue-mode-active' : ''}`}
                  onClick={() => setQueueFilter('patients')}
                >
                  All Treated ({treatedPatients.length})
                </button>
              </div>

              <div className="dash-search-box">
                <SearchIcon size={16} />
                <input
                  type="text"
                  placeholder="Search Token #, patient, hospital, disease..."
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                />
              </div>

              {queueFilter === 'active' ? (
                filteredActiveQueue.length === 0 ? (
                  <div className="dash-empty-compact">
                    No active accepted appointments match right now.
                  </div>
                ) : (
                  <div className="patients-list">
                    {filteredActiveQueue.map((appt) => {
                      const isSelected = effectiveSelectedAppt?.id === appt.id;
                      const referredByName =
                        appt.referredByDoctor?.fullName ||
                        appt.referredByDoctorName ||
                        '';
                      const timeStr = formatDisplayTime(
                        appt.appointmentTime || appt.preferredTime
                      );

                      return (
                        <button
                          key={appt.id}
                          type="button"
                          className={`queue-item-card ${isSelected ? 'queue-item-selected' : ''}`}
                          onClick={() => setSelectedApptId(appt.id)}
                        >
                          <div className="queue-item-top">
                            <span className="token-badge">
                              Token #{appt.tokenNumber ?? '—'}
                            </span>
                            <div className="take-header-actions">
                              {isSelected && (
                                <span className="now-open-badge">NOW OPEN</span>
                              )}
                              {(referredByName || appt.referredByDoctorId || appt.referralId) && (
                                <span className="referral-mini-badge">Referred</span>
                              )}
                            </div>
                          </div>

                          <div className="queue-item-patient">
                            <div className="mini-avatar">
                              <UserAvatar
                                src={appt.patient?.avatarUrl}
                                name={appt.patient?.fullName}
                                imgClassName="avatar-fill"
                                fallbackClassName="avatar-initial-fill"
                              />
                            </div>
                            <div className="patient-list-info">
                              <strong>{appt.patient?.fullName || 'Patient'}</strong>
                              <span>{appt.diseaseTitle}</span>
                            </div>
                          </div>

                          <div className="queue-item-meta">
                            <span>{appt.hospitalName}</span>
                            <span>
                              {formatDisplayDate(appt.preferredDate)}
                              {timeStr ? ` · ${timeStr}` : ''}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : filteredTreatedPatients.length === 0 ? (
                <div className="dash-empty-compact">
                  No treated or authorized patients found yet.
                </div>
              ) : (
                <div className="patients-list">
                  {filteredTreatedPatients.map((patient) => {
                    const isSelected = patient.patientId === effectiveSelectedPatientId;
                    return (
                      <button
                        key={patient.patientId}
                        type="button"
                        className={`patient-list-item ${isSelected ? 'patient-list-selected' : ''}`}
                        onClick={() => setSelectedPatientIdFallback(patient.patientId)}
                      >
                        <div className="mini-avatar">
                          <UserAvatar
                            src={patient.avatarUrl}
                            name={patient.fullName}
                            imgClassName="avatar-fill"
                            fallbackClassName="avatar-initial-fill"
                          />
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

            {/* RIGHT: 1. SELECTED PATIENT BANNER -> 2. PATIENT HISTORY & REPORTS -> 3. PRESCRIPTION / REFER */}
            <section className="patient-timeline-pane">
              {!effectiveSelectedAppt && !effectiveSelectedPatientId ? (
                <div className="dash-card">
                  <div className="dash-empty-state">
                    <StethoscopeIcon size={28} />
                    <p>
                      No active token appointments in your queue right now. Once patients book a slot from your schedule, they will appear on the left sorted by Token #.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="guided-flow-stack">
                  {/* 1. High-Contrast Selected Patient Banner */}
                  {selectedPatientProfile && (
                    <div className="selected-patient-hero-banner">
                      <div className="selected-patient-hero-top">
                        <div className="patient-header-row">
                          <div className="patient-header-avatar">
                            <UserAvatar
                              src={selectedPatientProfile.avatarUrl}
                              name={selectedPatientProfile.fullName}
                              email={selectedPatientProfile.email}
                              imgClassName="avatar-fill"
                              fallbackClassName="avatar-initial-fill"
                            />
                          </div>
                          <div>
                            <div className="appointment-title-row">
                              <span className="now-consulting-pill">
                                {effectiveSelectedAppt
                                  ? `NOW CONSULTING · TOKEN #${effectiveSelectedAppt.tokenNumber ?? '—'}`
                                  : 'AUTHORIZED PATIENT RECORD'}
                              </span>
                            </div>
                            <h3>{selectedPatientProfile.fullName}</h3>
                            <p className="appointment-subline">
                              {selectedPatientProfile.email}
                              {selectedPatientProfile.phone
                                ? ` · ${selectedPatientProfile.phone}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {effectiveSelectedAppt && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openReferralModal(effectiveSelectedAppt)}
                          >
                            <span>Refer Specialist</span>
                            <ArrowRightIcon size={14} />
                          </button>
                        )}
                      </div>

                      <div className="selected-patient-hero-body">
                        <div className="patient-vitals-chips">
                          <span className="meta-chip">
                            Blood Group: {selectedPatientProfile.bloodGroup || 'Not set'}
                          </span>
                          <span className="meta-chip">
                            DOB: {formatDisplayDate(selectedPatientProfile.dateOfBirth)}
                          </span>
                          {timelineState.data?.totalVisits != null && (
                            <span className="meta-chip">
                              Total Visits: {timelineState.data.totalVisits}
                            </span>
                          )}
                          {effectiveSelectedAppt && (
                            <>
                              <span className="hospital-pill">
                                <HospitalIcon size={13} />
                                <span>{effectiveSelectedAppt.hospitalName}</span>
                              </span>
                              <span className="meta-chip">
                                <CalendarIcon size={13} />
                                <span>
                                  {formatDisplayDateTime(
                                    effectiveSelectedAppt.preferredDate,
                                    effectiveSelectedAppt.appointmentTime ||
                                      effectiveSelectedAppt.preferredTime
                                  )}
                                </span>
                              </span>
                            </>
                          )}
                          {(effectiveSelectedAppt?.referredByDoctor ||
                            effectiveSelectedAppt?.referredByDoctorName) && (
                            <span className="referral-source-pill">
                              <ArrowRightIcon size={12} />
                              <span>
                                Referred by{' '}
                                {effectiveSelectedAppt.referredByDoctor?.fullName ||
                                  effectiveSelectedAppt.referredByDoctorName}
                                {effectiveSelectedAppt.referredByDoctor?.specialization
                                  ? ` (${effectiveSelectedAppt.referredByDoctor.specialization})`
                                  : ''}
                              </span>
                            </span>
                          )}
                        </div>

                        {effectiveSelectedAppt && (
                          <>
                            <p className="active-appt-condition">
                              <strong>Presenting Condition:</strong>{' '}
                              {effectiveSelectedAppt.diseaseTitle}
                            </p>
                            {effectiveSelectedAppt.symptoms && (
                              <p className="appointment-symptoms">
                                <strong>Symptoms:</strong> {effectiveSelectedAppt.symptoms}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 2. STEP 02: COMPLETE PATIENT HISTORY & REPORTS (BEFORE PRESCRIBING!) */}
                  <section className="flow-step-section" aria-labelledby="doctor-step-2">
                    <div className="flow-step-banner flow-step-banner-olive">
                      <div className="flow-step-banner-left">
                        <span className="flow-step-num">STEP 02</span>
                        <div>
                          <h2 id="doctor-step-2" className="flow-step-title">
                            Complete Patient History &amp; Reports
                          </h2>
                          <p className="flow-step-sub">
                            All hospitals visited, past doctors, tablets given, referrals &amp; test reports — inspect before prescribing.
                          </p>
                        </div>
                      </div>
                      <span className="flow-step-pill">
                        {timelineState.data?.totalVisits ?? 0} Timeline · {selectedPatientReports.length} Reports
                      </span>
                    </div>

                    {isTimelineLoading ? (
                      <div className="dash-card">
                        <div className="dash-empty-state">
                          <p>Loading patient’s cross-hospital medical history...</p>
                        </div>
                      </div>
                    ) : timelineState.error ? (
                      <div className="dash-alert dash-alert-error">
                        <AlertCircleIcon size={18} />
                        <span>{timelineState.error}</span>
                      </div>
                    ) : timelineState.data ? (
                      <TimelineView
                        hospitalsVisited={timelineState.data.hospitalsVisited}
                        timeline={timelineState.data.timeline}
                        referrals={timelineState.data.referrals || []}
                        emptyHospitalsText="No hospital visits recorded for this patient yet."
                        emptyTimelineText="No completed visits, tablets prescribed, or referrals recorded yet."
                      />
                    ) : null}

                    {/* Patient's Test Reports inside Step 02 */}
                    {effectiveSelectedPatientId && (
                      <section className="dash-card dash-card-accent-dark">
                        <div className="dash-card-header">
                          <div>
                            <h3>Patient&apos;s Test Reports</h3>
                            <p>Diagnostic &amp; lab records available across hospitals for this patient.</p>
                          </div>
                          <div className="reports-header-actions">
                            <span className="dash-count-badge">
                              {selectedPatientReports.length} Reports
                            </span>
                            {selectedPatientProfile && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() =>
                                  openQuickReportModal(
                                    selectedPatientProfile,
                                    effectiveSelectedAppt
                                  )
                                }
                              >
                                <FileTextIcon size={14} />
                                <span>+ Add Report</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isTimelineLoading ? (
                          <div className="dash-empty-compact">
                            Loading patient test reports...
                          </div>
                        ) : selectedPatientReports.length === 0 ? (
                          <div className="dash-empty-compact">
                            No diagnostic test reports logged for this patient yet.
                          </div>
                        ) : (
                          <div className="reports-grid">
                            {selectedPatientReports.map((rep) => (
                              <article key={rep.id} className="report-card">
                                <div className="report-card-top">
                                  <div>
                                    <span className="report-category-pill">
                                      {rep.reportCategory || 'Lab Test'}
                                    </span>
                                    <h4>{rep.reportTitle}</h4>
                                  </div>
                                  <span className="timeline-date">
                                    <CalendarIcon size={13} />
                                    <span>
                                      {formatDisplayDateTime(rep.testedAt || rep.createdAt)}
                                    </span>
                                  </span>
                                </div>

                                <div className="appointment-meta-chips">
                                  <span className="hospital-pill">
                                    <HospitalIcon size={13} />
                                    <span>{rep.hospitalName}</span>
                                  </span>
                                  {(rep.doctorName || rep.doctor?.fullName) && (
                                    <span className="meta-chip">
                                      <StethoscopeIcon size={13} />
                                      <span>{rep.doctorName || rep.doctor?.fullName}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="report-results-box">
                                  <span>Test Results</span>
                                  <p>{rep.testResults}</p>
                                </div>

                                {rep.findingsSummary && (
                                  <div className="report-findings-box">
                                    <span>Findings Summary</span>
                                    <p>{rep.findingsSummary}</p>
                                  </div>
                                )}

                                {rep.reportUrl && (
                                  <div className="report-card-footer">
                                    <a
                                      href={rep.reportUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn btn-secondary btn-sm"
                                    >
                                      <ArrowRightIcon size={13} />
                                      <span>View Document</span>
                                    </a>
                                  </div>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </section>

                  {/* 3. STEP 03: PRESCRIPTION, REFER & COMPLETE CONSULTATION (AFTER REVIEWING HISTORY!) */}
                  {effectiveSelectedAppt && (
                    <section className="flow-step-section" aria-labelledby="doctor-step-3">
                      <div className="flow-step-banner flow-step-banner-dark">
                        <div className="flow-step-banner-left">
                          <span className="flow-step-num">STEP 03</span>
                          <div>
                            <h2 id="doctor-step-3" className="flow-step-title">
                              Write Prescription, Refer or Complete
                            </h2>
                            <p className="flow-step-sub">
                              Record confirmed diagnosis and tablets given at{' '}
                              <strong>{effectiveSelectedAppt.hospitalName}</strong>, or refer to another specialist.
                            </p>
                          </div>
                        </div>
                        <span className="flow-step-pill">
                          Token #{effectiveSelectedAppt.tokenNumber ?? '—'}
                        </span>
                      </div>

                      <section className="dash-card consultation-box-card">
                        <div className="dash-card-header">
                          <div>
                            <h3>Prescription &amp; Consultation</h3>
                            <p>
                              Saving logs the diagnosis and tablets to the centralized patient timeline and marks Token #
                              {effectiveSelectedAppt.tokenNumber ?? '—'} completed.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openReferralModal(effectiveSelectedAppt)}
                          >
                            <ArrowRightIcon size={14} />
                            <span>Refer</span>
                          </button>
                        </div>

                        <form className="dash-form" onSubmit={handleCompleteAppointment}>
                          <label className="dash-field">
                            <span>Confirmed Diagnosis *</span>
                            <input
                              type="text"
                              required
                              placeholder="Enter confirmed clinical diagnosis"
                              value={currentDraft.diagnosis}
                              onChange={(e) =>
                                updateCurrentDraft('diagnosis', e.target.value)
                              }
                            />
                          </label>

                          <label className="dash-field">
                            <span>Tablets / Prescription</span>
                            <textarea
                              rows={3}
                              placeholder="e.g. Tab. Atorvastatin 10mg (0-0-1 after dinner × 30 days), Tab. Aspirin 75mg (1-0-0 after breakfast)"
                              value={currentDraft.prescription}
                              onChange={(e) =>
                                updateCurrentDraft('prescription', e.target.value)
                              }
                            />
                          </label>

                          <label className="dash-field">
                            <span>Treatment &amp; Follow-up Notes</span>
                            <textarea
                              rows={2}
                              placeholder="Clinical observations, dietary advice, lab recommendations, follow-up instructions..."
                              value={currentDraft.treatmentNotes}
                              onChange={(e) =>
                                updateCurrentDraft('treatmentNotes', e.target.value)
                              }
                            />
                          </label>

                          <div className="consultation-actions-row">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => openReferralModal(effectiveSelectedAppt)}
                              disabled={savingRecord}
                            >
                              <ArrowRightIcon size={15} />
                              <span>Refer Patient</span>
                            </button>
                            <button
                              type="submit"
                              className="btn btn-primary"
                              disabled={savingRecord}
                            >
                              <CheckCircleIcon size={15} />
                              <span>
                                {savingRecord
                                  ? 'Saving Prescription...'
                                  : 'Save Prescription & Complete'}
                              </span>
                            </button>
                          </div>
                        </form>
                      </section>
                    </section>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: UPDATE SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="patient-workspace-grid">
          <section className="dash-card dash-card-accent-dark">
            <div className="flow-step-banner flow-step-banner-dark" style={{ marginBottom: '1.15rem' }}>
              <div className="flow-step-banner-left">
                <span className="flow-step-num">STEP 01</span>
                <div>
                  <h3 className="flow-step-title">Publish Hospital Schedule</h3>
                  <p className="flow-step-sub">
                    Overlapping hours across hospitals on the same date are blocked automatically.
                  </p>
                </div>
              </div>
            </div>

            <form className="dash-form" onSubmit={handleCreateSchedule}>
              <label className="dash-field">
                <span>Hospital *</span>
                <select
                  required
                  value={effectiveScheduleHospitalId}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({
                      ...prev,
                      hospitalId: e.target.value,
                    }))
                  }
                >
                  {hospitals.length === 0 && (
                    <option value="">Loading hospitals...</option>
                  )}
                  {hospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hospitalName}
                      {h.address ? ` — ${h.address}` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Date *</span>
                  <input
                    type="date"
                    required
                    min={getTodayIsoDate()}
                    value={scheduleForm.scheduleDate}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        scheduleDate: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="dash-field">
                  <span>Max Tokens *</span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={200}
                    value={scheduleForm.maxTokens}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        maxTokens: e.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Start Time *</span>
                  <input
                    type="time"
                    required
                    value={scheduleForm.startTime}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        startTime: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="dash-field">
                  <span>End Time *</span>
                  <input
                    type="time"
                    required
                    value={scheduleForm.endTime}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        endTime: e.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              {isInvalidScheduleRange && (
                <div className="dash-alert dash-alert-error">
                  <AlertCircleIcon size={16} />
                  <span>End time must be later than start time.</span>
                </div>
              )}

              {!isInvalidScheduleRange && scheduleOverlapConflict && (
                <div className="dash-alert dash-alert-error">
                  <AlertCircleIcon size={16} />
                  <span>
                    Overlaps with your existing window at{' '}
                    <strong>{scheduleOverlapConflict.hospitalName}</strong> (
                    {formatTimeRange(
                      scheduleOverlapConflict.startTime,
                      scheduleOverlapConflict.endTime
                    )}
                    ) on {formatDisplayDate(scheduleOverlapConflict.scheduleDate)}.
                  </span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary dash-submit-btn"
                disabled={
                  savingSchedule ||
                  !effectiveScheduleHospitalId ||
                  isInvalidScheduleRange ||
                  Boolean(scheduleOverlapConflict)
                }
              >
                <CalendarIcon size={15} />
                <span>
                  {savingSchedule ? 'Publishing Schedule...' : 'Publish Schedule Window'}
                </span>
              </button>
            </form>
          </section>

          <section className="dash-card dash-card-accent-olive">
            <div className="flow-step-banner flow-step-banner-olive" style={{ marginBottom: '1.15rem' }}>
              <div className="flow-step-banner-left">
                <span className="flow-step-num">STEP 02</span>
                <div>
                  <h3 className="flow-step-title">Your Multi-Hospital Windows</h3>
                  <p className="flow-step-sub">
                    Grouped chronologically by date with live booked token counts.
                  </p>
                </div>
              </div>
              <div className="reports-header-actions">
                <span className="flow-step-pill">{schedules.length} Windows</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadScheduleResources}
                  disabled={schedulesLoading}
                >
                  <RefreshIcon size={14} />
                  <span>{schedulesLoading ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {schedulesLoading && schedules.length === 0 ? (
              <div className="dash-empty-state">
                <p>Loading your multi-hospital schedules...</p>
              </div>
            ) : schedulesByDate.length === 0 ? (
              <div className="dash-empty-state">
                <CalendarIcon size={24} />
                <p>
                  No schedule windows published yet. Add your morning or afternoon hospital window on the left.
                </p>
              </div>
            ) : (
              <div className="schedule-groups-stack">
                {schedulesByDate.map(([dateKey, items]) => (
                  <div key={dateKey} className="schedule-date-group">
                    <div className="schedule-date-heading">
                      <CalendarIcon size={14} />
                      <strong>{formatDisplayDate(dateKey)}</strong>
                      <span>
                        {items.length} {items.length === 1 ? 'window' : 'windows'}
                      </span>
                    </div>
                    <div className="appointment-cards-stack">
                      {items.map((sched) => {
                        const booked = sched.bookedCount ?? 0;
                        const max = sched.maxTokens ?? 30;
                        const isActive = sched.isActive !== false;
                        return (
                          <article key={sched.id} className="appointment-item-card compact-card">
                            <div className="appointment-item-top">
                              <div>
                                <div className="appointment-title-row">
                                  <h4>{sched.hospitalName}</h4>
                                  <span
                                    className={`status-pill ${
                                      isActive ? 'status-success' : 'status-neutral'
                                    }`}
                                  >
                                    {isActive ? 'Active' : 'Inactive'}
                                  </span>
                                </div>
                                <p className="appointment-subline">
                                  {formatTimeRange(sched.startTime, sched.endTime)}
                                  {sched.slotLabel ? ` · ${sched.slotLabel}` : ''}
                                </p>
                              </div>

                              <div className="compact-card-actions">
                                <span className="token-badge">
                                  {booked} / {max} Tokens
                                </span>
                                {isActive && (
                                  <button
                                    type="button"
                                    className="btn btn-danger-soft btn-sm"
                                    disabled={deletingScheduleId === sched.id}
                                    onClick={() => handleDeleteSchedule(sched.id)}
                                  >
                                    {deletingScheduleId === sched.id
                                      ? 'Removing...'
                                      : booked > 0
                                        ? 'Deactivate'
                                        : 'Delete'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: REPORTS */}
      {activeTab === 'reports' && (
        <div className="patient-workspace-grid">
          <section className="dash-card dash-card-accent-dark">
            <div className="flow-step-banner flow-step-banner-dark" style={{ marginBottom: '1.15rem' }}>
              <div className="flow-step-banner-left">
                <span className="flow-step-num">STEP 01</span>
                <div>
                  <h3 className="flow-step-title">Log Diagnostic Test Report</h3>
                  <p className="flow-step-sub">
                    Add lab results, ECG, or imaging findings for authorized patients.
                  </p>
                </div>
              </div>
            </div>

            <form className="dash-form" onSubmit={(e) => handleSaveReport(e, false)}>
              <label className="dash-field">
                <span>Authorized Patient *</span>
                <select
                  required
                  value={effectiveReportPatientId}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      patientId: e.target.value,
                      appointmentId: '',
                    }))
                  }
                >
                  {authorizedPatientOptions.length === 0 && (
                    <option value="">No authorized patients yet</option>
                  )}
                  {authorizedPatientOptions.map((p) => (
                    <option key={p.patientId} value={p.patientId}>
                      {p.fullName}
                      {p.email ? ` (${p.email})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              {patientAppointmentsForReport.length > 0 && (
                <label className="dash-field">
                  <span>Related Appointment (Optional)</span>
                  <select
                    value={reportForm.appointmentId}
                    onChange={(e) => {
                      const apptId = e.target.value;
                      const matched = patientAppointmentsForReport.find(
                        (a) => a.id === apptId
                      );
                      setReportForm((prev) => ({
                        ...prev,
                        appointmentId: apptId,
                        hospitalId: matched?.hospitalId || prev.hospitalId,
                        customHospitalName:
                          matched?.hospitalName || prev.customHospitalName,
                      }));
                    }}
                  >
                    <option value="">General / Not linked to a specific visit</option>
                    {patientAppointmentsForReport.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.diseaseTitle} · {a.hospitalName} (
                        {formatDisplayDate(a.preferredDate)})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="dash-field">
                <span>Hospital *</span>
                <select
                  value={reportForm.hospitalId}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      hospitalId: e.target.value,
                    }))
                  }
                >
                  <option value="">
                    {doctorProfile.hospitalName
                      ? `Default (${doctorProfile.hospitalName})`
                      : 'Select hospital...'}
                  </option>
                  {hospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hospitalName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Report Title *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 12-Lead ECG, Lipid Profile"
                    value={reportForm.reportTitle}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        reportTitle: e.target.value,
                      }))
                    }
                  />
                </label>
                <label className="dash-field">
                  <span>Category *</span>
                  <select
                    value={reportForm.reportCategory}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        reportCategory: e.target.value,
                      }))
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

              <label className="dash-field">
                <span>Test Results *</span>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter measured values, biomarkers, or imaging impression..."
                  value={reportForm.testResults}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      testResults: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="dash-field">
                <span>Findings Summary (Optional)</span>
                <textarea
                  rows={2}
                  placeholder="Clinical summary or abnormal flags..."
                  value={reportForm.findingsSummary}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      findingsSummary: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="dash-field">
                <span>Report URL (Optional)</span>
                <input
                  type="url"
                  placeholder="https://..."
                  value={reportForm.reportUrl}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      reportUrl: e.target.value,
                    }))
                  }
                />
              </label>

              <button
                type="submit"
                className="btn btn-primary dash-submit-btn"
                disabled={savingReport || authorizedPatientOptions.length === 0}
              >
                <FileTextIcon size={15} />
                <span>{savingReport ? 'Saving Report...' : 'Save Diagnostic Report'}</span>
              </button>
            </form>
          </section>

          <section className="dash-card dash-card-accent-olive">
            <div className="flow-step-banner flow-step-banner-olive" style={{ marginBottom: '1.15rem' }}>
              <div className="flow-step-banner-left">
                <span className="flow-step-num">STEP 02</span>
                <div>
                  <h3 className="flow-step-title">Authorized Patient Test Reports</h3>
                  <p className="flow-step-sub">
                    Diagnostic records across hospitals for patients under your care.
                  </p>
                </div>
              </div>
              <div className="reports-header-actions">
                <span className="flow-step-pill">{filteredReports.length} Reports</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadReportResources}
                  disabled={reportsLoading}
                >
                  <RefreshIcon size={14} />
                  <span>{reportsLoading ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            <div className="dash-search-box" style={{ marginBottom: '1rem' }}>
              <SearchIcon size={16} />
              <input
                type="text"
                placeholder="Search by patient name, report title, category, or hospital..."
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
              />
            </div>

            {reportsLoading && reports.length === 0 ? (
              <div className="dash-empty-state">
                <p>Loading diagnostic reports...</p>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="dash-empty-state">
                <FileTextIcon size={24} />
                <p>No diagnostic reports match your filter yet.</p>
              </div>
            ) : (
              <div className="reports-grid">
                {filteredReports.map((rep) => {
                  const patientName =
                    rep.patientName || rep.patient?.fullName || 'Patient';
                  const doctorName =
                    rep.doctorName || rep.doctor?.fullName || '';
                  return (
                    <article key={rep.id} className="report-card">
                      <div className="report-card-top">
                        <div>
                          <span className="report-category-pill">
                            {rep.reportCategory || 'Lab Test'}
                          </span>
                          <h4>{rep.reportTitle}</h4>
                          <p className="appointment-subline">
                            Patient: <strong>{patientName}</strong>
                          </p>
                        </div>
                        <span className="timeline-date">
                          <CalendarIcon size={13} />
                          <span>
                            {formatDisplayDateTime(rep.testedAt || rep.createdAt)}
                          </span>
                        </span>
                      </div>

                      <div className="appointment-meta-chips">
                        <span className="hospital-pill">
                          <HospitalIcon size={13} />
                          <span>{rep.hospitalName}</span>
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
                        <p>{rep.testResults}</p>
                      </div>

                      {rep.findingsSummary && (
                        <div className="report-findings-box">
                          <span>Findings Summary</span>
                          <p>{rep.findingsSummary}</p>
                        </div>
                      )}

                      {rep.reportUrl && (
                        <div className="report-card-footer">
                          <a
                            href={rep.reportUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <ArrowRightIcon size={13} />
                            <span>Open Report</span>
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
      )}

      {/* MODAL: REFER PATIENT TO ANOTHER SPECIALIST */}
      {referModalAppt && (
        <div
          className="modal-backdrop"
          onClick={() => !submittingReferral && setReferModalAppt(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="refer-patient-title"
        >
          <div
            className="modal-container modal-container-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-badge">
              <ArrowRightIcon size={16} />
              <span>Cross-Hospital Specialist Referral</span>
            </div>

            <h3 id="refer-patient-title" className="modal-title">
              Refer {referModalAppt.patient?.fullName || 'Patient'}
            </h3>
            <p className="auth-subtitle">
              Current condition: <strong>{referModalAppt.diseaseTitle}</strong> at{' '}
              <strong>{referModalAppt.hospitalName}</strong>. Choose a target specialist’s active schedule to auto-assign their next Token #.
            </p>

            <form className="dash-form" onSubmit={handleSubmitReferral}>
              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Target Specialization *</span>
                  <select
                    value={refSpecialization}
                    onChange={(e) => setRefSpecialization(e.target.value)}
                  >
                    {SPECIALIZATIONS.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="dash-field">
                  <span>Target Date *</span>
                  <input
                    type="date"
                    required
                    min={getTodayIsoDate()}
                    value={refDate}
                    onChange={(e) => setRefDate(e.target.value)}
                  />
                </label>
              </div>

              <label className="dash-field">
                <span>Preferred Appointment Time (Optional)</span>
                <div className="time-input-row">
                  <input
                    type="time"
                    value={refTime}
                    onChange={(e) => setRefTime(e.target.value)}
                  />
                  {refTime && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setRefTime('')}
                    >
                      Any
                    </button>
                  )}
                </div>
              </label>

              <div className="dash-field">
                <span>Available Target Doctors &amp; Hospital Slots *</span>
                {refSlotsState.error && (
                  <div className="dash-alert dash-alert-error">
                    <AlertCircleIcon size={16} />
                    <span>{refSlotsState.error}</span>
                  </div>
                )}

                <div className="slot-picker-list" role="radiogroup" aria-label="Target specialist slots">
                  {refSlotsState.loading ? (
                    <div className="dash-empty-compact">
                      Loading available {refSpecialization} schedules...
                    </div>
                  ) : refSlotsState.slots.length === 0 ? (
                    <div className="dash-empty-compact">
                      No {refSpecialization} schedules available on {formatDisplayDate(refDate)}. Try another date or time.
                    </div>
                  ) : (
                    refSlotsState.slots.map((slot) => {
                      const isSelected = slot.scheduleId === selectedRefScheduleId;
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
                          onClick={() => setSelectedRefScheduleId(slot.scheduleId)}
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
                              {isFull ? 'Full' : `Next Token #${slot.nextTokenNumber}`}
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
                                {slot.spotsRemaining} / {slot.maxTokens} left
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <label className="dash-field">
                <span>Referral Reason *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Evaluate anxiety-induced palpitations & autonomic symptoms"
                  value={refReason}
                  onChange={(e) => setRefReason(e.target.value)}
                />
              </label>

              <label className="dash-field">
                <span>Clinical Referral Notes (Optional)</span>
                <textarea
                  rows={2}
                  placeholder="Key vitals, ECG summary, current tablets..."
                  value={refNotes}
                  onChange={(e) => setRefNotes(e.target.value)}
                />
              </label>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submittingReferral}
                  onClick={() => setReferModalAppt(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={
                    submittingReferral ||
                    !selectedRefSlot ||
                    selectedRefSlot.spotsRemaining <= 0
                  }
                >
                  {submittingReferral
                    ? 'Sending Referral...'
                    : selectedRefSlot
                      ? `Confirm Referral · Token #${selectedRefSlot.nextTokenNumber}`
                      : 'Select Target Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: QUICK ADD TEST REPORT FROM TAKE APPOINTMENT */}
      {quickReportPatient && (
        <div
          className="modal-backdrop"
          onClick={() => !savingReport && setQuickReportPatient(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-report-title"
        >
          <div
            className="modal-container modal-container-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-badge">
              <FileTextIcon size={16} />
              <span>Log Diagnostic Report</span>
            </div>

            <h3 id="quick-report-title" className="modal-title">
              Add Test Report · {quickReportPatient.fullName}
            </h3>
            <p className="auth-subtitle">
              This diagnostic report will immediately appear in the patient’s centralized record and across authorized hospitals.
            </p>

            <form className="dash-form" onSubmit={(e) => handleSaveReport(e, true)}>
              <div className="dash-form-row">
                <label className="dash-field">
                  <span>Report Title *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Resting 12-Lead ECG, Troponin-I"
                    value={reportForm.reportTitle}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        reportTitle: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="dash-field">
                  <span>Category *</span>
                  <select
                    value={reportForm.reportCategory}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        reportCategory: e.target.value,
                      }))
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
                  <span>Hospital *</span>
                  <select
                    value={reportForm.hospitalId}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        hospitalId: e.target.value,
                      }))
                    }
                  >
                    <option value="">
                      {reportForm.customHospitalName ||
                        doctorProfile.hospitalName ||
                        'Select hospital...'}
                    </option>
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.hospitalName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="dash-field">
                  <span>Tested Date &amp; Time</span>
                  <input
                    type="datetime-local"
                    value={reportForm.testedAt}
                    onChange={(e) =>
                      setReportForm((prev) => ({
                        ...prev,
                        testedAt: e.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <label className="dash-field">
                <span>Test Results *</span>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter exact values, readings, or diagnostic metrics..."
                  value={reportForm.testResults}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      testResults: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="dash-field">
                <span>Findings Summary (Optional)</span>
                <input
                  type="text"
                  placeholder="Concise clinical interpretation..."
                  value={reportForm.findingsSummary}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      findingsSummary: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="dash-field">
                <span>Report URL (Optional)</span>
                <input
                  type="url"
                  placeholder="https://..."
                  value={reportForm.reportUrl}
                  onChange={(e) =>
                    setReportForm((prev) => ({
                      ...prev,
                      reportUrl: e.target.value,
                    }))
                  }
                />
              </label>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingReport}
                  onClick={() => setQuickReportPatient(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingReport}
                >
                  {savingReport ? 'Saving Report...' : 'Save Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
