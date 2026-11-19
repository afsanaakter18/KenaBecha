import React, { useState } from 'react';
import { NavLink, useInRouterContext } from 'react-router-dom';
import {
  Store,
  LayoutDashboard,
  ShoppingCart,
  Package,
  Warehouse,
  Users,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  X,
} from 'lucide-react';

/**
 * Navigation items configuration for KenaBecha Smart Retail
 */
const NAV_ITEMS = [
  {
    name: 'Dashboard',
    path: '/dashboard',
    alternatePath: '/',
    icon: LayoutDashboard,
  },
  {
    name: 'Point of Sale (POS)',
    path: '/pos',
    icon: ShoppingCart,
    badge: 'Live',
    badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  {
    name: 'Products',
    path: '/products',
    icon: Package,
  },
  {
    name: 'Inventory',
    path: '/inventory',
    icon: Warehouse,
  },
  {
    name: 'Customers',
    path: '/customers',
    icon: Users,
  },
  {
    name: 'Suppliers',
    path: '/suppliers',
    icon: Truck,
  },
  {
    name: 'Sales & Reports',
    path: '/reports',
    icon: BarChart3,
  },
];

const BOTTOM_ITEMS = [
  {
    name: 'Settings',
    path: '/settings',
    icon: Settings,
  },
];

/**
 * Universal Link wrapper that safely works both inside and outside of React Router
 */
function SafeNavLink({ to, alternatePath, children, className, onClick, activePathOverride }) {
  const inRouter = useInRouterContext();

  if (inRouter) {
    return (
      <NavLink
        to={to}
        onClick={onClick}
        end={to === '/' || to === '/dashboard'}
        className={({ isActive }) => {
          const active =
            activePathOverride !== undefined
              ? activePathOverride === to || (alternatePath && activePathOverride === alternatePath)
              : isActive;
          return typeof className === 'function' ? className({ isActive: active }) : className;
        }}
      >
        {({ isActive }) => {
          const active =
            activePathOverride !== undefined
              ? activePathOverride === to || (alternatePath && activePathOverride === alternatePath)
              : isActive;
          return typeof children === 'function' ? children({ isActive: active }) : children;
        }}
      </NavLink>
    );
  }

  // Fallback for standalone/preview testing when outside of <BrowserRouter>
  const currentPath =
    activePathOverride !== undefined
      ? activePathOverride
      : typeof window !== 'undefined'
      ? window.location.pathname
      : '';
  const isActive = currentPath === to || (alternatePath && currentPath === alternatePath);

  return (
    <a
      href={to}
      onClick={(e) => {
        if (onClick) onClick(e);
      }}
      className={typeof className === 'function' ? className({ isActive }) : className}
    >
      {typeof children === 'function' ? children({ isActive }) : children}
    </a>
  );
}

/**
 * Modern, responsive Dashboard Sidebar for KenaBecha
 *
 * @param {Object} props
 * @param {boolean} [props.isOpen=false] - Controls sidebar drawer visibility on mobile
 * @param {Function} [props.onClose] - Callback when closing mobile sidebar
 * @param {string} [props.activePath] - Optional override for active navigation item
 * @param {Function} [props.onLogout] - Callback invoked when clicking Logout
 * @param {string} [props.outletName="Main Outlet"] - Current active store/branch name
 */
export function Sidebar({
  isOpen = false,
  onClose,
  activePath,
  onLogout,
  outletName = 'Main Outlet',
}) {
  const [internalActive, setInternalActive] = useState('/dashboard');
  const activePathOverride = activePath !== undefined ? activePath : internalActive;

  const handleItemClick = (path) => {
    setInternalActive(path);
    if (onClose) {
      onClose();
    }
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      console.log('KenaBecha: User logged out');
    }
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs transition-opacity duration-300 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-col bg-slate-900 border-r border-slate-800/80 text-slate-200 transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Dashboard Sidebar"
      >
        {/* Brand Header */}
        <div className="flex h-20 items-center justify-between border-b border-slate-800/80 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-white">
                  KenaBecha
                </span>
                <span className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-400 border border-blue-500/20">
                  POS
                </span>
              </div>
              <p className="text-xs font-medium text-slate-400">
                Smart Retail System
              </p>
            </div>
          </div>

          {/* Close button for mobile screens */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
          {/* Main Navigation Section */}
          <div>
            <p className="px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Main Menu
            </p>
            <nav className="space-y-1.5" aria-label="Main Navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <SafeNavLink
                    key={item.name}
                    to={item.path}
                    alternatePath={item.alternatePath}
                    activePathOverride={activePathOverride}
                    onClick={() => handleItemClick(item.path)}
                    className={({ isActive }) =>
                      `group relative flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-semibold'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`h-5 w-5 shrink-0 transition-colors ${
                              isActive
                                ? 'text-white'
                                : 'text-slate-400 group-hover:text-slate-200'
                            }`}
                          />
                          <span className="truncate">{item.name}</span>
                        </div>

                        {item.badge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                              item.badgeColor ||
                              'bg-blue-500/20 text-blue-300 border-blue-500/30'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </SafeNavLink>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer Area: Settings, Logout & Terminal Status */}
        <div className="border-t border-slate-800/80 px-4 py-4 space-y-2 bg-slate-900/60">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            System
          </p>

          <nav className="space-y-1" aria-label="System Navigation">
            {BOTTOM_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <SafeNavLink
                  key={item.name}
                  to={item.path}
                  activePathOverride={activePathOverride}
                  onClick={() => handleItemClick(item.path)}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-semibold'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-5 w-5 shrink-0 transition-colors ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span>{item.name}</span>
                    </>
                  )}
                </SafeNavLink>
              );
            })}

            {/* Logout Action Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full group flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/20 transition-all duration-200 text-left"
            >
              <LogOut className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-rose-400 transition-colors" />
              <span>Logout</span>
            </button>
          </nav>

          {/* Store / Terminal Info Card */}
          <div className="mt-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-3">
            <div className="relative">
              <div className="h-9 w-9 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-200 border border-slate-700">
                KB
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-slate-900" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {outletName}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Store Online</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
