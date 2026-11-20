import React, { useState } from 'react';
import {
  Menu,
  LayoutDashboard,
  Users,
  Zap,
  TrendingUp,
  CreditCard,
} from 'lucide-react';
import { Sidebar } from './Sidebar';
import type { PageKey } from './Sidebar';
import { cn } from '../utils/cn';
import logoImage from '../assets/logo-fitsense-light.png';

interface LayoutProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  currentUser: any;
  onLogout: () => void;
  children: React.ReactNode;
}

const mobileBottomNavItems: { key: PageKey; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { key: 'performance', label: 'Performance', icon: <TrendingUp className="w-4 h-4" /> },
  { key: 'subscriptions', label: 'Subscriptions', icon: <CreditCard className="w-4 h-4" /> },
  { key: 'exercises', label: 'Exercises', icon: <Zap className="w-4 h-4" /> },
  { key: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
];

export const Layout: React.FC<LayoutProps> = ({ activePage, onNavigate, currentUser, onLogout, children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const initials = `${currentUser?.firstName?.[0] ?? ''}${currentUser?.lastName?.[0] ?? ''}`.toUpperCase() || 'A';

  const pageTitles: Record<PageKey, string> = {
    dashboard: 'Dashboard',
    users: 'Users',
    subscriptions: 'Subscriptions',
    workouts: 'Workouts',
    exercises: 'Exercises',
    datasets: 'Datasets',
    activity: 'Athlete Performance',
    performance: 'Athlete Performance',
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen overflow-hidden bg-[#F3F4F6]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      {/* ── TOP MOBILE NAVBAR (< lg screens) ── */}
      <header className="lg:hidden flex-shrink-0 h-14 bg-[#111827] border-b border-white/10 px-4 flex items-center justify-between z-30 select-none shadow-md">
        {/* Left: Hamburger menu toggle */}
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className="p-2 -ml-1 text-zinc-300 hover:text-white rounded-xl hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          aria-label="Open navigation drawer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Center: Brand & Current Page Title */}
        <div className="flex items-center gap-2">
          <img src={logoImage} alt="FitSense" className="h-6 w-auto object-contain" />
          <span className="text-zinc-600 font-light text-xs">/</span>
          <span className="text-xs font-bold text-white tracking-wide uppercase px-2 py-0.5 rounded-md bg-[#8B0000]/80">
            {pageTitles[activePage] || 'Studio'}
          </span>
        </div>

        {/* Right: User avatar (tap to open menu) */}
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className="w-8 h-8 rounded-full bg-zinc-700 border border-white/20 text-white flex items-center justify-center text-xs font-bold cursor-pointer active:scale-95 transition-all shadow-xs"
          title="User profile menu"
        >
          {initials}
        </button>
      </header>

      {/* ── RESPONSIVE SIDEBAR (Fixed on desktop, drawer on mobile) ── */}
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        currentUser={currentUser}
        onLogout={onLogout}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto bg-[#F3F4F6] pb-20 lg:pb-0 overscroll-contain">
        {children}
      </main>

      {/* ── BOTTOM MOBILE QUICK NAV BAR (< lg screens) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111827]/95 backdrop-blur-md border-t border-white/10 px-1.5 py-1.5 flex items-center justify-around shadow-2xl select-none">
        {mobileBottomNavItems.map((item) => {
          const isActive = activePage === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={cn(
                'flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer flex-1 min-w-0 active:scale-95',
                isActive
                  ? 'text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <div
                className={cn(
                  'w-8 h-7 rounded-lg flex items-center justify-center transition-all mb-0.5',
                  isActive
                    ? 'bg-[#8B0000] text-white shadow-[0_2px_8px_rgba(139,0,0,0.5)]'
                    : 'text-zinc-400'
                )}
              >
                {item.icon}
              </div>
              <span className={cn('text-[10px] font-semibold truncate', isActive ? 'text-white font-bold' : 'text-zinc-400')}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
