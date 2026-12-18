import React, { useState } from 'react';
import {
  ActivityIcon,
  CalendarIcon,
  CheckCircleIcon,
  DatabaseIcon,
  FileTextIcon,
  HospitalIcon,
  LockIcon,
  PatientIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';

const SHOWCASE_TABS = [
  {
    id: 'patients',
    label: 'Patients',
    sub: 'Token Booking & Reports',
    headline: 'Verified Patients',
    description:
      'Enter your disease or condition, match specialists scheduled for your chosen date and time, receive an instant Token #, and inspect your cross-hospital timeline and test reports.',
    cta: 'Book as Patient',
    mode: 'glass',
    glassMessage: {
      author: 'Maya',
      channel: '#new-appointment',
      prompt: '@medcentral chest discomfort tomorrow 09:00 AM.',
      status: 'Matching Cardiology schedules',
      replyLead: 'Confirmed · Token #1 ✅',
      replyLine1: 'Auto-accepted with Dr. Rao at Apollo Central Heart Hospital.',
      replyLine2: 'Lab reports & prior visits stay strictly self-scoped.',
    },
  },
  {
    id: 'doctors',
    label: 'Doctors',
    sub: 'Schedules & Referrals',
    headline: 'Authorized Doctors',
    description:
      'Publish availability across multiple hospitals, take token-ordered appointments, record diagnoses & tablets, refer patients to specialists, and review full patient timelines and reports.',
    cta: 'Open Doctor Flow',
    mode: 'grid',
    cards: [
      { title: 'Take Appointment', sub: 'Token-ordered queue', icon: CalendarIcon },
      { title: 'Update Schedule', sub: 'Multi-hospital slots', icon: HospitalIcon },
      { title: 'Tablets & Rx', sub: 'Complete & record', icon: FileTextIcon },
      { title: 'Cross-Referrals', sub: 'Auto-booked token', icon: LockIcon },
      { title: 'Test Reports', sub: 'Diagnostics & labs', icon: PatientIcon },
      { title: 'Real-Time Sync', sub: 'Supabase DB', icon: ActivityIcon },
    ],
  },
  {
    id: 'central-admin',
    label: 'Central Admin',
    sub: 'Network Operations',
    headline: 'Centralized Admin',
    description:
      'Oversee all connected hospitals from the passcode-gated /admin console: onboard facilities, monitor doctor schedules, inspect hospital-wise token queues, and audit full patient histories.',
    cta: 'Open Central Admin',
    isAdminAction: true,
    mode: 'glass',
    glassMessage: {
      author: 'Central Admin',
      channel: '#/admin-console',
      prompt: '@medcentral inspect Apollo Heart token queue & referrals.',
      status: 'Syncing centralized hospital network',
      replyLead: 'Live Queue Active ✅',
      replyLine1: 'Token #1–#3 active · Cardiology → Psychiatry referral linked.',
      replyLine2: 'Full cross-hospital history & lab reports ready for inspection.',
    },
  },
  {
    id: 'security',
    label: 'Privacy',
    sub: 'Zero Cross-Visibility',
    headline: 'Privacy',
    description:
      'Row-level isolation and backend authorization middleware guarantee zero cross-patient visibility, masked doctor caseloads, and verifiable Google OAuth identities.',
    cta: 'Inspect Controls',
    mode: 'grid',
    cards: [
      { title: 'Google OAuth 2.0', sub: 'Verified emails', icon: ShieldCheckIcon },
      { title: 'httpOnly JWT', sub: 'Signed sessions', icon: LockIcon },
      { title: 'Row Level Security', sub: 'Supabase Postgres', icon: DatabaseIcon },
      { title: 'Treatment Gate', sub: '403 if unauthorized', icon: StethoscopeIcon },
      { title: 'Caseload Masking', sub: 'Hidden from patients', icon: CheckCircleIcon },
      { title: 'Audit Logging', sub: 'Every auth & visit', icon: ActivityIcon },
    ],
  },
];

export default function HowItWorksSection({ onSignUpClick }) {
  const [activeId, setActiveId] = useState('patients');
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeId) || SHOWCASE_TABS[0];

  const handleTabCta = () => {
    if (activeTab.isAdminAction) {
      if (window.location.pathname !== '/admin') {
        window.history.pushState({}, '', '/admin');
      }
      window.dispatchEvent(new PopStateEvent('popstate'));
      return;
    }
    onSignUpClick();
  };

  return (
    <section id="how-it-works" className="fld-showcase-section">
      <div className="fld-showcase-header text-center">
        <h2 className="fld-h2 font-serif-display">
          <span>One centralized system,</span>
          <span>built around clinical trust.</span>
        </h2>
      </div>

      <div className="fld-showcase-grid">
        {/* Left Alabaster Tabbed Panel */}
        <div className="fld-panel">
          <div className="fld-tabs" role="tablist" aria-label="Platform workflows">
            {SHOWCASE_TABS.map((tab) => {
              const isSelected = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`fld-tab ${isSelected ? 'is-active' : 'is-off'}`}
                  onClick={() => setActiveId(tab.id)}
                >
                  <b>{tab.label}</b>
                  <small>{tab.sub}</small>
                  <span className="fld-tab-bar" />
                </button>
              );
            })}
          </div>

          <div className="fld-panel-copy">
            <h3 className="font-serif-display">{activeTab.headline}</h3>
            <p>{activeTab.description}</p>
            <button type="button" className="fld-cta-btn" onClick={handleTabCta}>
              {activeTab.cta}
            </button>
          </div>
        </div>

        {/* Right Atmospheric Visual Panel */}
        <div className="fld-pic-panel">
          <div className="fld-pic-sky" aria-hidden="true" />

          {activeTab.mode === 'glass' ? (
            <div className="fld-glass-card">
              <div className="fld-glass-chips">
                <span className="is-on">
                  <StethoscopeIcon size={13} />
                </span>
                <span>
                  <HospitalIcon size={13} />
                </span>
                <span>
                  <PatientIcon size={13} />
                </span>
                <span>
                  <DatabaseIcon size={13} />
                </span>
              </div>

              <div className="fld-glass-msg">
                <div className="fld-msg-top">
                  <b>{activeTab.glassMessage.author}</b>
                  <span>{activeTab.glassMessage.channel}</span>
                </div>
                <p>{activeTab.glassMessage.prompt}</p>
              </div>

              <div className="fld-lookup-pill fld-glass-lookup">
                <span className="fld-lookup-dot" />
                <span>{activeTab.glassMessage.status}</span>
              </div>

              <div className="fld-found-card fld-glass-found">
                <p className="found-lead">{activeTab.glassMessage.replyLead}</p>
                <p>{activeTab.glassMessage.replyLine1}</p>
                <p>{activeTab.glassMessage.replyLine2}</p>
              </div>
            </div>
          ) : (
            <div className="fld-ints-stage">
              <div className="fld-ints-grid">
                {activeTab.cards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div key={card.title} className="fld-int-card">
                      <span className="fld-int-icon">
                        <Icon size={18} />
                      </span>
                      <div>
                        <b>{card.title}</b>
                        <small>{card.sub}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="fld-int-wire" aria-hidden="true" />
              <div className="fld-ai-pill">
                <div>
                  <span className="is-coral">
                    <DatabaseIcon size={18} />
                  </span>
                  <span>
                    <ShieldCheckIcon size={18} />
                  </span>
                  <span>
                    <StethoscopeIcon size={18} />
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Soft Ground Ridge */}
          <svg
            className="fld-pic-ridge"
            viewBox="0 0 700 180"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,120 C190,65 410,145 700,82 L700,180 L0,180 Z"
              fill="#6f8460"
              opacity="0.88"
            />
            <path
              d="M0,152 C240,115 490,165 700,130 L700,180 L0,180 Z"
              fill="#556b45"
              opacity="0.95"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
