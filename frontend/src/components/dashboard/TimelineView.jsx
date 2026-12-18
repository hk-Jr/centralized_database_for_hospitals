import React, { useMemo } from 'react';
import {
  ArrowRightIcon,
  CalendarIcon,
  FileTextIcon,
  HospitalIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import { formatDisplayDateTime, STATUS_META } from './dashboardUtils';

function buildReferralTrailText(event) {
  const ref = event.referral || event;
  const toDoctor =
    ref.toDoctorName || ref.toDoctor?.fullName || event.toDoctorName || '';
  const toSpec =
    ref.targetSpecialization ||
    ref.toDoctorSpecialization ||
    ref.toSpecialization ||
    ref.toDoctor?.specialization ||
    event.specialization ||
    '';
  const toHospital = ref.toHospitalName || event.toHospitalName || '';
  const fromDoctor =
    ref.fromDoctorName || ref.fromDoctor?.fullName || event.fromDoctorName || '';
  const fromHospital = ref.fromHospitalName || event.fromHospitalName || '';
  const refDate = ref.referredAt || ref.referredDate || event.date;
  const refTime = ref.referredTime || ref.appointmentTime || event.time || event.preferredTime;

  if (!toDoctor && !toHospital) return null;

  const reasonText = (ref.reason || event.reason || '').trim();
  let notesText = (
    ref.notes || (event.eventType === 'referral' ? event.notes : '') || ''
  ).trim();
  if (reasonText && notesText === reasonText) {
    notesText = '';
  } else if (reasonText && notesText.startsWith(`${reasonText} — `)) {
    notesText = notesText.slice(reasonText.length + 3).trim();
  }

  return {
    toDoctor,
    toSpec,
    toHospital,
    fromDoctor,
    fromHospital,
    reason: reasonText,
    notes: notesText,
    when: refDate ? formatDisplayDateTime(refDate, refTime) : '',
  };
}

export default function TimelineView({
  hospitalsVisited = [],
  timeline = [],
  referrals = [],
  emptyHospitalsText = 'No previous hospital visits recorded yet.',
  emptyTimelineText = 'No clinical visits or medical records on the timeline yet.',
}) {
  const mergedTimeline = useMemo(() => {
    const hasReferralEvents = timeline.some(
      (ev) => ev.eventType === 'referral' || ev.type === 'referral'
    );

    if (hasReferralEvents || !referrals || referrals.length === 0) {
      return timeline;
    }

    const mappedReferrals = referrals.map((ref) => ({
      id: `ref-${ref.id}`,
      eventType: 'referral',
      status: 'referred',
      hospitalId: ref.toHospitalId || ref.fromHospitalId || null,
      hospitalName: ref.toHospitalName || ref.fromHospitalName || 'Hospital Transfer',
      fromHospitalName: ref.fromHospitalName,
      toHospitalName: ref.toHospitalName,
      fromDoctorName: ref.fromDoctor?.fullName || ref.fromDoctorName || 'Referring Doctor',
      toDoctorName: ref.toDoctor?.fullName || ref.toDoctorName || 'Specialist',
      targetSpecialization:
        ref.targetSpecialization ||
        ref.toDoctorSpecialization ||
        ref.toDoctor?.specialization ||
        '',
      doctorName: ref.fromDoctor?.fullName || ref.fromDoctorName || 'Referring Doctor',
      specialization:
        ref.fromDoctor?.specialization || ref.fromDoctorSpecialization || '',
      title: `Cross-Specialty Referral → ${ref.targetSpecialization || 'Specialist'}`,
      reason: ref.reason,
      notes: ref.notes,
      date: ref.referredAt || ref.createdAt,
      time: ref.referredAppointmentTime || '',
      tokenNumber:
        ref.referredAppointmentTokenNumber ??
        ref.referredAppointment?.tokenNumber ??
        ref.tokenNumber ??
        null,
    }));

    return [...timeline, ...mappedReferrals].sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
  }, [timeline, referrals]);

  return (
    <div className="timeline-section-stack">
      <div className="dash-card dash-card-accent-dark">
        <div className="dash-card-header">
          <div>
            <h3>Previous Hospitals Visited</h3>
            <p>Distinct hospitals connected across authorized consultations, referrals, and clinical records.</p>
          </div>
          <span className="dash-count-badge">{hospitalsVisited.length} Hospitals</span>
        </div>

        {hospitalsVisited.length === 0 ? (
          <div className="dash-empty-state">
            <HospitalIcon size={24} />
            <p>{emptyHospitalsText}</p>
          </div>
        ) : (
          <div className="hospitals-visited-grid">
            {hospitalsVisited.map((hospital) => (
              <div key={hospital.hospitalKey || hospital.hospitalName} className="hospital-visit-card">
                <div className="hospital-visit-top">
                  <div className="hospital-visit-icon">
                    <HospitalIcon size={18} />
                  </div>
                  <span className="hospital-visit-count">
                    {hospital.visitCount} {hospital.visitCount === 1 ? 'visit' : 'visits'}
                  </span>
                </div>
                <h4>{hospital.hospitalName}</h4>
                {hospital.hospitalAddress && (
                  <p className="hospital-visit-address">{hospital.hospitalAddress}</p>
                )}
                <p className="hospital-visit-meta">
                  Last visit: <strong>{formatDisplayDateTime(hospital.lastVisitDate)}</strong>
                </p>
                {hospital.doctorsConsulted?.length > 0 && (
                  <p className="hospital-visit-meta">
                    Doctors: {hospital.doctorsConsulted.join(', ')}
                  </p>
                )}
                {hospital.conditions?.length > 0 && (
                  <div className="hospital-tags">
                    {hospital.conditions.map((cond) => (
                      <span key={cond} className="condition-chip">
                        {cond}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dash-card dash-card-accent-olive">
        <div className="dash-card-header">
          <div>
            <h3>Cross-Hospital Medical Timeline</h3>
            <p>
              Chronological record of hospitals visited, dates &amp; times, token numbers, tablets prescribed, and referrals.
            </p>
          </div>
          <span className="dash-count-badge">{mergedTimeline.length} Events</span>
        </div>

        {mergedTimeline.length === 0 ? (
          <div className="dash-empty-state">
            <FileTextIcon size={24} />
            <p>{emptyTimelineText}</p>
          </div>
        ) : (
          <div className="medical-timeline">
            {mergedTimeline.map((event) => {
              const isReferralEvent =
                event.eventType === 'referral' || event.type === 'referral';
              const statusInfo = isReferralEvent
                ? STATUS_META.referred
                : STATUS_META[event.status] || STATUS_META.completed;
              const eventTime =
                event.time || event.appointmentTime || event.preferredTime || '';
              const referralTrail = buildReferralTrailText(event);
              const referredByName =
                event.referredByDoctorName ||
                event.referredByDoctor?.fullName ||
                event.referredBy ||
                '';

              return (
                <div key={event.id} className="timeline-item">
                  <div className={`timeline-dot timeline-dot-${statusInfo.tone}`} />
                  <div className={`timeline-card ${isReferralEvent ? 'timeline-card-referral' : ''}`}>
                    <div className="timeline-card-top">
                      <div className="timeline-badges">
                        <span className="hospital-pill">
                          <HospitalIcon size={13} />
                          <span>
                            {isReferralEvent && event.fromHospitalName && event.toHospitalName
                              ? `${event.fromHospitalName} → ${event.toHospitalName}`
                              : event.hospitalName}
                          </span>
                        </span>
                        {event.tokenNumber != null && (
                          <span className="token-badge">Token #{event.tokenNumber}</span>
                        )}
                        <span className={`status-pill status-${statusInfo.tone}`}>
                          {isReferralEvent ? 'Referral' : statusInfo.label}
                        </span>
                      </div>
                      <span className="timeline-date">
                        <CalendarIcon size={14} />
                        <span>{formatDisplayDateTime(event.date, eventTime)}</span>
                      </span>
                    </div>

                    <h4 className="timeline-title">{event.title}</h4>

                    <div className="timeline-doctor-row">
                      <StethoscopeIcon size={15} />
                      <span>
                        <strong>{event.doctorName}</strong>
                        {(isReferralEvent
                          ? event.fromDoctorSpecialization
                          : event.specialization)
                          ? ` · ${
                              isReferralEvent
                                ? event.fromDoctorSpecialization
                                : event.specialization
                            }`
                          : ''}
                      </span>
                      {referredByName && (
                        <span className="referral-source-pill">
                          <ArrowRightIcon size={12} />
                          <span>Referred by {referredByName}</span>
                        </span>
                      )}
                    </div>

                    {referralTrail && (
                      <div className="timeline-referral-box">
                        <div className="timeline-referral-head">
                          <ArrowRightIcon size={14} />
                          <span>
                            Referred to <strong>{referralTrail.toDoctor}</strong>
                            {referralTrail.toSpec ? ` (${referralTrail.toSpec})` : ''} at{' '}
                            <strong>{referralTrail.toHospital || 'Target Hospital'}</strong>
                            {referralTrail.when ? ` on ${referralTrail.when}` : ''}
                          </span>
                        </div>
                        {referralTrail.reason && (
                          <p className="timeline-referral-reason">
                            <strong>Reason:</strong> {referralTrail.reason}
                          </p>
                        )}
                        {referralTrail.notes && (
                          <p className="timeline-referral-notes">{referralTrail.notes}</p>
                        )}
                      </div>
                    )}

                    {event.prescription && (
                      <div className="timeline-detail-box timeline-prescription-box">
                        <span>Tablets / Prescription Given</span>
                        <p>{event.prescription}</p>
                      </div>
                    )}

                    {!isReferralEvent && event.notes && (
                      <div className="timeline-detail-box">
                        <span>Clinical Notes</span>
                        <p>{event.notes}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
