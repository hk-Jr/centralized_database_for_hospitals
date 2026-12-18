import React from 'react';
import { ShieldCheckIcon } from '../icons/Icons';

function navigateToAdmin(e) {
  if (e) e.preventDefault();
  if (window.location.pathname !== '/admin') {
    window.history.pushState({}, '', '/admin');
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function CtaSection({ onSignUpClick, user }) {
  const ctaLabel = !user
    ? 'Sign In with Google'
    : user.onboardingCompleted
      ? 'Open Dashboard'
      : 'Complete Role Setup';

  return (
    <section className="section-cta-wrap">
      <div className="container">
        <div className="fld-cta-panel">
          <span className="section-eyebrow">Ready to Connect</span>
          <h2 className="fld-cta-title font-serif-display">
            Calm, unified medical records across every hospital visit.
          </h2>
          <p className="fld-cta-desc">
            Authenticate with Google as a Verified Patient or Authorized Doctor for token-numbered appointments, referrals, and cross-hospital timelines—or open Centralized Admin for live hospital queue orchestration.
          </p>
          <div
            className="fld-cta-actions"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}
          >
            <button type="button" className="fld-cta-btn" onClick={onSignUpClick}>
              {ctaLabel}
            </button>
            <a
              href="/admin"
              className="fld-cta-ghost"
              onClick={navigateToAdmin}
              style={{ border: '1px solid var(--line-strong)' }}
            >
              Central Admin
            </a>
          </div>
          <div className="fld-cta-note">
            <ShieldCheckIcon size={15} />
            <span>Role-Based Governance · Zero Cross-Patient Visibility · Passcode-Gated Central Admin</span>
          </div>
        </div>
      </div>
    </section>
  );
}
