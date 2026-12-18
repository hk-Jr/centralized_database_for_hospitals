import React from 'react';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  DatabaseIcon,
  FileTextIcon,
  NetworkIcon,
} from '../icons/Icons';

export default function AboutSection() {
  return (
    <section id="about" className="section section-editorial">
      <div className="container">
        <div className="section-header text-center">
          <span className="section-eyebrow">Project Rationale</span>
          <h2 className="section-title">
            Transforming fragmented hospital records into one calm source of truth
          </h2>
          <p className="section-subtitle">
            Medical histories are often trapped inside isolated hospital databases, causing redundant lab work and clinical blindspots. MedCentral DBMS connects institutions while keeping strict patient authorization gates.
          </p>
        </div>

        <div className="about-comparison-grid">
          <div className="editorial-card editorial-card-warn">
            <div className="editorial-card-badge badge-crimson">
              <AlertCircleIcon size={15} />
              <span>Fragmented Reality</span>
            </div>
            <h3 className="editorial-card-title font-serif-display">Isolated Data Silos</h3>
            <p className="editorial-card-desc">
              When patients switch clinics or visit specialists, vital medical context rarely travels with them.
            </p>
            <ul className="editorial-list">
              <li>
                <strong>Closed Local Databases:</strong> Hospitals cannot share verified treatment history securely.
              </li>
              <li>
                <strong>Repeated Diagnostics:</strong> Patients undergo redundant blood work and imaging scans.
              </li>
              <li>
                <strong>Clinical Blindspots:</strong> Doctors treat without visibility into drug allergies or past diagnoses.
              </li>
            </ul>
          </div>

          <div className="editorial-card editorial-card-olive">
            <div className="editorial-card-badge badge-olive">
              <CheckCircleIcon size={15} />
              <span>MedCentral Approach</span>
            </div>
            <h3 className="editorial-card-title font-serif-display">Unified Clinical Repository</h3>
            <p className="editorial-card-desc">
              Relational Supabase tables bridge patients, doctors, hospitals, appointments, and treatment records.
            </p>
            <ul className="editorial-list">
              <li>
                <strong>Cross-Hospital Timelines:</strong> Authorized doctors see every hospital and physician visited.
              </li>
              <li>
                <strong>Consent-Driven Access:</strong> Treatment linkage activates only after appointment acceptance.
              </li>
              <li>
                <strong>Complete Patient Ownership:</strong> Patients review their own history anytime without clutter.
              </li>
            </ul>
          </div>
        </div>

        <div className="about-pillars-container">
          <div className="editorial-pillar">
            <div className="pillar-icon-tile">
              <DatabaseIcon size={20} />
            </div>
            <div>
              <h4>Structured Relational Schema</h4>
              <p>Normalized PostgreSQL tables link users, patients, doctors, hospitals, appointments, and records.</p>
            </div>
          </div>

          <div className="editorial-pillar">
            <div className="pillar-icon-tile">
              <FileTextIcon size={20} />
            </div>
            <div>
              <h4>Lifelong Record Continuity</h4>
              <p>Diagnoses, prescriptions, and hospital snapshots remain preserved across every visit.</p>
            </div>
          </div>

          <div className="editorial-pillar">
            <div className="pillar-icon-tile">
              <NetworkIcon size={20} />
            </div>
            <div>
              <h4>Multi-Facility Interoperability</h4>
              <p>Built on Express.js REST APIs and Supabase so new clinics onboard in minutes.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
