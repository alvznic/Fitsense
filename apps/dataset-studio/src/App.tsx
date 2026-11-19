import { useState, useEffect, useRef } from 'react';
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
import { CustomerPortal } from './pages/CustomerPortal';
import type { PageKey } from './components/Sidebar';

const VALID_PAGES: PageKey[] = ['dashboard', 'users', 'subscriptions', 'workouts', 'exercises', 'datasets', 'activity', 'performance'];
const LOGIN_ROUTES = ['login', 'admin', 'admin-login'];

type RouteMode = 'landing' | 'login' | 'admin' | 'customer';

export function isUserAdmin(user: any): boolean {
  if (!user) return false;
  return (
    user.role === 'ADMIN' ||
    user.isAdmin === true ||
    user.email?.toLowerCase() === 'admin@fitsense.com' ||
    (Array.isArray(user.admin) && user.admin.length > 0)
  );
}

function getStoredUser(): any | null {
  try {
    const raw = localStorage.getItem('fitsense_admin_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function hasStoredSession(): boolean {
  try {
    return Boolean(
      localStorage.getItem('fitsense_admin_token') &&
      localStorage.getItem('fitsense_admin_user')
    );
  } catch {
    return false;
  }
}

function resolveRouteMode(isAuthenticated: boolean = hasStoredSession()): RouteMode {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const hashKey = rawHash.split('?')[0].toLowerCase();
    const pathKey = window.location.pathname.replace(/^\//, '').trim().toLowerCase();
    const routeParam = new URLSearchParams(window.location.search).get("route")?.toLowerCase();

    if (isAuthenticated) {
      const storedUser = getStoredUser();

      // IF ADMIN: ALWAYS go to admin, NEVER customer!
      if (isUserAdmin(storedUser)) {
        if (hashKey === 'customer' || pathKey === 'customer' || routeParam === 'customer') {
          window.location.hash = 'dashboard';
        }
        return 'admin';
      }

      // IF CUSTOMER:
      const landingSections = ['home', 'about', 'features', 'how-it-works', 'pricing', 'faq', 'landing'];
      if (landingSections.includes(hashKey) || pathKey === 'landing') {
        return 'landing';
      }

      if (routeParam === 'customer' || hashKey === 'customer' || pathKey === 'customer' || storedUser?.role === 'CUSTOMER') {
        return 'customer';
      }
    }

    if (routeParam === 'customer' || hashKey === 'customer' || pathKey === 'customer') {
      if (!isAuthenticated) {
        window.history.replaceState(null, '', '/');
        return 'landing';
      }
      return 'customer';
    }

    if (VALID_PAGES.includes(hashKey as PageKey) || VALID_PAGES.includes(pathKey as PageKey)) {
      if (!isAuthenticated) {
        window.history.replaceState(null, '', '/');
        return 'landing';
      }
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
    // Fallback to default page when storage is restricted
  }
  return 'dashboard';
}

function getInitialSelectedExercise(): string | null {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    if (rawHash.includes('?')) {
      const query = rawHash.split('?')[1];
      const params = new URLSearchParams(query);
      const ex = params.get('exercise');
      if (ex) return ex;
    }
    return localStorage.getItem('fitsense_admin_selected_exercise');
  } catch {
    return null;
  }
}

export function App() {
  const [currentUser, setCurrentUser] = useState<any | null>(() => {
    try {
      const savedUser = localStorage.getItem('fitsense_admin_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem('fitsense_admin_token');
    } catch {
      return null;
    }
  });

  const [activePage, setActivePage] = useState<PageKey>(getInitialPage);
  const [selectedDatasetExercise, setSelectedDatasetExercise] = useState<string | null>(getInitialSelectedExercise);

  const isAuthenticated = Boolean(currentUser && authToken);
  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;

  const [routeMode, setRouteMode] = useState<RouteMode>(() => {
    const initialAuth = hasStoredSession();
    return resolveRouteMode(initialAuth);
  });

  const handleOpenAdminLogin = () => {
    setRouteMode('login');
    window.location.hash = 'login';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleLoginSuccess = (user: any, token: string) => {
    isAuthenticatedRef.current = true;
    setCurrentUser(user);
    setAuthToken(token);

    if (isUserAdmin(user)) {
      // ADMIN: MUST GO TO ADMIN DASHBOARD
      const targetPage: PageKey = (VALID_PAGES.includes(activePage) && (activePage as any) !== 'customer') ? activePage : 'dashboard';
      setActivePage(targetPage);
      setRouteMode('admin');
      try {
        localStorage.setItem('fitsense_admin_page', targetPage);
        window.location.hash = targetPage;
      } catch {}
    } else {
      // CUSTOMER: MUST GO TO CUSTOMER PORTAL
      setRouteMode('customer');
      try {
        window.location.hash = 'customer';
      } catch {}
    }
  };

  const handleLogout = () => {
    isAuthenticatedRef.current = false;
    try {
      localStorage.removeItem('fitsense_admin_token');
      localStorage.removeItem('fitsense_admin_user');
      localStorage.removeItem('fitsense_admin_page');
      localStorage.removeItem('fitsense_admin_selected_exercise');
      sessionStorage.removeItem('fitsense_admin_exercises_view_state');
    } catch {
      // Ignore storage errors when restricted
    }
    setCurrentUser(null);
    setAuthToken(null);
    setSelectedDatasetExercise(null);
    setActivePage('dashboard');
    setRouteMode('landing');
    try {
      window.history.replaceState(null, '', '/');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      // Ignore history API errors when restricted
    }
  };

  const handleNavigate = (page: PageKey, exerciseId?: string | number) => {
    if (!isAuthenticatedRef.current) {
      setRouteMode('landing');
      try {
        window.history.replaceState(null, '', '/');
      } catch {}
      return;
    }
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
      const authed = isAuthenticatedRef.current || hasStoredSession();
      const nextMode = resolveRouteMode(authed);
      setRouteMode(nextMode);

      if (!authed) {
        return;
      }

      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      const pageKey = rawHash.split('?')[0].toLowerCase() as PageKey;

      if (isUserAdmin(getStoredUser())) {
        if (pageKey === ('customer' as any)) {
          setActivePage('dashboard');
          window.location.hash = 'dashboard';
          return;
        }
      }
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

  // 1. Unauthenticated or public landing
  if (routeMode === 'landing' || (!isAuthenticated && routeMode !== 'login')) {
    return (
      <LandingPage
        onAdminLogin={handleOpenAdminLogin}
        onLoginSuccess={handleLoginSuccess}
        currentUser={currentUser}
        onNavigateToCustomer={() => {
          setRouteMode('customer');
          window.location.hash = 'customer';
        }}
      />
    );
  }

  // 2. Full-page Login if explicitly navigated to #login without user
  if (routeMode === 'login' && (!currentUser || !authToken)) {
    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        onBack={() => {
          setRouteMode('landing');
          try {
            window.history.replaceState(null, '', '/');
          } catch {}
        }}
      />
    );
  }

  // 3. Customer Portal for Customer accounts
  if (currentUser && !isUserAdmin(currentUser)) {
    return (
      <CustomerPortal
        user={currentUser}
        token={authToken!}
        onLogout={handleLogout}
        onNavigateToLanding={(sectionId: string = 'home') => {
          setRouteMode('landing');
          window.location.hash = sectionId;
        }}
      />
    );
  }

  // 4. Admin Studio Dashboard for Administrator accounts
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
