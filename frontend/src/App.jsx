import React, { useCallback, useEffect, useState } from 'react';
import AdminConsole from './components/admin/AdminConsole';
import Dashboard from './components/dashboard/Dashboard';
import LandingPage from './components/landingPage/LandingPage';
import { fetchCurrentUser, signOutSession } from './services/authApi';
import './App.css';

function parseInitialFlow() {
  const params = new URLSearchParams(window.location.search);
  const authParam = params.get('auth');
  const authMessage = params.get('message');
  const pathname = window.location.pathname;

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

  if (pathname === '/admin') {
    return {
      view: 'admin',
      openModal: false,
      notice: null,
      hadAuthParam: false,
    };
  }

  return {
    view: pathname === '/dashboard' ? 'dashboard' : 'landing',
    openModal: false,
    notice: null,
    hadAuthParam: false,
  };
}

function getPathForView(targetView) {
  if (targetView === 'dashboard') return '/dashboard';
  if (targetView === 'admin') return '/admin';
  return '/';
}

export default function App() {
  const [initialFlow] = useState(parseInitialFlow);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeView, setActiveView] = useState(initialFlow.view);
  const [isModalOpen, setIsModalOpen] = useState(initialFlow.openModal);
  const [authNotice, setAuthNotice] = useState(initialFlow.notice);

  const navigateTo = useCallback((targetView) => {
    setActiveView(targetView);
    const nextPath = getPathForView(targetView);
    if (window.location.pathname !== nextPath || window.location.search) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  const applySyncedUser = useCallback((currentUser) => {
    setUser(currentUser);

    if (window.location.pathname === '/admin') {
      return currentUser;
    }

    if (currentUser && !currentUser.onboardingCompleted) {
      setActiveView('landing');
      setIsModalOpen(true);
      if (window.location.pathname === '/dashboard') {
        window.history.replaceState({}, '', '/');
      }
    } else if (!currentUser && window.location.pathname === '/dashboard') {
      setActiveView('landing');
      window.history.replaceState({}, '', '/');
    }

    return currentUser;
  }, []);

  const syncSession = useCallback(
    async ({ clearOnError = false } = {}) => {
      try {
        const data = await fetchCurrentUser();
        return applySyncedUser(data.user || null);
      } catch (err) {
        if (clearOnError || err?.status === 401 || err?.status === 403) {
          return applySyncedUser(null);
        }
        return undefined;
      }
    },
    [applySyncedUser]
  );

  useEffect(() => {
    let active = true;

    if (initialFlow.hadAuthParam) {
      const cleanPath = getPathForView(initialFlow.view);
      window.history.replaceState({}, '', `${cleanPath}${window.location.hash}`);
    }

    fetchCurrentUser()
      .then((data) => {
        if (!active) return;
        applySyncedUser(data.user || null);
      })
      .catch(() => {
        if (!active) return;
        applySyncedUser(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const handlePopState = () => {
      const { pathname } = window.location;
      if (pathname === '/admin') {
        setActiveView('admin');
        return;
      }

      const pathWantsDashboard = pathname === '/dashboard';
      setActiveView(pathWantsDashboard ? 'dashboard' : 'landing');
      if (pathWantsDashboard) {
        syncSession();
      }
    };

    const handleWindowFocus = () => {
      if (window.location.pathname !== '/admin') {
        syncSession();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && window.location.pathname !== '/admin') {
        syncSession();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [applySyncedUser, initialFlow.hadAuthParam, initialFlow.view, syncSession]);

  const handleOpenAuthOrDashboard = () => {
    if (user && user.onboardingCompleted) {
      navigateTo('dashboard');
      syncSession();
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

  const showAdmin = activeView === 'admin';
  const showDashboard = !showAdmin && activeView === 'dashboard' && user && user.onboardingCompleted;

  return (
    <div className="app-container">
      {showAdmin ? (
        <AdminConsole onBackToHome={() => navigateTo('landing')} />
      ) : showDashboard ? (
        <Dashboard
          key={`${user.id}:${user.role || 'none'}`}
          user={user}
          onBackToLanding={() => navigateTo('landing')}
          onSignOut={handleSignOut}
          onSyncSession={syncSession}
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
          onGoToDashboard={() => {
            navigateTo('dashboard');
            syncSession();
          }}
        />
      )}
    </div>
  );
}
