import { useState, useEffect } from 'react';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Workouts } from './pages/Workouts';
import { Exercises } from './pages/Exercises';
import { Datasets } from './pages/Datasets';
import { Performance } from './pages/Performance';
import type { PageKey } from './components/Sidebar';

const VALID_PAGES: PageKey[] = ['dashboard', 'users', 'workouts', 'exercises', 'datasets', 'activity', 'performance'];

function getInitialPage(): PageKey {
  try {
    // 1. Check URL Hash (e.g. #datasets or #datasets?exercise=... or #/datasets)
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const hash = rawHash.split('?')[0].toLowerCase();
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
    localStorage.removeItem('fitsense_admin_selected_exercise');
    window.location.hash = '';
    setCurrentUser(null);
    setAuthToken(null);
  };

  // ── Navigation State ──────────────────────────────────────────────────────
  const [activePage, setActivePage] = useState<PageKey>(getInitialPage);
  const [selectedDatasetExercise, setSelectedDatasetExercise] = useState<string | null>(() => {
    try {
      const rawHash = window.location.hash;
      if (rawHash.includes('?')) {
        const query = rawHash.split('?')[1];
        const params = new URLSearchParams(query);
        const ex = params.get('exercise');
        if (ex) return ex;
      }
      return localStorage.getItem('fitsense_admin_selected_exercise') || null;
    } catch {
      return null;
    }
  });

  const handleNavigate = (page: PageKey, exerciseId?: string | number) => {
    setActivePage(page);
    try {
      localStorage.setItem('fitsense_admin_page', page);
      if (page === 'datasets') {
        if (exerciseId) {
          const exStr = String(exerciseId);
          setSelectedDatasetExercise(exStr);
          localStorage.setItem('fitsense_admin_selected_exercise', exStr);
          window.location.hash = `datasets?exercise=${encodeURIComponent(exStr)}`;
        } else {
          setSelectedDatasetExercise(null);
          localStorage.removeItem('fitsense_admin_selected_exercise');
          window.location.hash = 'datasets';
        }
      } else {
        window.location.hash = page;
      }
    } catch {
      // ignore
    }
  };

  // Sync with browser back/forward and hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      const pageKey = rawHash.split('?')[0].toLowerCase() as PageKey;
      if (VALID_PAGES.includes(pageKey)) {
        setActivePage(pageKey);
        try {
          localStorage.setItem('fitsense_admin_page', pageKey);
        } catch {}

        if (pageKey === 'datasets') {
          if (rawHash.includes('?')) {
            const query = rawHash.split('?')[1];
            const params = new URLSearchParams(query);
            const ex = params.get('exercise');
            if (ex) {
              setSelectedDatasetExercise(ex);
              try {
                localStorage.setItem('fitsense_admin_selected_exercise', ex);
              } catch {}
            }
          }
        }
      }
    };

    // If logged in and hash is empty or different, sync hash with activePage
    if (currentUser && authToken) {
      const currentRaw = window.location.hash.replace(/^#\/?/, '').trim();
      const currentHash = currentRaw.split('?')[0].toLowerCase();
      if (!currentHash || !VALID_PAGES.includes(currentHash as PageKey)) {
        if (activePage === 'datasets' && selectedDatasetExercise) {
          window.location.hash = `datasets?exercise=${encodeURIComponent(selectedDatasetExercise)}`;
        } else {
          window.location.hash = activePage;
        }
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser, authToken, activePage, selectedDatasetExercise]);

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
        return <Exercises onNavigate={handleNavigate} />;
      case 'datasets':
        return (
          <Datasets
            initialExerciseId={selectedDatasetExercise}
            onClearExerciseFilter={() => {
              setSelectedDatasetExercise(null);
              try {
                localStorage.removeItem('fitsense_admin_selected_exercise');
                window.location.hash = 'datasets';
              } catch {}
            }}
          />
        );
      case 'activity':
      case 'performance':
        return <Performance />;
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
