import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  Phone,
  MapPin,
  Eye,
  Plus,
  Loader2,
  AlertCircle,
  RefreshCw,
  DollarSign,
  Wallet,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader, Modal, StatusBadge } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const CUSTOMERS_API_URL = `${API_BASE_URL}/api/customers`;

const formatBDT = (amount) => `৳${Number(amount || 0).toLocaleString()}`;

export default function Customers() {
  const { t, formatCurrency, formatNumber } = useLanguage();
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [detailsData, setDetailsData] = useState(null);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', address: '' });
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const q = searchQuery.trim();
    const url = q ? `${CUSTOMERS_API_URL}?q=${encodeURIComponent(q)}` : CUSTOMERS_API_URL;

    async function loadCustomers() {
      try {
        setError(null);
        const response = await apiFetch(url, { signal: controller.signal, cache: 'no-store' });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(result?.message || `Failed to load customers (HTTP ${response.status})`);
        }
        setCustomers(Array.isArray(result.data) ? result.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server at ${API_BASE_URL}.`
            : err.message || 'Unable to load customers right now.'
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadCustomers();
    return () => controller.abort();
  }, [reloadCount, searchQuery]);

  const metrics = useMemo(() => {
    const totalSales = customers.reduce((sum, c) => sum + Number(c.total_amount ?? 0), 0);
    const totalPaid = customers.reduce((sum, c) => sum + Number(c.total_paid ?? 0), 0);
    const totalDue = customers.reduce((sum, c) => sum + Number(c.total_due ?? 0), 0);
    return { count: customers.length, totalSales, totalPaid, totalDue };
  }, [customers]);

  const handleOpenDetails = async (customerId) => {
    setIsDetailsLoading(true);
    setDetailsData({ customer: { id: customerId }, summary: null, sales: [], payments: [] });
    try {
      const res = await apiFetch(`${CUSTOMERS_API_URL}/${customerId}`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setDetailsData(json.data);
      }
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);
    if (!formData.name.trim()) {
      setFormError('Customer name is required.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiFetch(CUSTOMERS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
          address: formData.address.trim() || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFormError(json?.message || 'Failed to add customer.');
        return;
      }
      setIsAddOpen(false);
      setFormData({ name: '', phone: '', email: '', address: '' });
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFormError(err.message || 'Unable to save customer.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      <PageHeader
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('nav.customers') }]}
      >
        <button
          type="button"
          onClick={() => {
            setFormData({ name: '', phone: '', email: '', address: '' });
            setFormError(null);
            setIsAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t('customers.addCustomer')}</span>
        </button>
      </PageHeader>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('customers.totalCustomers')}
          value={isLoading ? '—' : formatNumber(metrics.count)}
          icon={Users}
          colorScheme="blue"
          trend={{ value: t('nav.customers'), isPositive: true, label: '' }}
          badge="CRM"
        />
        <StatCard
          title={t('customers.totalPurchases')}
          value={isLoading ? '—' : formatCurrency(metrics.totalSales)}
          icon={DollarSign}
          colorScheme="indigo"
          trend={{ value: t('dashboard.activeInvoices'), isPositive: true, label: '' }}
          badge={t('customers.purchases')}
        />
        <StatCard
          title={t('customers.totalPaid')}
          value={isLoading ? '—' : formatCurrency(metrics.totalPaid)}
          icon={CheckCircle2}
          colorScheme="emerald"
          trend={{ value: t('common.paid'), isPositive: true, label: '' }}
          badge={t('common.paid')}
        />
        <StatCard
          title={t('customers.outstandingDue')}
          value={isLoading ? '—' : formatCurrency(metrics.totalDue)}
          icon={Wallet}
          colorScheme="amber"
          trend={{ value: t('common.due'), isPositive: false, label: '' }}
          badge={t('customers.due')}
        />
      </div>

      {/* Search */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('customers.searchPlaceholder')}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 py-2 text-xs sm:text-sm focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-14 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <span>{t('customers.loading')}</span>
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
        ) : customers.length === 0 ? (
          <div className="py-14 px-4 text-center space-y-2">
            <Users className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              {searchQuery.trim() ? t('customers.noMatch') : t('customers.empty')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t('dashboard.customer')}</th>
                  <th className="py-3 px-4">{t('customers.phone')}</th>
                  <th className="py-3 px-4">{t('customers.address')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.purchases')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.totalPaid')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.due')}</th>
                  <th className="py-3 px-4 text-right">{t('returns.details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {c.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {c.phone}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px]">
                      {c.address ? (
                        <span className="inline-flex items-start gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{c.address}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold">
                      {formatBDT(c.total_amount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700">
                      {formatBDT(c.total_paid)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-amber-700">
                      {formatBDT(c.total_due)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(c.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t('common.view')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Details Modal */}
      {detailsData && (
        <Modal
          isOpen={Boolean(detailsData)}
          onClose={() => setDetailsData(null)}
          title={detailsData.customer?.name || 'Customer Details'}
          subtitle={detailsData.customer?.phone || 'No phone recorded'}
          size="lg"
          footer={
            <button
              type="button"
              onClick={() => setDetailsData(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Close
            </button>
          }
        >
          {isDetailsLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Loading customer history...</span>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-slate-500">Total Purchases ({detailsData.summary?.total_purchases ?? 0})</p>
                  <p className="text-sm font-bold font-mono">{formatBDT(detailsData.summary?.total_amount)}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-emerald-700">Total Paid</p>
                  <p className="text-sm font-bold font-mono text-emerald-800">{formatBDT(detailsData.summary?.total_paid)}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-amber-700">Outstanding Due</p>
                  <p className="text-sm font-bold font-mono text-amber-800">{formatBDT(detailsData.summary?.total_due)}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-100 font-bold text-slate-700">
                  Invoice / Purchase History ({(detailsData.sales || []).length})
                </div>
                {(detailsData.sales || []).length === 0 ? (
                  <p className="px-3.5 py-4 text-slate-500 text-center">No invoices recorded for this customer.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detailsData.sales.map((s) => (
                      <div key={s.id} className="px-3.5 py-2.5 flex flex-wrap justify-between items-center gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-blue-600">{s.invoice_number}</span>
                          <StatusBadge status={String(s.status || '').replace(/^\w/, (ch) => ch.toUpperCase())} />
                        </div>
                        <div className="flex items-center gap-3 font-mono">
                          <span>Bill: {formatBDT(s.total_amount)}</span>
                          <span className="text-emerald-700">Paid: {formatBDT(s.amount_paid)}</span>
                          <span className="text-amber-700 font-bold">Due: {formatBDT(s.due_amount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-100 font-bold text-slate-700">
                  Payment History ({(detailsData.payments || []).length})
                </div>
                {(detailsData.payments || []).length === 0 ? (
                  <p className="px-3.5 py-4 text-slate-500 text-center">No payments recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detailsData.payments.map((p) => (
                      <div key={p.id} className="px-3.5 py-2 flex justify-between items-center gap-2">
                        <div>
                          <span className="font-semibold uppercase text-slate-800">{p.payment_method}</span>
                          <span className="ml-2 text-slate-500">{p.invoice_number || ''}</span>
                          {p.reference_number && <span className="ml-2 text-slate-400">Ref: {p.reference_number}</span>}
                        </div>
                        <span className="font-mono font-bold text-emerald-700">+{formatBDT(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Add Customer Modal */}
      {isAddOpen && (
        <Modal
          isOpen={isAddOpen}
          onClose={() => !isSaving && setIsAddOpen(false)}
          title="Add Customer"
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-customer-form"
                disabled={isSaving}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Customer'}
              </button>
            </>
          }
        >
          <form id="add-customer-form" onSubmit={handleAddCustomer} className="space-y-3 text-xs">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {formError}
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Address</label>
              <textarea
                rows={2}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
