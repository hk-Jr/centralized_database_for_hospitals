import React from 'react';
import {
  CheckCircleIcon,
  EyeOffIcon,
  LockIcon,
  PatientIcon,
  StethoscopeIcon,
} from '../icons/Icons';

const SECURITY_RULES = [
  {
    icon: StethoscopeIcon,
    title: 'Doctor Authorization Scoping',
    badge: 'Strict Treatment Scope',
    description:
      'Doctors only unlock medical timelines for patients with an accepted or completed treatment relationship.',
  },
  {
    icon: PatientIcon,
    title: 'Patient Self-Sovereign Access',
    badge: 'Direct Personal Access',
    description:
      'Patients inspect their own appointments, previous hospitals visited, and prescriptions immediately.',
  },
  {
    icon: EyeOffIcon,
    title: 'Zero Cross-Patient Visibility',
    badge: 'Absolute Data Boundary',
    description:
      'Patients can never browse, search, or discover another patient’s medical records or identifiers.',
  },
  {
    icon: LockIcon,
    title: 'Doctor Caseload Masking',
    badge: 'Workload Masked',
    description:
      'Patient-facing directories show doctor specialization and hospital affiliation without exposing patient counts.',
  },
];

export default function SecuritySection() {
  return (
    <section id="security" className="section section-editorial">
      <div className="container">
        <div className="section-header text-center">
          <span className="section-eyebrow">Zero-Trust Healthcare Governance</span>
          <h2 className="section-title">Rigorous access control &amp; privacy</h2>
          <p className="section-subtitle">
            Fine-grained authorization checks enforced on the Express API layer and backed by Supabase Row Level Security.
          </p>
        </div>

        <div className="security-rules-grid">
          {SECURITY_RULES.map((rule) => {
            const Icon = rule.icon;
            return (
              <div key={rule.title} className="security-rule-card">
                <div className="security-rule-top">
                  <span className="objective-icon-box">
                    <Icon size={19} />
                  </span>
                  <span className="rule-mono-badge font-mono-tag">{rule.badge}</span>
                </div>
                <h3>{rule.title}</h3>
                <p>{rule.description}</p>
                <div className="rule-footer-tag">
                  <CheckCircleIcon size={14} />
                  <span>Enforced by Backend Middleware</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="matrix-panel">
          <div className="matrix-header">
            <h3 className="font-serif-display">Role Access Matrix</h3>
            <p>Privilege boundaries across Centralized Admin (/admin), Authorized Doctor, and Verified Patient accounts.</p>
          </div>
          <div className="matrix-table-wrap">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Platform Resource</th>
                  <th>Centralized Admin</th>
                  <th>Authorized Doctor</th>
                  <th>Verified Patient</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Own / Assigned Medical History</strong>
                    <span>Diagnoses, tablets, test reports, visited hospitals</span>
                  </td>
                  <td><span className="pill-tag pill-olive">Full Audit (/admin)</span></td>
                  <td><span className="pill-tag pill-olive">Treatment Scoped</span></td>
                  <td><span className="pill-tag pill-olive">Full Self Access</span></td>
                </tr>
                <tr>
                  <td>
                    <strong>Other Patients&apos; Records</strong>
                    <span>Cross-patient clinical data</span>
                  </td>
                  <td><span className="pill-tag pill-muted">Passcode Gated</span></td>
                  <td><span className="pill-tag pill-crimson">Blocked</span></td>
                  <td><span className="pill-tag pill-crimson">Strictly Blocked</span></td>
                </tr>
                <tr>
                  <td>
                    <strong>Doctor Schedules &amp; Token Queues</strong>
                    <span>Multi-hospital windows &amp; patient caseloads</span>
                  </td>
                  <td><span className="pill-tag pill-olive">All Hospitals</span></td>
                  <td><span className="pill-tag pill-olive">Own Schedules</span></td>
                  <td><span className="pill-tag pill-crimson">Caseload Masked</span></td>
                </tr>
                <tr>
                  <td>
                    <strong>Clinical Record Creation</strong>
                    <span>Saving diagnosis, tablets &amp; prescriptions</span>
                  </td>
                  <td><span className="pill-tag pill-crimson">Blocked</span></td>
                  <td><span className="pill-tag pill-olive">Authorized Only</span></td>
                  <td><span className="pill-tag pill-crimson">Blocked</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
