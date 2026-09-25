import { useState } from 'react';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Workouts } from './pages/Workouts';
import { Exercises } from './pages/Exercises';
import { Datasets } from './pages/Datasets';
import { Activity } from './pages/Activity';
import type { PageKey } from './components/Sidebar';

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
    setCurrentUser(null);
    setAuthToken(null);
  };

  // ── Navigation State ──────────────────────────────────────────────────────
  const [activePage, setActivePage] = useState<PageKey>('dashboard');

  // ── Auth Gate ─────────────────────────────────────────────────────────────
  if (!currentUser || !authToken) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  // ── Page Renderer ─────────────────────────────────────────────────────────
  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onNavigate={setActivePage} />;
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
        return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      currentUser={currentUser}
      onLogout={handleLogout}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
