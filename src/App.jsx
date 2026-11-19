import { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import Sidebar from './components/layout/Sidebar';
import {
  StatCard,
  RecentSales,
  LowStockProducts,
  QuickActions,
} from './components/dashboard';
import {
  Menu,
  Store,
  Calendar,
  CircleDollarSign,
  ShoppingBag,
  Package,
  AlertTriangle,
} from 'lucide-react';

// Formatted demo date
const CURRENT_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}).format(new Date());

function DashboardContent() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = () => {
    alert('Logging out of KenaBecha Retail System...');
  };

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans">
      {/* KenaBecha Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        outletName="Main Outlet (Mirpur)"
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-y-auto">
        {/* Mobile Header with Hamburger Menu Button (visible on screens < lg) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                <Store className="h-4 w-4" />
              </div>
              <span className="font-bold text-slate-800">KenaBecha</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Online
            </span>
          </div>
        </header>

        {/* Dashboard Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* A. Page Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  KenaBecha Dashboard
                </h1>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200/80">
                  Retail OS
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Smart Retail Management System — Overview & Quick Actions
              </p>
            </div>

            {/* Date Display & Terminal Status */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200/80 shadow-xs">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span>{CURRENT_DATE}</span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200/80 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-semibold text-emerald-700">Terminal Online</span>
                <span className="text-slate-400">|</span>
                <span className="text-slate-500 font-normal">Counter 01</span>
              </div>
            </div>
          </div>

          {/* B. Four Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Today's Sales"
              value="৳25,450"
              icon={CircleDollarSign}
              colorScheme="blue"
              trend={{
                value: '+12.5%',
                isPositive: true,
                label: 'vs yesterday (demo)',
              }}
              badge="Daily Gross"
            />

            <StatCard
              title="Total Orders"
              value="48"
              icon={ShoppingBag}
              colorScheme="indigo"
              trend={{
                value: '+8 orders',
                isPositive: true,
                label: 'past hour (demo)',
              }}
              badge="Invoices"
            />

            <StatCard
              title="Total Products"
              value="256"
              icon={Package}
              colorScheme="emerald"
              trend={{
                value: '4 categories',
                isPositive: true,
                label: 'active inventory (demo)',
              }}
              badge="Active SKU"
            />

            <StatCard
              title="Low Stock Items"
              value="12"
              icon={AlertTriangle}
              colorScheme="amber"
              trend={{
                value: '5 critical',
                isPositive: false,
                label: 'need restock (demo)',
              }}
              badge="Action Required"
            />
          </div>

          {/* E. Quick Actions Toolbar */}
          <QuickActions />

          {/* Main Analytics / Tables Grid: C. Recent Sales & D. Low Stock Products */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* C. Recent Sales Table (7 cols on desktop) */}
            <div className="xl:col-span-7">
              <RecentSales />
            </div>

            {/* D. Low Stock Products (5 cols on desktop) */}
            <div className="xl:col-span-5">
              <LowStockProducts />
            </div>
          </div>

          {/* Subtle demo note footer */}
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 text-center text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Frontend Preview Notice:</span>{' '}
            All statistics, sales transactions, and inventory numbers are clearly marked mock data for UI testing.
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <DashboardContent />
    </BrowserRouter>
  );
}
