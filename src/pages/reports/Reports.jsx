import React, { useState } from 'react';
import {
  Download,
  TrendingUp,
  Receipt,
  CircleDollarSign,
  Percent,
} from 'lucide-react';
import { PageHeader, StatusBadge } from '../../components/common';
import { StatCard } from '../../components/dashboard';

const SALES_HISTORY_RECORDS = [
  {
    invoiceId: 'INV-2026-0104',
    customer: 'Rahim Chowdhury',
    date: '19 Nov, 04:45 PM',
    items: 4,
    grossAmount: 4850,
    cost: 4120,
    profit: 730,
    paymentMethod: 'Cash',
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0103',
    customer: 'Fatima Akter',
    date: '19 Nov, 03:20 PM',
    items: 2,
    grossAmount: 1200,
    cost: 1010,
    profit: 190,
    paymentMethod: 'bKash',
    status: 'Pending',
  },
  {
    invoiceId: 'INV-2026-0102',
    customer: 'Tanvir Enterprise',
    date: '19 Nov, 02:10 PM',
    items: 8,
    grossAmount: 12650,
    cost: 10890,
    profit: 1760,
    paymentMethod: 'Card',
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0101',
    customer: 'Kazi Nazmul Huda',
    date: '19 Nov, 12:40 PM',
    items: 3,
    grossAmount: 3400,
    cost: 2950,
    profit: 450,
    paymentMethod: 'Cash',
    status: 'Partial',
  },
  {
    invoiceId: 'INV-2026-0100',
    customer: 'Sadia Islam',
    date: '19 Nov, 11:15 AM',
    items: 3,
    grossAmount: 3350,
    cost: 2880,
    profit: 470,
    paymentMethod: 'Nagad',
    status: 'Paid',
  },
];

export default function Reports() {
  const [dateRange, setDateRange] = useState('today');

  const handleExportCSV = () => {
    alert('UI Preview: Exporting Sales Ledger for the selected date range as CSV...');
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title="Sales Analytics & Financial Reports"
        subtitle="Gross revenue analysis, profit margins, cost of goods sold, and tax reporting."
        badge="Analytics OS"
        breadcrumbs={[{ label: 'Reports' }]}
      >
        <div className="flex items-center gap-2">
          {/* Date Range Selector */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 focus:outline-none"
          >
            <option value="today">Today (19 Nov)</option>
            <option value="yesterday">Yesterday</option>
            <option value="7days">Last 7 Days</option>
            <option value="month">This Month (Nov 2026)</option>
          </select>

          {/* Export Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-500" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </PageHeader>

      {/* 2. Key Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Gross Revenue"
          value="৳25,450"
          icon={CircleDollarSign}
          colorScheme="blue"
          trend={{
            value: '+12.5%',
            isPositive: true,
            label: 'sales volume',
          }}
          badge="Gross"
        />

        <StatCard
          title="Cost of Goods (COGS)"
          value="৳21,850"
          icon={Receipt}
          colorScheme="indigo"
          trend={{
            value: '85.8%',
            isPositive: true,
            label: 'wholesale cost',
          }}
          badge="COGS"
        />

        <StatCard
          title="Net Gross Profit"
          value="৳3,600"
          icon={TrendingUp}
          colorScheme="emerald"
          trend={{
            value: '14.2% Margin',
            isPositive: true,
            label: 'retained earnings',
          }}
          badge="Profit"
        />

        <StatCard
          title="Tax / VAT Collected"
          value="৳1,272"
          icon={Percent}
          colorScheme="amber"
          trend={{
            value: '5% Standard',
            isPositive: true,
            label: 'governmental VAT',
          }}
          badge="Tax"
        />
      </div>

      {/* 3. Daily Sales History Breakdown */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Detailed Transaction Journal
            </h2>
            <p className="text-xs text-slate-500">
              Itemized profit & loss breakdown by individual sales ticket (demo data).
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 self-start sm:self-auto">
            {SALES_HISTORY_RECORDS.length} Orders
          </span>
        </div>

        {/* Responsive Table */}
        <div className="-mx-5 px-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                <th className="py-3 pl-3">Invoice ID</th>
                <th className="py-3">Customer</th>
                <th className="py-3">Time</th>
                <th className="py-3 text-center">Items</th>
                <th className="py-3 text-right">Revenue</th>
                <th className="py-3 text-right">Est. Cost</th>
                <th className="py-3 text-right">Gross Profit</th>
                <th className="py-3 text-center">Payment</th>
                <th className="py-3 pr-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {SALES_HISTORY_RECORDS.map((rec) => (
                <tr key={rec.invoiceId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-3 font-mono text-xs font-bold text-slate-900">
                    {rec.invoiceId}
                  </td>
                  <td className="py-3.5 text-xs font-semibold text-slate-800">
                    {rec.customer}
                  </td>
                  <td className="py-3.5 text-xs text-slate-500">{rec.date}</td>
                  <td className="py-3.5 text-center text-xs font-medium text-slate-600">
                    {rec.items}
                  </td>
                  <td className="py-3.5 text-right font-mono font-bold text-slate-900">
                    ৳{rec.grossAmount.toLocaleString()}
                  </td>
                  <td className="py-3.5 text-right font-mono text-xs text-slate-400">
                    ৳{rec.cost.toLocaleString()}
                  </td>
                  <td className="py-3.5 text-right font-mono font-bold text-emerald-600">
                    +৳{rec.profit.toLocaleString()}
                  </td>
                  <td className="py-3.5 text-center text-xs font-medium text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px]">
                      {rec.paymentMethod}
                    </span>
                  </td>
                  <td className="py-3.5 pr-3 text-center">
                    <StatusBadge status={rec.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
