import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useState } from 'react';
import {
  StatCard,
  LowStockProducts,
} from '../../components/dashboard';
import { PageHeader, StatusBadge } from '../../components/common';
import {
  Calendar,
  CircleDollarSign,
  ShoppingBag,
  Package,
  AlertTriangle,
  XCircle,
  ArrowUpRight,
  Plus,
  Users,
  Truck,
  TrendingUp,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const DASHBOARD_API_URL = `${API_BASE_URL}/api/reports/dashboard`;
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;

const CURRENT_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}).format(new Date());

const STATUS_LABELS = {
  paid: 'Paid',
  partial: 'Partial',
  pending: 'Pending',
  cancelled: 'Cancelled',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { t, formatCurrency, formatNumber } = useLanguage();
  const [days, setDays] = useState(7);
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        setError(null);
        const [dashRes, prodRes] = await Promise.all([
          apiFetch(`${DASHBOARD_API_URL}?days=${days}`, {
            signal: controller.signal,
            cache: 'no-store',
          }),
          apiFetch(PRODUCTS_API_URL, {
            signal: controller.signal,
            cache: 'no-store',
          }),
        ]);
        const [dashJson, prodJson] = await Promise.all([
          dashRes.json().catch(() => null),
          prodRes.json().catch(() => null),
        ]);
        if (!dashRes.ok || !dashJson?.success) {
          throw new Error(dashJson?.message || `Failed to load dashboard (HTTP ${dashRes.status})`);
        }
        setDashboard(dashJson.data);
        if (prodRes.ok && prodJson?.success && Array.isArray(prodJson.data)) {
          setProducts(prodJson.data);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server at ${API_BASE_URL}.`
            : err.message || 'Unable to load dashboard data.'
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [days, reloadCount]);

  const summary = dashboard?.summary || {
    today_sales: 0,
    today_orders: 0,
    total_orders: 0,
    total_products: 0,
    low_stock_count: 0,
    out_of_stock_count: 0,
  };
  const revenueSeries = dashboard?.revenue_series || [];
  const topSelling = dashboard?.top_selling || [];
  const recentSales = dashboard?.recent_sales || [];
  const maxRevenue = Math.max(1, ...revenueSeries.map((r) => Number(r.revenue || 0)));

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Page Header */}
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        badge={t('common.liveData')}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200/80 shadow-xs">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>{CURRENT_DATE}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <span>{t('dashboard.openRegister')}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </PageHeader>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setReloadCount((c) => c + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Five Live Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title={t('dashboard.todaySales')}
          value={isLoading ? '—' : formatCurrency(summary.today_sales)}
          icon={CircleDollarSign}
          colorScheme="blue"
          trend={{
            value: isLoading ? t('common.loading') : `${formatNumber(summary.today_orders)}`,
            isPositive: true,
            label: t('dashboard.ordersToday'),
          }}
          badge={t('common.liveData')}
        />

        <StatCard
          title={t('dashboard.totalOrders')}
          value={isLoading ? '—' : formatNumber(summary.total_orders)}
          icon={ShoppingBag}
          colorScheme="indigo"
          trend={{
            value: t('dashboard.activeInvoices'),
            isPositive: true,
            label: '',
          }}
          badge={t('dashboard.invoice')}
        />

        <StatCard
          title={t('dashboard.totalProducts')}
          value={isLoading ? '—' : formatNumber(summary.total_products)}
          icon={Package}
          colorScheme="emerald"
          trend={{
            value: t('dashboard.activeSkus'),
            isPositive: true,
            label: '',
          }}
          badge={t('nav.products')}
        />

        <button
          type="button"
          onClick={() => navigate('/inventory?filter=low-stock')}
          className="text-left cursor-pointer rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <StatCard
            title={t('dashboard.lowStockItems')}
            value={isLoading ? '—' : formatNumber(summary.low_stock_count)}
            icon={AlertTriangle}
            colorScheme="amber"
            trend={{
              value: t('dashboard.reorderAlert'),
              isPositive: false,
              label: '',
            }}
            badge={t('dashboard.lowStockItems')}
          />
        </button>

        <button
          type="button"
          onClick={() => navigate('/inventory?filter=out-of-stock')}
          className="text-left cursor-pointer rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-400"
        >
          <StatCard
            title={t('dashboard.outOfStock')}
            value={isLoading ? '—' : formatNumber(summary.out_of_stock_count)}
            icon={XCircle}
            colorScheme="rose"
            trend={{
              value: t('dashboard.zeroStock'),
              isPositive: false,
              label: '',
            }}
            badge={t('dashboard.outOfStock')}
          />
        </button>
      </div>

      {/* 3. Revenue Overview & Top Selling Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">{t('dashboard.revenueOverview')}</h2>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              {[7, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-md px-3 py-1 cursor-pointer transition-colors ${
                    days === d
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {d === 7 ? t('dashboard.last7Days') : t('dashboard.last30Days')}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="h-48 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Loading revenue data...</span>
            </div>
          ) : revenueSeries.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-500">
              No sales recorded in the last {days} days.
            </div>
          ) : (
            <div className="h-48 flex items-end gap-2 pt-4 overflow-x-auto">
              {revenueSeries.map((pt) => {
                const pct = Math.max(4, Math.round((Number(pt.revenue) / maxRevenue) * 100));
                return (
                  <div key={pt.day} className="flex-1 min-w-[36px] flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] font-mono text-slate-500">
                      {formatCurrency(pt.revenue)}
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-lg bg-blue-600/85 hover:bg-blue-600 transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${pt.day}: ${formatCurrency(pt.revenue)} (${formatNumber(pt.orders)})`}
                    />
                    <span className="text-[10px] text-slate-400">
                      {String(pt.day).slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">{t('dashboard.topSelling')}</h2>
            <p className="text-xs text-slate-500">{t('dashboard.topSellingSub')}</p>
          </div>
          {isLoading ? (
            <div className="py-10 flex items-center justify-center text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 mr-2" />
              {t('common.loading')}
            </div>
          ) : topSelling.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">{t('dashboard.noSalesItems')}</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {topSelling.map((item, idx) => (
                <div key={item.id ?? idx} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500">{formatNumber(item.quantity)} {t('dashboard.sold')}</p>
                  </div>
                  <span className="font-mono font-bold text-slate-900 shrink-0">
                    {formatCurrency(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Quick Actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t('dashboard.quickNewSale'), icon: ShoppingBag, path: '/pos', color: 'bg-blue-600 text-white hover:bg-blue-700' },
          { label: t('dashboard.quickAddProduct'), icon: Plus, path: '/products', color: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
          { label: t('dashboard.quickAddCustomer'), icon: Users, path: '/customers', color: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
          { label: t('dashboard.quickAddPurchase'), icon: Truck, path: '/suppliers', color: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.path)}
              className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${action.color}`}
            >
              <Icon className="h-4 w-4" />
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>

      {/* 5. Recent Sales & Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t('dashboard.recentSales')}</h2>
              <p className="text-xs text-slate-500">{t('dashboard.recentSalesSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sales')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              {t('common.viewAll')}
            </button>
          </div>
          {isLoading ? (
            <div className="py-10 flex items-center justify-center text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 mr-2" />
              {t('common.loading')}
            </div>
          ) : recentSales.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">{t('dashboard.noRecentSales')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2">{t('dashboard.invoice')}</th>
                    <th className="py-2">{t('dashboard.customer')}</th>
                    <th className="py-2">{t('common.date')}</th>
                    <th className="py-2 text-right">{t('common.amount')}</th>
                    <th className="py-2 text-center">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.map((s) => {
                    const dt = s.sale_date ? new Date(s.sale_date) : null;
                    const dateStr =
                      dt && !Number.isNaN(dt.getTime())
                        ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }).format(dt)
                        : '—';
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 font-mono font-semibold text-blue-600">{s.invoice_number}</td>
                        <td className="py-2.5 text-slate-800">{s.customer_name}</td>
                        <td className="py-2.5 text-slate-500">{dateStr}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-slate-900">{formatCurrency(s.total_amount)}</td>
                        <td className="py-2.5 text-center">
                          <StatusBadge status={STATUS_LABELS[String(s.status || '').toLowerCase()] || s.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-5">
          <LowStockProducts products={products} />
        </div>
      </div>
    </div>
  );
}
