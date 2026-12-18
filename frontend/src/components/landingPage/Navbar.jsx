import React, { useEffect, useState } from 'react';
import {
  CloseIcon,
  DatabaseIcon,
  HospitalIcon,
  LockIcon,
  LogOutIcon,
  MenuIcon,
  PatientIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';
import UserAvatar from '../icons/UserAvatar';

const ROLE_LABELS = {
  patient: 'Patient',
  doctor: 'Doctor',
};

const NAV_PILLS = [
  { id: 'overview', label: 'Home', icon: DatabaseIcon },
  { id: 'how-it-works', label: 'Workflow', icon: StethoscopeIcon },
  { id: 'about', label: 'Platform', icon: HospitalIcon },
  { id: 'objectives', label: 'Architecture', icon: PatientIcon },
  { id: 'security', label: 'Security', icon: LockIcon },
];

export default function Navbar({ onSignUpClick, onGoToDashboard, user, onSignOut }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePill, setActivePill] = useState('overview');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const closeMenu = () => setMobileMenuOpen(false);
  const roleLabel = user?.role ? ROLE_LABELS[user.role] || user.role : 'Setup';

  const handlePillClick = (id) => {
    setActivePill(id);
    if (id === 'overview') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenCentralAdmin = (e) => {
    if (e) e.preventDefault();
    closeMenu();
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <header className={`fld-nav-wrap ${scrolled ? 'fld-nav-scrolled' : ''}`}>
      <div className="fld-nav-inner">
        {/* Left Wordmark */}
        <a
          href="#overview"
          className="fld-logo"
          onClick={(e) => {
            e.preventDefault();
            handlePillClick('overview');
          }}
        >
          <span className="fld-logo-tile" aria-hidden="true">
            <DatabaseIcon size={15} />
          </span>
          <span className="fld-logo-wm">
            <strong>MedCentral</strong>
            <span>.dbms</span>
          </span>
        </a>

        {/* Center Floating White Pill */}
        <nav className="fld-pill-nav" aria-label="Section navigation">
          {NAV_PILLS.map((item) => {
            const Icon = item.icon;
            const isActive = activePill === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`fld-pill-btn ${isActive ? 'is-on' : ''}`}
                onClick={() => handlePillClick(item.id)}
                title={item.label}
                aria-label={item.label}
              >
                <Icon size={16} />
                <span className="fld-pill-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Action */}
        <div className="fld-nav-actions">
          <a
            href="/admin"
            className="fld-wl-btn"
            onClick={handleOpenCentralAdmin}
            title="Open Centralized Admin Console"
          >
            <LockIcon size={14} />
            <span>Central Admin</span>
          </a>

          {user ? (
            <div className="fld-user-actions">
              <button
                type="button"
                className="fld-user-pill"
                onClick={user.onboardingCompleted ? onGoToDashboard : onSignUpClick}
              >
                {user && (
                  <UserAvatar
                    src={user.avatarUrl}
                    name={user.fullName}
                    email={user.email}
                    imgClassName="fld-user-avatar"
                    fallbackClassName="fld-user-fallback"
                  />
                )}
                <span className="fld-user-name">{user.fullName || user.email}</span>
                <span className="fld-user-role">
                  {user.onboardingCompleted ? `Dashboard · ${roleLabel}` : roleLabel}
                </span>
              </button>
              <button
                type="button"
                className="fld-icon-square-btn"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign Out"
              >
                <LogOutIcon size={16} />
              </button>
            </div>
          ) : (
            <button type="button" className="fld-wl-btn" onClick={onSignUpClick}>
              <span>Get started</span>
              <ShieldCheckIcon size={14} />
            </button>
          )}

          <button
            type="button"
            className="fld-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-menu-backdrop" onClick={closeMenu}>
          <div className="mobile-menu-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-header">
              <span className="fld-logo-wm">
                <strong>MedCentral</strong>
                <span>.dbms</span>
              </span>
              <button type="button" className="mobile-close-btn" onClick={closeMenu} aria-label="Close menu">
                <CloseIcon size={20} />
              </button>
            </div>

            <ul className="mobile-nav-links">
              {NAV_PILLS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      closeMenu();
                      handlePillClick(item.id);
                    }}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a href="/admin" onClick={handleOpenCentralAdmin}>
                  Central Admin
                </a>
              </li>
            </ul>

            <div className="mobile-menu-footer">
              {user ? (
                <div className="mobile-auth-actions">
                  <button
                    type="button"
                    className="btn btn-primary mobile-signup-btn"
                    onClick={() => {
                      closeMenu();
                      if (user.onboardingCompleted) onGoToDashboard();
                      else onSignUpClick();
                    }}
                  >
                    {user.onboardingCompleted ? 'Open Dashboard' : 'Complete Role Setup'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary mobile-signup-btn"
                    onClick={() => {
                      closeMenu();
                      onSignOut();
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary mobile-signup-btn"
                  onClick={() => {
                    closeMenu();
                    onSignUpClick();
                  }}
                >
                  Sign In with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
