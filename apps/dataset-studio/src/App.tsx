import { useState, useEffect } from 'react';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Workouts } from './pages/Workouts';
import { Exercises } from './pages/Exercises';
import { Datasets } from './pages/Datasets';
import { Activity } from './pages/Activity';
import type { PageKey } from './components/Sidebar';

const VALID_PAGES: PageKey[] = ['dashboard', 'users', 'workouts', 'exercises', 'datasets', 'activity'];

function getInitialPage(): PageKey {
  try {
    // 1. Check URL Hash (e.g. #datasets or #/datasets)
    const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
    if (VALID_PAGES.includes(hash as PageKey)) {
      return hash as PageKey;
    }

    // 2. Check URL pathname (e.g. /datasets)
    const path = window.location.pathname.replace(/^\//, '').trim().toLowerCase();
    if (VALID_PAGES.includes(path as PageKey)) {
      return path as PageKey;
    }

    // 3. Check localStorage
    const saved = localStorage.getItem('fitsense_admin_page');
    if (saved && VALID_PAGES.includes(saved as PageKey)) {
      return saved as PageKey;
    }
  } catch {
    // ignore
  }
  return 'dashboard';
}

function App() {
  // ── Authentication State ──────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('fitsense_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [authToken, setAuthToken] = useState<string | null>(() =>
    localStorage.getItem('fitsense_admin_token')
  );

  const handleLoginSuccess = (user: any, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
  };

  const handleLogout = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    localStorage.removeItem('fitsense_admin_page');
    window.location.hash = '';
    setCurrentUser(null);
    setAuthToken(null);
  };

  // ── Navigation State ──────────────────────────────────────────────────────
  const [activePage, setActivePage] = useState<PageKey>(getInitialPage);

  const handleNavigate = (page: PageKey) => {
    setActivePage(page);
    try {
      localStorage.setItem('fitsense_admin_page', page);
      window.location.hash = page;
    } catch {
      // ignore
    }
  };

  // Sync with browser back/forward and hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
      if (VALID_PAGES.includes(hash as PageKey)) {
        setActivePage(hash as PageKey);
        try {
          localStorage.setItem('fitsense_admin_page', hash);
        } catch {}
      }
    };

    // If logged in and hash is empty or different, sync hash with activePage
    if (currentUser && authToken) {
      const currentHash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
      if (!currentHash || !VALID_PAGES.includes(currentHash as PageKey)) {
        window.location.hash = activePage;
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser, authToken, activePage]);

  // ── Auth Gate ─────────────────────────────────────────────────────────────
  if (!currentUser || !authToken) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  // ── Page Renderer ─────────────────────────────────────────────────────────
  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onNavigate={handleNavigate} />;
      case 'users':
        return <Users />;
      case 'workouts':
        return <Workouts />;
      case 'exercises':
        return <Exercises />;
      case 'datasets':
        return <Datasets />;
      case 'activity':
        return <Activity />;
      default:
        return <Dashboard onNavigate={handleNavigate} />;
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={handleNavigate}
      currentUser={currentUser}
      onLogout={handleLogout}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
