import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Dumbbell,
  Activity,
  Database,
  Zap,
  LogOut,
} from 'lucide-react';
import { cn } from '../utils/cn';
import logoImage from '../assets/logo-fitsense-light.png';

export type PageKey = 'dashboard' | 'users' | 'workouts' | 'exercises' | 'datasets' | 'activity';

interface NavItem {
  key: PageKey;
  label: string;
  icon: React.ReactNode;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: 'Core',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Operations',
    items: [
      { key: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
      { key: 'workouts', label: 'Workouts', icon: <Dumbbell className="w-4 h-4" /> },
      { key: 'exercises', label: 'Exercises', icon: <Zap className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Data',
    items: [
      { key: 'datasets', label: 'Datasets', icon: <Database className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { key: 'activity', label: 'Activity', icon: <Activity className="w-4 h-4" /> },
    ],
  },
];

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  currentUser: any;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, currentUser, onLogout }) => {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const initials = `${currentUser?.firstName?.[0] ?? ''}${currentUser?.lastName?.[0] ?? ''}`.toUpperCase() || 'A';
  const fullName = `${currentUser?.firstName ?? ''} ${currentUser?.lastName ?? ''}`.trim() || 'Admin';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showLogoutConfirm) {
        setShowLogoutConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLogoutConfirm]);

  return (
    <>
      <aside className="w-60 h-screen sticky top-0 flex-shrink-0 bg-[#111827] flex flex-col border-r border-white/5">

        {/* Logo */}
        <div className="px-5 py-6 border-b border-white/5 flex-shrink-0 flex items-center justify-center">
          <img src={logoImage} alt="FitSense" className="h-12 w-auto max-w-[190px] object-contain mx-auto" />
        </div>

        {/* Nav — scrollable */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navSections.map((section) => (
            <div key={section.title}>
              {/* Section Label */}
              <p className="px-2 mb-1.5 text-[10px] font-semibold tracking-widest text-zinc-600 uppercase">
                {section.title}
              </p>

              {/* Section Items */}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = activePage === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => onNavigate(item.key)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer group',
                        isActive
                          ? 'bg-[#8B0000] text-white shadow-[0_2px_10px_rgba(139,0,0,0.35)]'
                          : 'text-zinc-400 hover:text-white hover:bg-white/5'
                      )}
                    >
                      <span className={cn(
                        'flex-shrink-0 transition-colors',
                        isActive ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'
                      )}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Admin Profile — always pinned to bottom */}
        <div className="flex-shrink-0 px-3 py-3 border-t border-white/5">
          <button
            onClick={() => setShowLogoutConfirm(true)}
            title="Log out"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group"
          >
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {initials}
            </div>

            {/* Name */}
            <span className="flex-1 text-left text-sm font-medium text-zinc-200 truncate">
              {fullName}
            </span>

            {/* Logout icon */}
            <LogOut className="w-4 h-4 text-zinc-500 group-hover:text-red-400 transition-colors flex-shrink-0" />
          </button>
        </div>
      </aside>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLogoutConfirm(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center border border-zinc-200 animate-in zoom-in-95 duration-150">
            {/* Warning / Logout Icon */}
            <div className="w-12 h-12 rounded-full bg-red-50 text-[#8B0000] border border-red-100 flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-6 h-6 ml-0.5 text-[#8B0000]" />
            </div>

            {/* Title */}
            <h3 className="text-lg font-bold text-zinc-900 mb-1">
              Log out of FitSense?
            </h3>

            {/* Description */}
            <p className="text-sm text-zinc-500 mb-6 leading-relaxed">
              Are you sure you want to log out? You will need to sign in again to access the admin portal.
            </p>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-zinc-300 text-zinc-700 font-medium text-sm hover:bg-zinc-100 active:scale-[0.98] transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  onLogout();
                }}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#8B0000] hover:bg-[#a00000] active:scale-[0.98] text-white font-semibold text-sm shadow-md hover:shadow-red-900/20 transition-all cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

