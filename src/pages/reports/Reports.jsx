import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useState } from 'react';
import {
  Download,
  TrendingUp,
  Receipt,
  CircleDollarSign,
  Percent,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { PageHeader, StatusBadge } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const REPORTS_API_URL = `${API_BASE_URL}/api/reports/sales`;

const formatBDT = (amount) => `৳${Number(amount || 0).toLocaleString()}`;

const METHOD_LABELS = {
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  card: 'Card',
  baki: 'Baki',
};

const STATUS_LABELS = {
  paid: 'Paid',
  partial: 'Partial',
  pending: 'Pending',
  cancelled: 'Cancelled',
};

export default function Reports() {
  const { t, formatCurrency, formatNumber } = useLanguage();
  const [dateRange, setDateRange] = useState('month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [summary, setSummary] = useState({
    invoice_count: 0,
    gross_revenue: 0,
    total_cogs: 0,
    gross_profit: 0,
    total_tax: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (dateRange === 'custom' && (!customStart || !customEnd)) {
      return undefined;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({ range: dateRange });
    if (dateRange === 'custom') {
      params.set('start', customStart);
      params.set('end', customEnd);
    }

    async function loadReport() {
      try {
        setError(null);
        const response = await apiFetch(`${REPORTS_API_URL}?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(result?.message || `Failed to load sales report (HTTP ${response.status})`);
        }
        setSummary(result.summary || {});
        setTransactions(Array.isArray(result.data) ? result.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server at ${API_BASE_URL}.`
            : err.message || 'Unable to load sales report.'
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadReport();
    return () => controller.abort();
  }, [dateRange, customStart, customEnd, reloadCount]);

  const handleExportCSV = () => {
    if (transactions.length === 0) return;
    const headers = [
      'Invoice ID',
      'Customer',
      'Date',
      'Items',
      'Revenue',
      'COGS',
      'Gross Profit',
      'Tax/VAT',
      'Payment Method',
      'Status',
    ];
    const rows = transactions.map((t) => [
      t.invoice_number,
      `"${String(t.customer_name || 'Walk-in Customer').replace(/"/g, '""')}"`,
      t.sale_date ? new Date(t.sale_date).toLocaleString() : '',
      t.item_count,
      t.revenue,
      t.cost,
      t.profit,
      t.tax,
      METHOD_LABELS[String(t.payment_method || '').toLowerCase()] || t.payment_method,
      STATUS_LABELS[String(t.status || '').toLowerCase()] || t.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kenabecha-sales-report-${dateRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const profitMargin =
    summary.gross_revenue > 0
      ? ((summary.gross_profit / summary.gross_revenue) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('nav.reports') }]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="today">{t('reports.today')}</option>
            <option value="week">{t('reports.week')}</option>
            <option value="month">{t('reports.month')}</option>
            <option value="custom">{t('reports.custom')}</option>
          </select>

          {dateRange === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label="Start date"
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label="End date"
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700"
              />
            </>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={transactions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('reports.exportCsv')}</span>
          </button>
        </div>
      </PageHeader>

      {/* 2. Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('reports.grossRevenue')}
          value={isLoading ? '—' : formatCurrency(summary.gross_revenue)}
          icon={CircleDollarSign}
          colorScheme="blue"
          trend={{
            value: isLoading ? t('common.loading') : `${formatNumber(summary.invoice_count || 0)}`,
            isPositive: true,
            label: t('dashboard.activeInvoices'),
          }}
          badge={t('reports.revenue')}
        />
        <StatCard
          title={t('reports.cogs')}
          value={isLoading ? '—' : formatCurrency(summary.total_cogs)}
          icon={Receipt}
          colorScheme="indigo"
          trend={{
            value: t('reports.cost'),
            isPositive: true,
            label: '',
          }}
          badge="COGS"
        />
        <StatCard
          title={t('reports.grossProfit')}
          value={isLoading ? '—' : formatCurrency(summary.gross_profit)}
          icon={TrendingUp}
          colorScheme="emerald"
          trend={{
            value: `${profitMargin}%`,
            isPositive: summary.gross_profit >= 0,
            label: t('reports.profit'),
          }}
          badge={t('reports.profit')}
        />
        <StatCard
          title={t('reports.tax')}
          value={isLoading ? '—' : formatCurrency(summary.total_tax)}
          icon={Percent}
          colorScheme="amber"
          trend={{
            value: t('reports.tax'),
            isPositive: true,
            label: '',
          }}
          badge="VAT"
        />
      </div>

      {/* 3. Transaction Journal */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('reports.journal')}</h2>
            <p className="text-xs text-slate-500">
              {t('reports.journalSub')}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 self-start sm:self-auto">
            {isLoading ? t('common.loading') : `${formatNumber(transactions.length)}`}
          </span>
        </div>

        {isLoading ? (
          <div className="py-14 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <span>{t('reports.loading')}</span>
          </div>
        ) : error ? (
          <div className="py-14 px-4 flex flex-col items-center gap-2 text-center">
            <AlertCircle className="h-6 w-6 text-rose-600" />
            <p className="text-sm font-semibold text-slate-900">Unable to load report</p>
            <p className="text-xs text-slate-500">{error}</p>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setError(null);
                setReloadCount((c) => c + 1);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-14 px-4 text-center text-xs text-slate-500">
            No sales found for the selected date range.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t('reports.invoiceId')}</th>
                  <th className="py-3 px-4">{t('dashboard.customer')}</th>
                  <th className="py-3 px-4">{t('common.date')}</th>
                  <th className="py-3 px-4 text-center">{t('reports.items')}</th>
                  <th className="py-3 px-4 text-right">{t('reports.revenue')}</th>
                  <th className="py-3 px-4 text-right">{t('reports.cost')}</th>
                  <th className="py-3 px-4 text-right">{t('reports.profit')}</th>
                  <th className="py-3 px-4 text-center">{t('returns.method')}</th>
                  <th className="py-3 px-4 text-center">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {transactions.map((t) => {
                  const dt = t.sale_date ? new Date(t.sale_date) : null;
                  const dateLabel =
                    dt && !Number.isNaN(dt.getTime())
                      ? new Intl.DateTimeFormat('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        }).format(dt)
                      : '—';
                  const methodKey = String(t.payment_method || 'cash').toLowerCase();
                  const statusKey = String(t.status || 'paid').toLowerCase();

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-600">
                        {t.invoice_number}
                      </td>
                      <td className="py-3 px-4 text-slate-900">{t.customer_name}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{dateLabel}</td>
                      <td className="py-3 px-4 text-center font-mono">{t.item_count}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold">
                        {formatBDT(t.revenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {formatBDT(t.cost)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                        {formatBDT(t.profit)}
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-semibold text-slate-700">
                        {METHOD_LABELS[methodKey] || methodKey.toUpperCase()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <StatusBadge status={STATUS_LABELS[statusKey] || statusKey} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
