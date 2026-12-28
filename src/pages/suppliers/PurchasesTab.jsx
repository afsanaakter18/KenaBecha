import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Search,
  Trash2,
  Eye,
  Loader2,
  AlertCircle,
  RefreshCw,
  DollarSign,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { Modal, StatusBadge } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const PURCHASES_API_URL = `${API_BASE_URL}/api/purchases`;
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;
const SUPPLIERS_API_URL = `${API_BASE_URL}/api/suppliers`;

const formatBDT = (amount) => `৳${Number(amount || 0).toLocaleString()}`;

const STATUS_LABEL = {
  paid: 'Paid',
  partial: 'Partial',
  pending: 'Pending',
};

export default function PurchasesTab() {
  const { t, formatCurrency, formatNumber } = useLanguage();
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [detailsPurchase, setDetailsPurchase] = useState(null);

  // Supplier payment collection state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payReference, setPayReference] = useState('');
  const [payError, setPayError] = useState(null);
  const [isPaying, setIsPaying] = useState(false);

  // Supplier Ledger state
  const [ledgerSupplierId, setLedgerSupplierId] = useState('');
  const [ledgerData, setLedgerData] = useState(null);
  const [isLedgerLoading, setIsLedgerLoading] = useState(false);

  // Create purchase form state
  const [supplierId, setSupplierId] = useState('');
  const [lineItems, setLineItems] = useState([
    { key: 1, product_id: '', quantity: '1', unit_cost: '' },
  ]);
  const [paymentMode, setPaymentMode] = useState('full'); // 'full' | 'partial' | 'due'
  const [partialPaid, setPartialPaid] = useState('');
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const idempotencyRef = useRef(null);

  useEffect(() => {
    idempotencyRef.current = null;
  }, [supplierId, lineItems, paymentMode, partialPaid]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const url = params.toString() ? `${PURCHASES_API_URL}?${params}` : PURCHASES_API_URL;

    async function load() {
      try {
        setError(null);
        const [pRes, sRes, prRes] = await Promise.all([
          apiFetch(url, { signal: controller.signal, cache: 'no-store' }),
          apiFetch(SUPPLIERS_API_URL, { signal: controller.signal, cache: 'no-store' }),
          apiFetch(PRODUCTS_API_URL, { signal: controller.signal, cache: 'no-store' }),
        ]);
        const [pJson, sJson, prJson] = await Promise.all([
          pRes.json().catch(() => null),
          sRes.json().catch(() => null),
          prRes.json().catch(() => null),
        ]);
        if (!pRes.ok || !pJson?.success) {
          throw new Error(pJson?.message || `Failed to load purchases (HTTP ${pRes.status})`);
        }
        setPurchases(Array.isArray(pJson.data) ? pJson.data : []);
        if (sRes.ok && sJson?.success) setSuppliers(Array.isArray(sJson.data) ? sJson.data : []);
        if (prRes.ok && prJson?.success) setProducts(Array.isArray(prJson.data) ? prJson.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Unable to load purchases.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [reloadCount, searchQuery, statusFilter]);

  useEffect(() => {
    if (!ledgerSupplierId) {
      return undefined;
    }
    const controller = new AbortController();

    async function loadLedger() {
      try {
        setIsLedgerLoading(true);
        const res = await apiFetch(`${PURCHASES_API_URL}/ledger/${ledgerSupplierId}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success) {
          setLedgerData(json.data);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
      } finally {
        if (!controller.signal.aborted) setIsLedgerLoading(false);
      }
    }

    loadLedger();
    return () => controller.abort();
  }, [ledgerSupplierId, reloadCount]);

  const handleOpenPayModal = () => {
    if (!detailsPurchase || Number(detailsPurchase.due_amount) <= 0) return;
    setPayAmount(String(detailsPurchase.due_amount));
    setPayMethod('cash');
    setPayReference('');
    setPayError(null);
    setPayModalOpen(true);
  };

  const handleSubmitSupplierPayment = async (e) => {
    e.preventDefault();
    if (!detailsPurchase || isPaying) return;
    setPayError(null);

    const amountNum = Number(payAmount);
    const dueNum = Number(detailsPurchase.due_amount ?? 0);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setPayError('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (amountNum > dueNum) {
      setPayError(`Payment amount cannot exceed remaining due (${formatBDT(dueNum)}).`);
      return;
    }

    setIsPaying(true);
    try {
      const response = await apiFetch(`${PURCHASES_API_URL}/${detailsPurchase.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountNum,
          payment_method: payMethod,
          reference_number: payReference.trim() || null,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setPayError(
          result?.errors?.length
            ? `${result.message || 'Validation failed'}: ${result.errors.join(', ')}`
            : result?.message || `Failed to record payment (HTTP ${response.status})`
        );
        return;
      }

      const updatedPurchase = {
        ...detailsPurchase,
        amount_paid: result.data?.purchase?.amount_paid ?? Number(detailsPurchase.amount_paid) + amountNum,
        due_amount: result.data?.purchase?.due_amount ?? Math.max(0, dueNum - amountNum),
        status: result.data?.purchase?.status || detailsPurchase.status,
        payments: result.data?.payment
          ? [...(detailsPurchase.payments || []), result.data.payment]
          : detailsPurchase.payments || [],
      };

      setDetailsPurchase(updatedPurchase);
      setPurchases((prev) =>
        prev.map((p) => (p.id === updatedPurchase.id ? updatedPurchase : p))
      );
      setFeedback({ type: 'success', message: result.message || 'Supplier payment recorded.' });
      setPayModalOpen(false);
      setReloadCount((c) => c + 1);
    } catch (err) {
      setPayError(err.message || 'Unable to record payment right now.');
    } finally {
      setIsPaying(false);
    }
  };

  const metrics = useMemo(() => {
    const totalSpend = purchases.reduce((sum, p) => sum + Number(p.total_amount ?? 0), 0);
    const totalPaid = purchases.reduce((sum, p) => sum + Number(p.amount_paid ?? 0), 0);
    const totalDue = purchases.reduce((sum, p) => sum + Number(p.due_amount ?? 0), 0);
    return { count: purchases.length, totalSpend, totalPaid, totalDue };
  }, [purchases]);

  const grandTotal = useMemo(() => {
    return lineItems.reduce((sum, row) => {
      const qty = Number(row.quantity) || 0;
      const cost = Number(row.unit_cost) || 0;
      return sum + qty * cost;
    }, 0);
  }, [lineItems]);

  const handleOpenCreate = () => {
    setSupplierId(suppliers[0]?.id ? String(suppliers[0].id) : '');
    setLineItems([{ key: Date.now(), product_id: '', quantity: '1', unit_cost: '' }]);
    setPaymentMode('full');
    setPartialPaid('');
    setFormError(null);
    setIsCreateOpen(true);
  };

  const handleAddRow = () => {
    setLineItems((prev) => [
      ...prev,
      { key: Date.now() + Math.random(), product_id: '', quantity: '1', unit_cost: '' },
    ]);
  };

  const handleRemoveRow = (key) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const handleUpdateRow = (key, field, value) => {
    setLineItems((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (field === 'product_id') {
          const prod = products.find((p) => String(p.id) === String(value));
          return {
            ...row,
            product_id: value,
            unit_cost: prod && Number(prod.cost_price) > 0 ? String(prod.cost_price) : row.unit_cost,
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);

    if (!supplierId) {
      setFormError('Please select a supplier.');
      return;
    }

    const cleanedItems = lineItems.map((r) => ({
      product_id: Number(r.product_id),
      quantity: Number(r.quantity),
      unit_cost: Number(r.unit_cost),
    }));
    if (cleanedItems.some((i) => !i.product_id || i.quantity <= 0 || Number.isNaN(i.unit_cost) || i.unit_cost < 0)) {
      setFormError('Every item must have a selected product, quantity > 0, and unit cost >= 0.');
      return;
    }

    if (paymentMode === 'partial') {
      const paidNum = Number(partialPaid);
      if (!Number.isFinite(paidNum) || paidNum <= 0 || paidNum >= grandTotal) {
        setFormError('Partial paid amount must be greater than 0 and less than the grand total.');
        return;
      }
    }

    if (!idempotencyRef.current) {
      idempotencyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `po-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    setIsSaving(true);
    try {
      const response = await apiFetch(PURCHASES_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id: Number(supplierId),
          items: cleanedItems,
          payment_mode: paymentMode,
          ...(paymentMode === 'partial' ? { amount_paid: Number(partialPaid) } : {}),
          idempotency_key: idempotencyRef.current,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setFormError(
          result?.errors?.length
            ? `${result.message || 'Validation failed'}: ${result.errors.join(', ')}`
            : result?.message || `Failed to save purchase (HTTP ${response.status})`
        );
        return;
      }

      idempotencyRef.current = null;
      setFeedback({ type: 'success', message: result.message || 'Purchase saved successfully.' });
      setIsCreateOpen(false);
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFormError(err.message || 'Unable to save purchase right now.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Purchases"
          value={isLoading ? '—' : metrics.count}
          icon={ShoppingBag}
          colorScheme="blue"
          trend={{ value: 'Orders', isPositive: true, label: 'recorded POs' }}
          badge="History"
        />
        <StatCard
          title="Total Spend"
          value={isLoading ? '—' : formatBDT(metrics.totalSpend)}
          icon={DollarSign}
          colorScheme="indigo"
          trend={{ value: 'Cumulative', isPositive: true, label: 'all purchases' }}
          badge="Gross"
        />
        <StatCard
          title="Total Paid"
          value={isLoading ? '—' : formatBDT(metrics.totalPaid)}
          icon={CheckCircle2}
          colorScheme="emerald"
          trend={{ value: 'Settled', isPositive: true, label: 'paid to suppliers' }}
          badge="Paid"
        />
        <StatCard
          title="Total Due"
          value={isLoading ? '—' : formatBDT(metrics.totalDue)}
          icon={Wallet}
          colorScheme="amber"
          trend={{ value: 'Payable', isPositive: false, label: 'supplier balance' }}
          badge="Due"
        />
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & New Purchase Button */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO number or supplier..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 py-2 text-xs sm:text-sm focus:bg-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="pending">Pending</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Purchase</span>
        </button>
      </div>

      {/* Purchase History Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-14 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <span>Loading purchases...</span>
          </div>
        ) : error ? (
          <div className="py-14 flex flex-col items-center gap-2 text-center px-4">
            <AlertCircle className="h-6 w-6 text-rose-600" />
            <p className="text-sm font-semibold text-slate-900">Unable to load purchases</p>
            <p className="text-xs text-slate-500">{error}</p>
            <button
              type="button"
              onClick={() => setReloadCount((c) => c + 1)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        ) : purchases.length === 0 ? (
          <div className="py-14 text-center space-y-2 px-4">
            <ShoppingBag className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">No purchases found</p>
            <p className="text-xs text-slate-500">Click "New Purchase" to record incoming supplier stock.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Purchase #</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Due</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {purchases.map((p) => {
                  const dt = p.purchase_date ? new Date(p.purchase_date) : null;
                  const dateLabel =
                    dt && !Number.isNaN(dt.getTime())
                      ? new Intl.DateTimeFormat('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        }).format(dt)
                      : '—';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-600">
                        {p.purchase_number}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{p.supplier_name || '—'}</p>
                        {p.supplier_company && (
                          <p className="text-[11px] text-slate-500">{p.supplier_company}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">{dateLabel}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold">
                        {formatBDT(p.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700">
                        {formatBDT(p.amount_paid)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-amber-700">
                        {formatBDT(p.due_amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <StatusBadge status={STATUS_LABEL[p.status] || p.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailsPurchase(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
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

      {/* Create Purchase Modal */}
      {isCreateOpen && (
        <Modal
          isOpen={isCreateOpen}
          onClose={() => !isSaving && setIsCreateOpen(false)}
          title="New Purchase Order"
          subtitle="Adds incoming stock and updates product cost price automatically."
          size="lg"
          footer={
            <>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSaving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-purchase-form"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSaving ? 'Saving...' : `Save Purchase (${formatBDT(grandTotal)})`}</span>
              </button>
            </>
          }
        >
          <form id="create-purchase-form" onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supplier <span className="text-rose-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.company_name ? `(${s.company_name})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Products</label>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  + Add Item
                </button>
              </div>
              {lineItems.map((row) => (
                <div key={row.key} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={row.product_id}
                    onChange={(e) => handleUpdateRow(row.key, 'product_id', e.target.value)}
                    required
                    className="col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock: {p.stock_quantity})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.quantity}
                    onChange={(e) => handleUpdateRow(row.key, 'quantity', e.target.value)}
                    placeholder="Qty"
                    required
                    className="col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.unit_cost}
                    onChange={(e) => handleUpdateRow(row.key, 'unit_cost', e.target.value)}
                    placeholder="Unit Cost"
                    required
                    className="col-span-3 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.key)}
                    disabled={lineItems.length === 1}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono">{formatBDT(grandTotal)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'full', label: 'Full Payment' },
                  { id: 'partial', label: 'Partial Payment' },
                  { id: 'due', label: 'Full Due' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMode(m.id)}
                    className={`rounded-lg border py-1.5 font-semibold cursor-pointer ${
                      paymentMode === m.id
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {paymentMode === 'partial' && (
                <div className="flex items-center gap-3 pt-1">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={partialPaid}
                    onChange={(e) => setPartialPaid(e.target.value)}
                    placeholder="Amount Paid (৳)"
                    required
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                  />
                  <span className="text-amber-700 font-semibold font-mono">
                    Due: {formatBDT(Math.max(0, grandTotal - (Number(partialPaid) || 0)))}
                  </span>
                </div>
              )}
            </div>
          </form>
        </Modal>
      )}

      {/* Purchase Details Modal */}
      {detailsPurchase && (
        <Modal
          isOpen={Boolean(detailsPurchase)}
          onClose={() => setDetailsPurchase(null)}
          title={`Purchase ${detailsPurchase.purchase_number}`}
          subtitle={detailsPurchase.supplier_name || 'Supplier'}
          size="md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setDetailsPurchase(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              {Number(detailsPurchase.due_amount) > 0 && (
                <button
                  type="button"
                  onClick={handleOpenPayModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Collect Payment</span>
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(detailsPurchase.items || []).map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{item.product_name || 'Product'}</p>
                    <p className="text-slate-500">
                      {item.product_sku ? `${item.product_sku} • ` : ''}
                      {item.quantity} × {formatBDT(item.unit_cost)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatBDT(item.line_total)}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
              <div className="flex justify-between">
                <span>Total Amount</span>
                <span className="font-mono font-bold">{formatBDT(detailsPurchase.total_amount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Amount Paid</span>
                <span className="font-mono font-semibold">{formatBDT(detailsPurchase.amount_paid)}</span>
              </div>
              <div className="flex justify-between text-amber-700 font-bold">
                <span>Due Amount</span>
                <span className="font-mono">{formatBDT(detailsPurchase.due_amount)}</span>
              </div>
            </div>

            {/* Payment History */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-100 font-bold text-slate-700">
                Payment History ({(detailsPurchase.payments || []).length})
              </div>
              {(detailsPurchase.payments || []).length === 0 ? (
                <p className="px-3.5 py-3 text-slate-500 text-center">No payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(detailsPurchase.payments || []).map((pmt, idx) => {
                    const dt = pmt.payment_date ? new Date(pmt.payment_date) : null;
                    const dateStr =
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
                    return (
                      <div key={pmt.id ?? idx} className="px-3.5 py-2 flex justify-between items-center gap-2">
                        <div>
                          <p className="font-semibold text-slate-800 uppercase">
                            {pmt.payment_method || 'cash'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {dateStr}
                            {pmt.reference_number ? ` • Ref: ${pmt.reference_number}` : ''}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-emerald-700">
                          +{formatBDT(pmt.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Supplier Due Payment Modal */}
      {payModalOpen && detailsPurchase && (
        <Modal
          isOpen={payModalOpen}
          onClose={() => !isPaying && setPayModalOpen(false)}
          title="Record Supplier Payment"
          subtitle={`${detailsPurchase.purchase_number} • Due: ${formatBDT(detailsPurchase.due_amount)}`}
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                disabled={isPaying}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="supplier-pay-form"
                disabled={isPaying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isPaying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isPaying ? 'Saving...' : 'Save Payment'}</span>
              </button>
            </>
          }
        >
          <form id="supplier-pay-form" onSubmit={handleSubmitSupplierPayment} className="space-y-3 text-xs">
            {payError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {payError}
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (৳)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={detailsPurchase.due_amount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reference Number (Optional)</label>
              <input
                type="text"
                maxLength={100}
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="e.g. TrxID or receipt #"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Supplier Ledger Section */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Supplier Ledger</h3>
            <p className="text-xs text-slate-500">
              Select a supplier to view total purchases, total paid, due balance, and purchase history.
            </p>
          </div>
          <select
            value={ledgerSupplierId}
            onChange={(e) => {
              setLedgerSupplierId(e.target.value);
              if (!e.target.value) setLedgerData(null);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm text-slate-800 max-w-xs"
          >
            <option value="">Select supplier for ledger...</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.company_name ? `(${s.company_name})` : ''}
              </option>
            ))}
          </select>
        </div>

        {isLedgerLoading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Loading supplier ledger...</span>
          </div>
        ) : ledgerData ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">Total Purchases ({ledgerData.summary.total_purchases})</p>
                <p className="text-base font-bold font-mono text-slate-900">
                  {formatBDT(ledgerData.summary.total_amount)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-emerald-700">Total Paid</p>
                <p className="text-base font-bold font-mono text-emerald-800">
                  {formatBDT(ledgerData.summary.total_paid)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-amber-700">Total Outstanding Due</p>
                <p className="text-base font-bold font-mono text-amber-800">
                  {formatBDT(ledgerData.summary.total_due)}
                </p>
              </div>
            </div>

            {ledgerData.purchases.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No purchases recorded for this supplier yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {ledgerData.purchases.map((lp) => (
                  <div key={lp.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-blue-600">{lp.purchase_number}</span>
                      <span className="ml-2 text-slate-500 uppercase text-[10px] font-bold">{lp.status}</span>
                    </div>
                    <div className="flex items-center gap-4 font-mono">
                      <span>Total: {formatBDT(lp.total_amount)}</span>
                      <span className="text-emerald-700">Paid: {formatBDT(lp.amount_paid)}</span>
                      <span className="text-amber-700 font-bold">Due: {formatBDT(lp.due_amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
