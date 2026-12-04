import React, { useEffect, useState } from 'react';
import Dashboard from './components/dashboard/Dashboard';
import LandingPage from './components/landingPage/LandingPage';
import { fetchCurrentUser, signOutSession } from './services/authApi';
import './App.css';

function parseInitialFlow() {
  const params = new URLSearchParams(window.location.search);
  const authParam = params.get('auth');
  const authMessage = params.get('message');
  const wantsDashboard = window.location.pathname === '/dashboard';

  if (authParam === 'error') {
    return {
      view: 'landing',
      openModal: true,
      notice: {
        type: 'error',
        message: authMessage || 'Google authentication could not be completed.',
      },
      hadAuthParam: true,
    };
  }

  if (authParam === 'onboarding') {
    return {
      view: 'landing',
      openModal: true,
      notice: null,
      hadAuthParam: true,
    };
  }

  if (authParam === 'success') {
    return {
      view: 'dashboard',
      openModal: false,
      notice: null,
      hadAuthParam: true,
    };
  }

  return {
    view: wantsDashboard ? 'dashboard' : 'landing',
    openModal: false,
    notice: null,
    hadAuthParam: false,
  };
}

export default function App() {
  const [initialFlow] = useState(parseInitialFlow);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeView, setActiveView] = useState(initialFlow.view);
  const [isModalOpen, setIsModalOpen] = useState(initialFlow.openModal);
  const [authNotice, setAuthNotice] = useState(initialFlow.notice);

  const navigateTo = (targetView) => {
    setActiveView(targetView);
    const nextPath = targetView === 'dashboard' ? '/dashboard' : '/';
    if (window.location.pathname !== nextPath || window.location.search) {
      window.history.pushState({}, '', nextPath);
    }
  };

  useEffect(() => {
    let active = true;

    if (initialFlow.hadAuthParam) {
      const cleanPath = initialFlow.view === 'dashboard' ? '/dashboard' : '/';
      window.history.replaceState({}, '', `${cleanPath}${window.location.hash}`);
    }

    fetchCurrentUser()
      .then((data) => {
        if (!active) return;
        const currentUser = data.user || null;
        setUser(currentUser);

        if (currentUser && !currentUser.onboardingCompleted) {
          setActiveView('landing');
          setIsModalOpen(true);
          if (window.location.pathname === '/dashboard') {
            window.history.replaceState({}, '', '/');
          }
        } else if (!currentUser && initialFlow.view === 'dashboard') {
          setActiveView('landing');
          window.history.replaceState({}, '', '/');
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        if (initialFlow.view === 'dashboard') {
          setActiveView('landing');
          window.history.replaceState({}, '', '/');
        }
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const handlePopState = () => {
      const pathWantsDashboard = window.location.pathname === '/dashboard';
      setActiveView(pathWantsDashboard ? 'dashboard' : 'landing');
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      active = false;
      window.removeEventListener('popstate', handlePopState);
    };
  }, [initialFlow.hadAuthParam, initialFlow.view]);

  const handleOpenAuthOrDashboard = () => {
    if (user && user.onboardingCompleted) {
      navigateTo('dashboard');
      return;
    }
    setIsModalOpen(true);
  };

  const handleOpenAccountModal = () => {
    setIsModalOpen(true);
  };

  const handleAuthSuccess = (updatedUser) => {
    setUser(updatedUser);
    setAuthNotice(null);
    setIsModalOpen(false);
    navigateTo('dashboard');
  };

  const handleSignOut = async () => {
    try {
      await signOutSession();
    } catch {
      // Clear local UI state even if backend request fails
    } finally {
      setUser(null);
      setAuthNotice(null);
      setIsModalOpen(false);
      navigateTo('landing');
    }
  };

  const showDashboard = activeView === 'dashboard' && user && user.onboardingCompleted;

  return (
    <div className="app-container">
      {showDashboard ? (
        <Dashboard
          user={user}
          onBackToLanding={() => navigateTo('landing')}
          onSignOut={handleSignOut}
        />
      ) : (
        <LandingPage
          user={user}
          authReady={authReady}
          isModalOpen={isModalOpen}
          authNotice={authNotice}
          onOpenModal={handleOpenAccountModal}
          onPrimaryAction={handleOpenAuthOrDashboard}
          onCloseModal={() => setIsModalOpen(false)}
          onClearNotice={() => setAuthNotice(null)}
          onAuthSuccess={handleAuthSuccess}
          onSignOut={handleSignOut}
          onGoToDashboard={() => navigateTo('dashboard')}
        />
      )}
    </div>
  );
}
