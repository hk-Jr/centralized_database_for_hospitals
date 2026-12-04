import React from 'react';
import { CalendarIcon, FileTextIcon, HospitalIcon, StethoscopeIcon } from '../icons/Icons';
import { formatDisplayDate, STATUS_META } from './dashboardUtils';

export default function TimelineView({
  hospitalsVisited = [],
  timeline = [],
  emptyHospitalsText = 'No previous hospital visits recorded yet.',
  emptyTimelineText = 'No clinical visits or medical records on the timeline yet.',
}) {
  return (
    <div className="timeline-section-stack">
      <div className="dash-card">
        <div className="dash-card-header">
          <div>
            <h3>Previous Hospitals Visited</h3>
            <p>Distinct hospitals connected across authorized consultations and clinical records.</p>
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
              <div key={hospital.hospitalKey} className="hospital-visit-card">
                <div className="hospital-visit-top">
                  <div className="hospital-visit-icon">
                    <HospitalIcon size={18} />
                  </div>
                  <span className="hospital-visit-count">
                    {hospital.visitCount} {hospital.visitCount === 1 ? 'visit' : 'visits'}
                  </span>
                </div>
                <h4>{hospital.hospitalName}</h4>
                <p className="hospital-visit-meta">
                  Last visit: <strong>{formatDisplayDate(hospital.lastVisitDate)}</strong>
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

      <div className="dash-card">
        <div className="dash-card-header">
          <div>
            <h3>Cross-Hospital Medical Timeline</h3>
            <p>Chronological record of hospitals visited, attending doctors, diagnoses, and prescriptions.</p>
          </div>
          <span className="dash-count-badge">{timeline.length} Events</span>
        </div>

        {timeline.length === 0 ? (
          <div className="dash-empty-state">
            <FileTextIcon size={24} />
            <p>{emptyTimelineText}</p>
          </div>
        ) : (
          <div className="medical-timeline">
            {timeline.map((event) => {
              const statusInfo = STATUS_META[event.status] || STATUS_META.completed;
              return (
                <div key={event.id} className="timeline-item">
                  <div className={`timeline-dot timeline-dot-${statusInfo.tone}`} />
                  <div className="timeline-card">
                    <div className="timeline-card-top">
                      <div className="timeline-badges">
                        <span className="hospital-pill">
                          <HospitalIcon size={13} />
                          <span>{event.hospitalName}</span>
                        </span>
                        <span className={`status-pill status-${statusInfo.tone}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                      <span className="timeline-date">
                        <CalendarIcon size={14} />
                        <span>{formatDisplayDate(event.date)}</span>
                      </span>
                    </div>

                    <h4 className="timeline-title">{event.title}</h4>

                    <div className="timeline-doctor-row">
                      <StethoscopeIcon size={15} />
                      <span>
                        <strong>{event.doctorName}</strong>
                        {event.specialization ? ` · ${event.specialization}` : ''}
                      </span>
                    </div>

                    {event.prescription && (
                      <div className="timeline-detail-box">
                        <span>Prescription</span>
                        <p>{event.prescription}</p>
                      </div>
                    )}

                    {event.notes && (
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
