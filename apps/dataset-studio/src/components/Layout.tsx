import React from 'react';
import { Sidebar } from './Sidebar';
import type { PageKey } from './Sidebar';

interface LayoutProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  currentUser: any;
  onLogout: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activePage, onNavigate, currentUser, onLogout, children }) => {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F3F4F6]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      {/* Sidebar stays fixed — never scrolls */}
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        currentUser={currentUser}
        onLogout={onLogout}
      />
      {/* Main content area is the only scrollable part */}
      <main className="flex-1 overflow-y-auto bg-[#F3F4F6]">
        {children}
      </main>
    </div>
  );
};
