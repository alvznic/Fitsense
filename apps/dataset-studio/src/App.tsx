import { useState, useEffect } from 'react';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Workouts } from './pages/Workouts';
import { Exercises } from './pages/Exercises';
import { Datasets } from './pages/Datasets';
import { Performance } from './pages/Performance';
import { Subscriptions } from './pages/Subscriptions';
import type { PageKey } from './components/Sidebar';

const VALID_PAGES: PageKey[] = ['dashboard', 'users', 'subscriptions', 'workouts', 'exercises', 'datasets', 'activity', 'performance'];
const LOGIN_ROUTES = ['login', 'admin', 'admin-login'];

type RouteMode = 'landing' | 'login' | 'admin';

function resolveRouteMode(): RouteMode {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const hashKey = rawHash.split('?')[0].toLowerCase();
    const pathKey = window.location.pathname.replace(/^\//, '').trim().toLowerCase();

    if (VALID_PAGES.includes(hashKey as PageKey) || VALID_PAGES.includes(pathKey as PageKey)) {
      return 'admin';
    }

    if (LOGIN_ROUTES.includes(hashKey) || LOGIN_ROUTES.includes(pathKey)) {
      return 'login';
    }
  } catch {
    // Fallback to public landing page when window location is unavailable
  }
  return 'landing';
}

function getInitialPage(): PageKey {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const hash = rawHash.split('?')[0].toLowerCase();
    if (VALID_PAGES.includes(hash as PageKey)) {
      return hash as PageKey;
    }

    const path = window.location.pathname.replace(/^\//, '').trim().toLowerCase();
    if (VALID_PAGES.includes(path as PageKey)) {
      return path as PageKey;
    }

    const saved = localStorage.getItem('fitsense_admin_page');
    if (saved && VALID_PAGES.includes(saved as PageKey)) {
      return saved as PageKey;
    }
  } catch {
    // Use default admin page when storage access is restricted
  }
  return 'dashboard';
}

function App() {
  const [routeMode, setRouteMode] = useState<RouteMode>(resolveRouteMode);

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

  const handleBackToLanding = () => {
    setRouteMode('landing');
    window.location.hash = '';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenAdminLogin = () => {
    setRouteMode('login');
    window.location.hash = 'login';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleLoginSuccess = (user: any, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    const targetPage: PageKey = VALID_PAGES.includes(activePage) ? activePage : 'dashboard';
    setActivePage(targetPage);
    setRouteMode('admin');
    try {
      localStorage.setItem('fitsense_admin_page', targetPage);
      window.location.hash = targetPage;
    } catch {
      // Ignore storage write errors in private browsing
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    localStorage.removeItem('fitsense_admin_page');
    localStorage.removeItem('fitsense_admin_selected_exercise');
    setCurrentUser(null);
    setAuthToken(null);
    setRouteMode('login');
    window.location.hash = 'login';
  };

  const handleNavigate = (page: PageKey, exerciseId?: string | number) => {
    setActivePage(page);
    setRouteMode('admin');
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
      // Ignore storage write errors in private browsing
    }
  };

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const nextMode = resolveRouteMode();
      setRouteMode(nextMode);

      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      const pageKey = rawHash.split('?')[0].toLowerCase() as PageKey;
      if (VALID_PAGES.includes(pageKey)) {
        setActivePage(pageKey);
        try {
          localStorage.setItem('fitsense_admin_page', pageKey);
        } catch {}

        if (pageKey === 'datasets' && rawHash.includes('?')) {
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
    };

    window.addEventListener('hashchange', syncRouteFromLocation);
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation);
      window.removeEventListener('popstate', syncRouteFromLocation);
    };
  }, []);

  if (routeMode === 'landing') {
    return <LandingPage onAdminLogin={handleOpenAdminLogin} />;
  }

  if (routeMode === 'login' || !currentUser || !authToken) {
    return <Login onLoginSuccess={handleLoginSuccess} onBack={handleBackToLanding} />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onNavigate={handleNavigate} />;
      case 'users':
        return <Users />;
      case 'subscriptions':
        return <Subscriptions onNavigate={handleNavigate} />;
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
