import React from 'react';
import { Menu, Store, Bell, ShoppingCart, Search, ShieldCheck, Languages } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../auth/AuthContext';

/**
 * TopHeader Component for Enterprise SaaS Application Shell
 *
 * @param {Object} props
 * @param {Function} props.onOpenSidebar - Callback to open mobile sidebar drawer
 * @param {string} [props.outletName="Main Outlet (Mirpur)"] - Current active outlet
 */
export default function TopHeader({
  onOpenSidebar,
  outletName = 'Main Outlet (Mirpur)',
}) {
  const navigate = useNavigate();
  const { language, toggleLanguage, t } = useLanguage();
  const { user } = useAuth();
  const userInitials = (user?.name || 'AD')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';
  const roleLabel = String(user?.role || 'user')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-xs no-print">
      {/* Left: Mobile Toggle & Store Branch Indicator */}
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger Menu Toggle */}
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 lg:hidden transition-colors"
          aria-label="Open mobile navigation sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Mobile Brand Name */}
        <Link to="/" className="flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Store className="h-4 w-4" />
          </div>
          <span className="font-bold text-slate-900">KenaBecha</span>
        </Link>

        {/* Desktop Branch & System Status */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1">
            <Store className="h-3.5 w-3.5 text-blue-600" />
            <span className="font-semibold text-slate-800">{outletName}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 rounded-lg px-2 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live POS Node
          </span>
        </div>
      </div>

      {/* Right: Quick POS Launcher, Notifications, User Avatar */}
      <div className="flex items-center gap-2.5">
        {/* Quick Search Shortcut Placeholder */}
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-300 hover:text-slate-600 transition-colors"
        >
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <span>Quick search catalog...</span>
          <kbd className="rounded bg-white border border-slate-200 px-1.5 py-0.2 text-[10px] font-mono text-slate-500">
            /
          </kbd>
        </button>

        {/* Language Switcher (English / বাংলা) */}
        <button
          type="button"
          onClick={toggleLanguage}
          title={t('common.language')}
          aria-label="Toggle language between English and Bangla"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Languages className="h-3.5 w-3.5 text-blue-600" />
          <span>{language === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>

        {/* Quick Launch New Sale / POS Button */}
        <button
          type="button"
          onClick={() => navigate('/pos')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('dashboard.quickNewSale')}</span>
          <span className="sm:hidden">POS</span>
          <span className="hidden md:inline rounded bg-blue-700/60 px-1 py-0.2 text-[9px] font-mono">
            F2
          </span>
        </button>

        {/* Notifications Button */}
        <button
          type="button"
          onClick={() => alert('UI Preview: 3 low-stock inventory alerts in your notification queue.')}
          className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          aria-label="View notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
        </button>

        {/* Vertical Divider */}
        <div className="h-6 w-px bg-slate-200 hidden sm:block" />

        {/* User Profile Mini Badge */}
        <div className="flex items-center gap-2.5 pl-1">
          <div className="relative">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white shadow-xs">
              {userInitials}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
          </div>
          <div className="hidden xl:block text-left">
            <p className="text-xs font-semibold text-slate-900 leading-none">{user?.name || 'Staff'}</p>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-blue-600" />
              {roleLabel}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
