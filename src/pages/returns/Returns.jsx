import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  Search,
  Calendar,
  Eye,
  Loader2,
  AlertCircle,
  RefreshCw,
  DollarSign,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const RETURNS_API_URL = `${API_BASE_URL}/api/returns`;

const formatBDT = (amount) => `৳${Number(amount || 0).toLocaleString()}`;

const METHOD_LABELS = {
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  card: 'Card',
  due_adjustment: 'Due Adjustment',
};

export default function Returns() {
  const { t, formatCurrency, formatNumber } = useLanguage();
  const [returns, setReturns] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [selectedReturn, setSelectedReturn] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReturns() {
      try {
        setError(null);
        const response = await apiFetch(RETURNS_API_URL, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message || `Failed to load returns (HTTP ${response.status})`
          );
        }
        setReturns(Array.isArray(result.data) ? result.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server at ${API_BASE_URL}.`
            : err.message || 'Unable to load returns right now.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadReturns();
    return () => controller.abort();
  }, [reloadCount]);

  const filteredReturns = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return returns.filter((ret) => {
      const matchesSearch =
        !q ||
        String(ret.invoice_number || '').toLowerCase().includes(q) ||
        String(ret.return_number || '').toLowerCase().includes(q) ||
        String(ret.customer_name || 'Walk-in Customer').toLowerCase().includes(q);

      const retDate = ret.return_date ? new Date(ret.return_date) : null;
      const retISO =
        retDate && !Number.isNaN(retDate.getTime())
          ? `${retDate.getFullYear()}-${String(retDate.getMonth() + 1).padStart(2, '0')}-${String(retDate.getDate()).padStart(2, '0')}`
          : '';
      const matchesDate = !dateFilter || retISO === dateFilter;
      const matchesMethod =
        methodFilter === 'all' || String(ret.refund_method || '').toLowerCase() === methodFilter;

      return matchesSearch && matchesDate && matchesMethod;
    });
  }, [returns, searchQuery, dateFilter, methodFilter]);

  const metrics = useMemo(() => {
    const totalRefund = filteredReturns.reduce(
      (sum, r) => sum + Number(r.refund_amount ?? 0),
      0
    );
    return {
      totalReturns: filteredReturns.length,
      totalRefund,
    };
  }, [filteredReturns]);

  const hasFilters = Boolean(searchQuery.trim() || dateFilter || methodFilter !== 'all');

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      <PageHeader
        title={t('returns.title')}
        subtitle={t('returns.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('returns.title') }]}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          title={t('returns.totalReturns')}
          value={isLoading ? '—' : formatNumber(metrics.totalReturns)}
          icon={RotateCcw}
          colorScheme="amber"
          trend={{
            value: isLoading ? t('common.loading') : `${formatNumber(returns.length)}`,
            isPositive: false,
            label: t('common.total'),
          }}
          badge={t('returns.title')}
        />
        <StatCard
          title={t('returns.totalRefund')}
          value={isLoading ? '—' : formatCurrency(metrics.totalRefund)}
          icon={DollarSign}
          colorScheme="rose"
          trend={{
            value: t('returns.refundAmount'),
            isPositive: false,
            label: '',
          }}
          badge={t('returns.refundAmount')}
        />
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('returns.searchPlaceholder')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 py-2 text-xs sm:text-sm focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="relative lg:col-span-3">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by return date"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              aria-label="Filter by refund method"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none"
            >
              <option value="all">{t('returns.allMethods')}</option>
              <option value="cash">{t('pos.cash')}</option>
              <option value="bkash">{t('pos.bkash')}</option>
              <option value="nagad">{t('pos.nagad')}</option>
              <option value="card">{t('pos.card')}</option>
              <option value="due_adjustment">{t('returns.dueAdjusted')}</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex justify-end">
            <button
              type="button"
              disabled={!hasFilters}
              onClick={() => {
                setSearchQuery('');
                setDateFilter('');
                setMethodFilter('all');
              }}
              className="w-full lg:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              {t('common.clear')}
            </button>
          </div>
        </div>
      </div>

      {/* Returns Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-14 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <span>{t('returns.loading')}</span>
          </div>
        ) : error ? (
          <div className="py-14 px-4 flex flex-col items-center gap-2 text-center">
            <AlertCircle className="h-6 w-6 text-rose-600" />
            <p className="text-sm font-semibold text-slate-900">{t('common.noData')}</p>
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
              <span>{t('common.tryAgain')}</span>
            </button>
          </div>
        ) : filteredReturns.length === 0 ? (
          <div className="py-14 px-4 text-center space-y-2">
            <RotateCcw className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              {returns.length === 0 ? t('returns.empty') : t('returns.noMatch')}
            </p>
            <p className="text-xs text-slate-500">
              {returns.length === 0
                ? 'Customer returns processed from Sales History will appear here.'
                : 'Try adjusting your search or filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t('returns.returnNo')}</th>
                  <th className="py-3 px-4">{t('returns.invoiceNo')}</th>
                  <th className="py-3 px-4">{t('returns.customer')}</th>
                  <th className="py-3 px-4">{t('returns.returnDate')}</th>
                  <th className="py-3 px-4 text-right">{t('returns.refundAmount')}</th>
                  <th className="py-3 px-4 text-center">{t('returns.method')}</th>
                  <th className="py-3 px-4 text-right">{t('returns.details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredReturns.map((ret) => {
                  const dt = ret.return_date ? new Date(ret.return_date) : null;
                  const dateLabel =
                    dt && !Number.isNaN(dt.getTime())
                      ? new Intl.DateTimeFormat('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        }).format(dt)
                      : '—';
                  const methodKey = String(ret.refund_method || 'cash').toLowerCase();

                  return (
                    <tr key={ret.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-amber-700">
                        {ret.return_number}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-blue-600">
                        {ret.invoice_number || `Sale #${ret.sale_id}`}
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {ret.customer_name || 'Walk-in Customer'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">{dateLabel}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {formatBDT(ret.refund_amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {METHOD_LABELS[methodKey] || methodKey.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReturn(ret)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{t('common.view')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Return Details Modal */}
      {selectedReturn && (
        <Modal
          isOpen={Boolean(selectedReturn)}
          onClose={() => setSelectedReturn(null)}
          title={`Return ${selectedReturn.return_number}`}
          subtitle={`Invoice ${selectedReturn.invoice_number || `#${selectedReturn.sale_id}`} • ${selectedReturn.customer_name || 'Walk-in Customer'}`}
          size="md"
          footer={
            <button
              type="button"
              onClick={() => setSelectedReturn(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(selectedReturn.items || []).map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {item.product_name || `Product #${item.product_id}`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.product_sku ? `${item.product_sku} • ` : ''}
                      Qty: {item.quantity} × {formatBDT(item.unit_price)} • Condition:{' '}
                      <span
                        className={`font-semibold uppercase ${
                          item.item_condition === 'damaged' ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {item.item_condition}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono font-bold text-slate-900">
                    {formatBDT(item.refund_amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Refund Method</span>
                <span className="font-semibold text-slate-900">
                  {METHOD_LABELS[String(selectedReturn.refund_method || '').toLowerCase()] ||
                    selectedReturn.refund_method}
                </span>
              </div>
              {selectedReturn.reason && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-600 shrink-0">Reason</span>
                  <span className="text-slate-800 text-right">{selectedReturn.reason}</span>
                </div>
              )}
              {Number(selectedReturn.due_adjusted) > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Due Adjusted</span>
                  <span className="font-mono font-semibold">
                    {formatBDT(selectedReturn.due_adjusted)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
                <span>Total Refund</span>
                <span className="font-mono">{formatBDT(selectedReturn.refund_amount)}</span>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
