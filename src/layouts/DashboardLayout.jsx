import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import TopHeader from '../components/layout/TopHeader';

/**
 * Enterprise Application Shell Layout
 */
export default function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  const handleLogout = () => {
    alert('Logging out of KenaBecha Retail System...');
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans app-layout-shell">
      {/* KenaBecha Responsive Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePath={location.pathname}
        outletName="Main Outlet (Mirpur)"
        onLogout={handleLogout}
      />

      {/* Main Content Viewport */}
      <div className="flex flex-1 flex-col min-w-0 overflow-y-auto app-main-viewport">
        {/* Enterprise Top Header (Desktop & Mobile) */}
        <TopHeader
          onOpenSidebar={() => setIsSidebarOpen(true)}
          outletName="Main Outlet (Mirpur)"
        />

        {/* Page Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 app-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
