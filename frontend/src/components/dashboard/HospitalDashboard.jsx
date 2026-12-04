import React from 'react';
import { ActivityIcon, CheckCircleIcon, ClockIcon, HospitalIcon, StethoscopeIcon } from '../icons/Icons';

export default function HospitalDashboard({ data }) {
  const hospital = data?.hospitalProfile || {};
  const doctors = data?.affiliatedDoctors || [];
  const stats = data?.stats || {};

  return (
    <div className="role-dashboard">
      <div className="dash-kpi-grid">
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-blue">
            <StethoscopeIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Affiliated Doctors</span>
            <strong className="kpi-value">{stats.affiliatedDoctorsCount ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-slate">
            <ActivityIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Facility Appointments</span>
            <strong className="kpi-value">{stats.totalAppointments ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-amber">
            <ClockIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Pending Review</span>
            <strong className="kpi-value">{stats.pendingAppointments ?? 0}</strong>
          </div>
        </div>
        <div className="dash-kpi-card">
          <div className="dash-kpi-icon kpi-teal">
            <CheckCircleIcon size={20} />
          </div>
          <div>
            <span className="kpi-label">Completed Visits</span>
            <strong className="kpi-value">{stats.completedAppointments ?? 0}</strong>
          </div>
        </div>
      </div>

      <section className="dash-card">
        <div className="dash-card-header">
          <div>
            <h3>{hospital.hospital_name || 'Registered Hospital Facility'}</h3>
            <p>
              Reg. No: <strong>{hospital.registration_number || '—'}</strong>
              {hospital.address ? ` · ${hospital.address}` : ''}
            </p>
          </div>
          <span className="status-pill status-teal">
            {hospital.verification_status || 'pending'}
          </span>
        </div>

        {doctors.length === 0 ? (
          <div className="dash-empty-state">
            <HospitalIcon size={24} />
            <p>No doctors are currently linked to this hospital ID yet.</p>
          </div>
        ) : (
          <div className="appointment-cards-stack">
            {doctors.map((doc) => (
              <div key={doc.id} className="appointment-item-card compact-card">
                <div className="appointment-item-top">
                  <div>
                    <h4>{doc.fullName}</h4>
                    <p className="appointment-subline">
                      {doc.specialization} · License: {doc.medicalLicenseNumber}
                    </p>
                  </div>
                  <span className="status-pill status-success">{doc.verificationStatus}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
