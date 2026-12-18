import React from 'react';
import {
  ActivityIcon,
  DatabaseIcon,
  HospitalIcon,
  LockIcon,
  PatientIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';

export default function Hero({ onSignUpClick, user }) {
  const ctaLabel = !user
    ? 'Start with Google'
    : user.onboardingCompleted
      ? 'Open Dashboard'
      : 'Finish Role Setup';

  return (
    <section id="overview" className="fld-hero-outer">
      <div className="fld-hero-stage">
        {/* Atmospheric Sky & Soft Clouds */}
        <div className="fld-sky-backdrop" aria-hidden="true">
          <div className="fld-cloud fld-cloud-1" />
          <div className="fld-cloud fld-cloud-2" />
          <div className="fld-cloud fld-cloud-3" />
        </div>

        {/* Center Hero Copy */}
        <div className="fld-hero-content">
          <div className="fld-badge fld-anim-1">
            <span className="fld-badge-shield" aria-hidden="true">
              <ShieldCheckIcon size={13} />
            </span>
            <span>Secured by</span>
            <span className="font-mono-tag">Google OAuth · Supabase</span>
          </div>

          <h1 className="fld-h1 font-serif-display">
            <span className="fld-anim-2">The clinical database</span>
            <span className="fld-anim-3">for hospitals and care teams.</span>
            <span className="fld-anim-4">Connected together, live</span>
          </h1>

          <div className="fld-hero-cta-wrap fld-anim-5">
            <button type="button" className="fld-cta-btn" onClick={onSignUpClick}>
              {ctaLabel}
            </button>
            <a href="#how-it-works" className="fld-cta-ghost">
              Explore workflow
            </a>
          </div>
        </div>

        {/* Rising Frosted Showcase Card */}
        <div className="fld-crm-wrap fld-anim-6">
          <div className="fld-crm-card">
            <div className="fld-crm-top">
              <div className="fld-who">
                <span className="fld-who-tile">
                  <DatabaseIcon size={14} />
                </span>
                <div>
                  <b>MedCentral Network</b>
                  <small>centralized db · active</small>
                </div>
              </div>

              <div className="fld-board">
                <em>View:</em> Clinical Sync
                <ActivityIcon size={14} />
              </div>
            </div>

            <div className="fld-crm-body">
              {/* Left Metric Cards */}
              <div className="fld-crm-metrics">
                <div className="fld-subcard">
                  <div className="fld-subcard-head">
                    <span>Entities</span>
                    <span>23</span>
                  </div>
                  <div className="fld-nums-row">
                    <div className="fld-num fld-num-green">
                      <strong>12</strong>
                      <small>verified</small>
                    </div>
                    <div className="fld-num fld-num-ink">
                      <strong>10</strong>
                      <small>in care</small>
                    </div>
                    <div className="fld-num fld-num-red">
                      <strong>1</strong>
                      <small>pending</small>
                    </div>
                  </div>
                </div>

                <div className="fld-subcard">
                  <div className="fld-subcard-head">
                    <span>Synced records</span>
                    <span>today</span>
                  </div>
                  <div className="fld-big-stat">1 284</div>
                </div>
              </div>

              {/* Middle Vertical Role Rail */}
              <div className="fld-avs-rail" aria-hidden="true">
                <span className="fld-rail-dot dot-dark">
                  <PatientIcon size={13} />
                </span>
                <span className="fld-rail-dot dot-olive">
                  <StethoscopeIcon size={13} />
                </span>
                <span className="fld-rail-dot dot-blue">
                  <HospitalIcon size={13} />
                </span>
                <span className="fld-rail-dot dot-ink">
                  <LockIcon size={13} />
                </span>
              </div>

              {/* Right Live Clinical Feed */}
              <div className="fld-chat-card">
                <div className="fld-msg-bubble">
                  <div className="fld-msg-top">
                    <b>Dr. Rao</b>
                    <span>#cardiology-visit</span>
                    <ShieldCheckIcon size={12} />
                  </div>
                  <p>
                    <strong>@medcentral</strong> load patient’s prior hospital history?
                  </p>
                </div>

                <div className="fld-lookup-pill">
                  <span className="fld-lookup-dot" />
                  <span>Verifying treatment authorization</span>
                </div>

                <div className="fld-found-card">
                  <p className="found-lead">Authorized ✅</p>
                  <p>3 prior hospital visits across 2 connected clinics.</p>
                  <p>Allergies, diagnoses &amp; prescriptions synced.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rolling Sage Meadow Horizon */}
        <svg
          className="fld-meadow-svg"
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,155 C260,80 510,175 790,115 C1060,58 1260,120 1440,85 L1440,240 L0,240 Z"
            fill="#9cb08c"
            opacity="0.72"
          />
          <path
            d="M0,190 C320,120 610,205 940,145 C1180,105 1330,150 1440,125 L1440,240 L0,240 Z"
            fill="#7d8f68"
            opacity="0.88"
          />
          <path
            d="M0,218 C390,175 760,228 1120,185 C1270,168 1370,185 1440,175 L1440,240 L0,240 Z"
            fill="#627e4a"
            opacity="0.92"
          />
        </svg>
      </div>
    </section>
  );
}
