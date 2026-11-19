import React from 'react';
import {
  StatCard,
  RecentSales,
  LowStockProducts,
  QuickActions,
  RevenueChart,
  TopSelling,
} from '../../components/dashboard';
import { PageHeader } from '../../components/common';
import {
  Calendar,
  CircleDollarSign,
  ShoppingBag,
  Package,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Formatted demo date
const CURRENT_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}).format(new Date());

/**
 * Enterprise Dashboard Overview Page
 */
export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Page Header */}
      <PageHeader
        title="Business Overview"
        subtitle="Real-time sales performance, inventory alerts, and counter metrics."
        badge="Enterprise POS"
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
            <span>Open Register</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </PageHeader>

      {/* 2. Four Key Statistics Cards */}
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

      {/* 3. Revenue Overview Chart & Top Selling Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <RevenueChart />
        </div>
        <div className="xl:col-span-4">
          <TopSelling />
        </div>
      </div>

      {/* 4. Quick Actions Shortcuts */}
      <QuickActions />

      {/* 5. Recent Sales Table & Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Sales (7 cols) */}
        <div className="xl:col-span-7">
          <RecentSales />
        </div>

        {/* Low Stock Alerts (5 cols) */}
        <div className="xl:col-span-5">
          <LowStockProducts />
        </div>
      </div>

      {/* Commercial SaaS demo note */}
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-3.5 text-center text-xs text-slate-500">
        <span className="font-semibold text-slate-700">KenaBecha Retail OS:</span>{' '}
        Frontend SaaS preview mode. All transactional figures and inventory levels reflect active client state.
      </div>
    </div>
  );
}
