import React from 'react';
import { DatabaseIcon, ShieldCheckIcon } from '../icons/Icons';

const CURRENT_YEAR = 2026;

function navigateToAdmin(e) {
  if (e) e.preventDefault();
  if (window.location.pathname !== '/admin') {
    window.history.pushState({}, '', '/admin');
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function Footer() {
  return (
    <footer className="fld-footer">
      <div className="container">
        <div className="fld-footer-top">
          <div className="fld-footer-brand">
            <div className="fld-logo">
              <span className="fld-logo-tile" aria-hidden="true">
                <DatabaseIcon size={15} />
              </span>
              <span className="fld-logo-wm">
                <strong>MedCentral</strong>
                <span>.dbms</span>
              </span>
            </div>
            <p className="fld-footer-desc">
              A centralized hospital database platform connecting patients, authorized doctors, and centralized multi-hospital operations with strict privacy boundaries.
            </p>
            <div className="fld-footer-status font-mono-tag">
              <span className="fld-lookup-dot" />
              <span>Google OAuth · Express.js · Supabase</span>
            </div>
          </div>

          <div className="fld-footer-col">
            <h4>Navigation</h4>
            <ul>
              <li><a href="#overview">Overview</a></li>
              <li><a href="#how-it-works">Workflow Showcase</a></li>
              <li><a href="#about">Project Rationale</a></li>
              <li><a href="#security">Security Matrix</a></li>
            </ul>
          </div>

          <div className="fld-footer-col">
            <h4>System Roles</h4>
            <ul>
              <li><a href="#security">Verified Patient</a></li>
              <li><a href="#security">Authorized Doctor</a></li>
              <li>
                <a href="/admin" onClick={navigateToAdmin}>
                  Central Admin
                </a>
              </li>
              <li><a href="#objectives">Cross-Hospital Timeline</a></li>
            </ul>
          </div>

          <div className="fld-footer-col">
            <h4>Stack</h4>
            <ul className="fld-footer-stack font-mono-tag">
              <li>React 19 + Vite</li>
              <li>Express.js API</li>
              <li>Supabase PostgreSQL</li>
            </ul>
          </div>
        </div>

        <div className="fld-footer-bottom">
          <p>&copy; {CURRENT_YEAR} MedCentral DBMS. Centralized Database Management System for Hospitals.</p>
          <span className="fld-footer-privacy">
            <ShieldCheckIcon size={14} />
            <span>Role-governed medical record integrity</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
