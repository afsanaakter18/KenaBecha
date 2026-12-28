import { apiFetch } from '../../services/apiClient';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  Search,
  Calendar,
  RotateCcw,
  Eye,
  Printer,
  Banknote,
  Smartphone,
  CreditCard,
  Wallet,
  ShoppingBag,
  User,
  Phone,
  MapPin,
  Store,
  ShoppingCart,
  FileText,
  X,
  Package,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { PageHeader, StatusBadge, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const SALES_API_URL = `${API_BASE_URL}/api/sales`;
const RETURNS_API_URL = `${API_BASE_URL}/api/returns`;

const PAYMENT_METHODS = ['All', 'Cash', 'bKash', 'Nagad', 'Card', 'Baki'];
const TRANSACTION_STATUSES = ['All', 'Paid', 'Partial', 'Pending', 'Cancelled'];
const MAX_SUGGESTIONS = 8;

const PAYMENT_LABEL_MAP = {
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  card: 'Card',
  baki: 'Baki',
};

const STATUS_LABEL_MAP = {
  paid: 'Paid',
  partial: 'Partial',
  pending: 'Pending',
  cancelled: 'Cancelled',
};

const formatBDT = (amount) => `৳${Number(amount || 0).toLocaleString()}`;

/**
 * Map a sale record returned by GET /api/sales (MySQL) into the UI transaction format.
 */
function mapBackendSale(row) {
  const saleDate = row.sale_date ? new Date(row.sale_date) : null;
  const isValidDate = saleDate && !Number.isNaN(saleDate.getTime());

  const dateISO = isValidDate
    ? `${saleDate.getFullYear()}-${String(saleDate.getMonth() + 1).padStart(2, '0')}-${String(saleDate.getDate()).padStart(2, '0')}`
    : '';
  const dateDisplay = isValidDate
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(saleDate)
    : '—';
  const timeDisplay = isValidDate
    ? new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(saleDate)
    : '—';

  const items = Array.isArray(row.items)
    ? row.items.map((item) => ({
        id: item.id,
        productId: item.product_id,
        sku: item.product_sku || '',
        name: item.product_name || 'Product',
        qty: Number(item.quantity ?? 0),
        unitPrice: Number(item.unit_price ?? 0),
        lineTotal: Number(item.line_total ?? 0),
      }))
    : [];

  const subtotal = Number(row.subtotal ?? 0);
  const discountAmount = Number(row.discount ?? 0);
  const discountPercent =
    subtotal > 0 && discountAmount > 0
      ? Math.round((discountAmount / subtotal) * 100)
      : 0;

  const methodKey = String(row.payment_method || 'cash').toLowerCase();
  const statusKey = String(row.status || 'paid').toLowerCase();

  return {
    id: row.id,
    transactionId: `TXN-${row.id}`,
    invoiceId: row.invoice_number || `INV-${row.id}`,
    dateISO,
    dateDisplay,
    timeDisplay,
    fullDateTime: isValidDate ? `${dateDisplay}, ${timeDisplay}` : '—',
    cashier: row.user_name || 'POS Counter #01',
    outlet: 'Mirpur-10 Main Outlet, Dhaka',
    customer: {
      name: row.customer_name || 'Walk-in Customer',
      phone: row.customer_phone || 'N/A',
      address: row.customer_address || 'Walk-in / Counter Sale',
    },
    items,
    totalItemsCount: items.reduce((sum, item) => sum + item.qty, 0),
    subtotal,
    discountPercent,
    discountAmount,
    taxAmount: Number(row.tax ?? 0),
    totalPayable: Number(row.total_amount ?? 0),
    paymentMethod: PAYMENT_LABEL_MAP[methodKey] || 'Cash',
    status: STATUS_LABEL_MAP[statusKey] || 'Paid',
    amountPaid: Number(row.amount_paid ?? 0),
    dueAmount: Number(row.due_amount ?? 0),
    payments: Array.isArray(row.payments)
      ? row.payments.map((p) => ({
          id: p.id,
          amount: Number(p.amount ?? 0),
          paymentMethod: String(p.payment_method || '').toLowerCase(),
          paymentType: String(p.payment_type || 'customer_payment'),
          referenceNumber: p.reference_number || null,
          paymentDate: p.payment_date || p.created_at || null,
        }))
      : [],
  };
}

/**
 * Case-insensitive, partial-match search across invoice ID, transaction ID,
 * customer name, phone number (with or without hyphens/spaces), and product names/SKUs.
 */
function matchesTransactionQuery(txn, rawQuery) {
  const query = String(rawQuery || '').toLowerCase().trim();
  if (!query) return true;

  const normalizedQueryDigits = query.replace(/[-\s]/g, '');

  const invoiceId = String(txn?.invoiceId || '').toLowerCase();
  const transactionId = String(txn?.transactionId || '').toLowerCase();
  const customerName = String(txn?.customer?.name || '').toLowerCase();
  const customerPhone = String(txn?.customer?.phone || '').toLowerCase();
  const normalizedPhone = customerPhone.replace(/[-\s]/g, '');

  if (invoiceId.includes(query)) return true;
  if (transactionId && transactionId.includes(query)) return true;
  if (customerName.includes(query)) return true;
  if (customerPhone.includes(query)) return true;
  if (normalizedQueryDigits && normalizedPhone.includes(normalizedQueryDigits)) return true;

  const items = Array.isArray(txn?.items) ? txn.items : [];
  return items.some((item) => {
    const itemName = String(item?.name || '').toLowerCase();
    const itemSku = String(item?.sku || '').toLowerCase();
    return itemName.includes(query) || itemSku.includes(query);
  });
}

/**
 * Returns the first matching product name for a given search query, if any.
 */
function getMatchedProductName(txn, rawQuery) {
  const query = String(rawQuery || '').toLowerCase().trim();
  if (!query) return null;

  const items = Array.isArray(txn?.items) ? txn.items : [];
  const matched = items.find((item) => {
    const name = String(item?.name || '').toLowerCase();
    const sku = String(item?.sku || '').toLowerCase();
    return name.includes(query) || sku.includes(query);
  });

  return matched ? matched.name : null;
}

/**
 * Payment Method Badge with distinct visual styling
 */
function PaymentMethodBadge({ method }) {
  const config = {
    Cash: {
      icon: Banknote,
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    },
    bKash: {
      icon: Smartphone,
      classes: 'bg-pink-50 text-pink-700 border-pink-200/80',
    },
    Nagad: {
      icon: Smartphone,
      classes: 'bg-orange-50 text-orange-700 border-orange-200/80',
    },
    Card: {
      icon: CreditCard,
      classes: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    },
    Baki: {
      icon: Wallet,
      classes: 'bg-amber-50 text-amber-700 border-amber-200/80',
    },
  };

  const current = config[method] || {
    icon: Banknote,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${current.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{method}</span>
    </span>
  );
}

/**
 * KenaBecha Sales History & Transaction Management Module
 */
export default function Sales() {
  const { t } = useLanguage();
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Autocomplete dropdown state
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Modal states (only one modal open at a time for clean printing)
  const [detailsTransaction, setDetailsTransaction] = useState(null);
  const [reprintTransaction, setReprintTransaction] = useState(null);

  // Collect Payment (Baki / Due) modal state
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethodInput, setPaymentMethodInput] = useState('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentError, setPaymentError] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(null);
  const [isCollectingPayment, setIsCollectingPayment] = useState(false);

  // Sales Return & Refund state
  const [invoiceReturns, setInvoiceReturns] = useState([]);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnItems, setReturnItems] = useState([]);
  const [returnMethod, setReturnMethod] = useState('cash');
  const [returnReason, setReturnReason] = useState('');
  const [returnError, setReturnError] = useState(null);
  const [isReturning, setIsReturning] = useState(false);

  const handleRetryFetch = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  };

  // Fetch real sales from MySQL backend
  useEffect(() => {
    const controller = new AbortController();

    async function loadSales() {
      try {
        const response = await apiFetch(SALES_API_URL, {
          signal: controller.signal,
          cache: 'no-store',
        });
        let result = null;
        try {
          result = await response.json();
        } catch {
          // Non-JSON response handled below
        }

        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message || `Failed to load sales history (HTTP ${response.status})`
          );
        }

        const rows = Array.isArray(result.data) ? result.data : [];
        setTransactions(rows.map(mapBackendSale));
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server. Please make sure the server is running on ${API_BASE_URL} and try again.`
            : err.message || 'Unable to load sales history right now. Please try again.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadSales();
    return () => controller.abort();
  }, [reloadCount]);

  // Close autocomplete dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setIsSuggestionsOpen(false);
        setActiveSuggestionIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Summary metrics computed from active transactions & actual payment records
  const metrics = useMemo(() => {
    const activeSales = transactions.filter((t) => t.status !== 'Cancelled');
    const totalSales = activeSales.reduce((sum, t) => sum + t.totalPayable, 0);
    const totalTransactions = transactions.length;
    const paidCount = transactions.filter((t) => t.status === 'Paid').length;

    let cashSales = 0;
    let cashCount = 0;
    for (const t of activeSales) {
      const cashPayments = (t.payments || []).filter((p) => p.paymentMethod === 'cash');
      if (cashPayments.length > 0) {
        cashSales += cashPayments.reduce((sum, p) => sum + p.amount, 0);
        cashCount += cashPayments.length;
      } else if ((!t.payments || t.payments.length === 0) && t.paymentMethod === 'Cash') {
        cashSales += t.amountPaid;
        if (t.amountPaid > 0) cashCount += 1;
      }
    }

    const dueTxns = activeSales.filter((t) => t.dueAmount > 0);
    const bakiDueTotal = dueTxns.reduce((sum, t) => sum + t.dueAmount, 0);

    return {
      totalSales,
      totalTransactions,
      paidCount,
      cashSales,
      cashCount,
      bakiSales: bakiDueTotal,
      bakiCount: dueTxns.length,
      bakiDueTotal,
    };
  }, [transactions]);

  // Filtered transactions (live search combined with date, payment & status filters)
  const filteredTransactions = useMemo(() => {
    return transactions.filter((txn) => {
      const matchesSearch = matchesTransactionQuery(txn, searchQuery);
      const matchesDate = !dateFilter || txn.dateISO === dateFilter;
      const matchesPayment = paymentFilter === 'All' || txn.paymentMethod === paymentFilter;
      const matchesStatus = statusFilter === 'All' || txn.status === statusFilter;

      return matchesSearch && matchesDate && matchesPayment && matchesStatus;
    });
  }, [transactions, searchQuery, dateFilter, paymentFilter, statusFilter]);

  // Autocomplete suggestions synchronized with active filters
  const suggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return filteredTransactions.slice(0, MAX_SUGGESTIONS);
  }, [filteredTransactions, searchQuery]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(dateFilter) ||
    paymentFilter !== 'All' ||
    statusFilter !== 'All';

  const handleClearSearch = () => {
    setSearchQuery('');
    setIsSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
    searchInputRef.current?.focus();
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setDateFilter('');
    setPaymentFilter('All');
    setStatusFilter('All');
    setIsSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
  };

  const handleOpenDetails = (txn) => {
    setReprintTransaction(null);
    setPaymentSuccess(null);
    setDetailsTransaction(txn);
    apiFetch(`${RETURNS_API_URL}?sale_id=${txn.id}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        setInvoiceReturns(json?.success && Array.isArray(json.data) ? json.data : []);
      })
      .catch(() => setInvoiceReturns([]));
  };

  const handleOpenReturnModal = () => {
    if (!detailsTransaction) return;
    const prevMap = new Map();
    for (const ret of invoiceReturns) {
      for (const item of ret.items || []) {
        prevMap.set(item.sale_item_id, (prevMap.get(item.sale_item_id) || 0) + Number(item.quantity));
      }
    }
    setReturnItems(
      detailsTransaction.items.map((it) => {
        const returned = prevMap.get(it.id) || 0;
        return {
          sale_item_id: it.id,
          name: it.name,
          soldQty: it.qty,
          maxReturnable: Math.max(0, it.qty - returned),
          unitPrice: it.unitPrice,
          quantity: 0,
          item_condition: 'good',
        };
      })
    );
    setReturnMethod(detailsTransaction.dueAmount > 0 ? 'due_adjustment' : 'cash');
    setReturnReason('');
    setReturnError(null);
    setReturnModalOpen(true);
  };

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!detailsTransaction || isReturning) return;
    setReturnError(null);

    const selected = returnItems
      .filter((r) => Number(r.quantity) > 0)
      .map((r) => ({
        sale_item_id: r.sale_item_id,
        quantity: Number(r.quantity),
        item_condition: r.item_condition,
      }));
    if (selected.length === 0) {
      setReturnError('Enter a return quantity greater than 0 for at least one product.');
      return;
    }

    setIsReturning(true);
    try {
      const response = await apiFetch(RETURNS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sale_id: detailsTransaction.id,
          refund_method: returnMethod,
          reason: returnReason.trim() || null,
          items: selected,
          idempotency_key: `ret-${detailsTransaction.id}-${Date.now()}`,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setReturnError(result?.message || `Failed to process return (HTTP ${response.status})`);
        return;
      }

      setInvoiceReturns((prev) => [result.data, ...prev]);
      setPaymentSuccess(result.message || 'Return processed successfully.');
      setReturnModalOpen(false);
      setReloadCount((c) => c + 1);
    } catch (err) {
      setReturnError(err.message || 'Unable to process return right now.');
    } finally {
      setIsReturning(false);
    }
  };

  const handleOpenCollectPayment = () => {
    if (!detailsTransaction || detailsTransaction.dueAmount <= 0) return;
    setPaymentAmount(String(detailsTransaction.dueAmount));
    setPaymentMethodInput('cash');
    setPaymentReference('');
    setPaymentError(null);
    setPaymentSuccess(null);
    setPaymentModalOpen(true);
  };

  const handleCloseCollectPayment = () => {
    if (isCollectingPayment) return;
    setPaymentModalOpen(false);
    setPaymentError(null);
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!detailsTransaction || isCollectingPayment) return;

    setPaymentError(null);
    const amountNum = Number(paymentAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setPaymentError('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (amountNum > detailsTransaction.dueAmount) {
      setPaymentError(
        `Payment amount cannot exceed remaining due (${formatBDT(detailsTransaction.dueAmount)}).`
      );
      return;
    }

    setIsCollectingPayment(true);
    try {
      const response = await apiFetch(`${SALES_API_URL}/${detailsTransaction.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountNum,
          payment_method: paymentMethodInput,
          reference_number: paymentReference.trim() || null,
        }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        setPaymentError(
          result?.errors?.length
            ? `${result.message || 'Validation failed'}: ${result.errors.join(', ')}`
            : result?.message || `Failed to record payment (HTTP ${response.status})`
        );
        return;
      }

      const updatedSale = result.data?.sale;
      const recordedPayment = result.data?.payment;
      const updatedStatusKey = String(updatedSale?.status || 'partial').toLowerCase();
      const updatedTxn = {
        ...detailsTransaction,
        amountPaid: Number(updatedSale?.amount_paid ?? detailsTransaction.amountPaid + amountNum),
        dueAmount: Number(updatedSale?.due_amount ?? Math.max(0, detailsTransaction.dueAmount - amountNum)),
        status: STATUS_LABEL_MAP[updatedStatusKey] || detailsTransaction.status,
        payments: recordedPayment
          ? [
              ...(detailsTransaction.payments || []),
              {
                id: recordedPayment.id,
                amount: Number(recordedPayment.amount ?? amountNum),
                paymentMethod: String(recordedPayment.payment_method || paymentMethodInput).toLowerCase(),
                paymentType: String(recordedPayment.payment_type || 'customer_payment'),
                referenceNumber: recordedPayment.reference_number || null,
                paymentDate: recordedPayment.payment_date || new Date().toISOString(),
              },
            ]
          : detailsTransaction.payments || [],
      };

      setDetailsTransaction(updatedTxn);
      setTransactions((prev) =>
        prev.map((t) => (t.id === updatedTxn.id ? updatedTxn : t))
      );
      setPaymentModalOpen(false);
      setPaymentSuccess(result.message || `Payment of ${formatBDT(amountNum)} recorded.`);
      setReloadCount((count) => count + 1);
    } catch (err) {
      setPaymentError(
        err.message === 'Failed to fetch'
          ? `Could not reach the backend server at ${API_BASE_URL}.`
          : err.message || 'Unable to record payment right now.'
      );
    } finally {
      setIsCollectingPayment(false);
    }
  };

  const handleOpenReprint = (txn) => {
    setDetailsTransaction(null);
    setReprintTransaction(txn);
  };

  const handleSelectSuggestion = (txn) => {
    setIsSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
    handleOpenDetails(txn);
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);
    setIsSuggestionsOpen(value.trim().length > 0);
    setActiveSuggestionIndex(-1);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setIsSuggestionsOpen(false);
      setActiveSuggestionIndex(-1);
      return;
    }

    if (!searchQuery.trim()) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isSuggestionsOpen) {
        setIsSuggestionsOpen(true);
        setActiveSuggestionIndex(suggestions.length > 0 ? 0 : -1);
      } else if (suggestions.length > 0) {
        setActiveSuggestionIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isSuggestionsOpen && suggestions.length > 0) {
        setActiveSuggestionIndex((prev) =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
      }
    } else if (e.key === 'Enter') {
      if (isSuggestionsOpen && suggestions.length > 0) {
        e.preventDefault();
        const targetIndex = activeSuggestionIndex >= 0 ? activeSuggestionIndex : 0;
        const selected = suggestions[targetIndex];
        if (selected) {
          handleSelectSuggestion(selected);
        }
      }
    }
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto pos-page-container">
      {/* Main Interactive Sales Area (Hidden when printing receipt) */}
      <div className="no-print space-y-6">
        {/* 1. Page Header */}
        <PageHeader
          title={t('sales.title')}
          subtitle={t('sales.subtitle')}
          badge={t('common.liveData')}
          breadcrumbs={[{ label: t('sales.title') }]}
        >
          <Link
            to="/pos"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>{t('sales.newPosSale')}</span>
          </Link>
        </PageHeader>

        {/* 2. Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Sales"
            value={isLoading ? '—' : formatBDT(metrics.totalSales)}
            icon={Receipt}
            colorScheme="blue"
            trend={{
              value: isLoading ? 'Loading...' : `${metrics.paidCount} paid`,
              isPositive: true,
              label: 'active invoices',
            }}
            badge="Excl. Cancelled"
          />
          <StatCard
            title="Total Transactions"
            value={isLoading ? '—' : metrics.totalTransactions}
            icon={ShoppingBag}
            colorScheme="indigo"
            trend={{
              value: isLoading ? 'Loading...' : `${metrics.paidCount} Paid`,
              isPositive: true,
              label: `of ${metrics.totalTransactions} orders`,
            }}
            badge="All Channels"
          />
          <StatCard
            title="Cash Sales"
            value={isLoading ? '—' : formatBDT(metrics.cashSales)}
            icon={Banknote}
            colorScheme="emerald"
            trend={{
              value: isLoading ? 'Loading...' : `${metrics.cashCount} bills`,
              isPositive: true,
              label: 'counter cash',
            }}
            badge="Settled"
          />
          <StatCard
            title="Baki / Credit Sales"
            value={isLoading ? '—' : formatBDT(metrics.bakiSales)}
            icon={Wallet}
            colorScheme="amber"
            trend={{
              value: isLoading ? 'Loading...' : formatBDT(metrics.bakiDueTotal),
              isPositive: false,
              label: 'due outstanding',
            }}
            badge={`${metrics.bakiCount} Credit`}
          />
        </div>

        {/* 3. Filter & Search Toolbar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            {/* Search by Invoice ID, Customer, Phone, Product, or Transaction ID */}
            <div ref={searchContainerRef} className="relative sm:col-span-2 lg:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => {
                  if (searchQuery.trim().length > 0) {
                    setIsSuggestionsOpen(true);
                  }
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search invoice, customer, phone, or product..."
                aria-label="Search transactions"
                aria-autocomplete="list"
                aria-expanded={isSuggestionsOpen && searchQuery.trim().length > 0}
                aria-controls="sales-search-suggestions"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  title="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Autocomplete Suggestions Dropdown */}
              {isSuggestionsOpen && searchQuery.trim().length > 0 && (
                <div
                  id="sales-search-suggestions"
                  role="listbox"
                  aria-label="Matching transactions"
                  className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 overflow-hidden"
                >
                  {suggestions.length === 0 ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs font-semibold text-slate-700">
                        No transactions found for &ldquo;{searchQuery.trim()}&rdquo;
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Try another invoice ID, customer name, phone number, or product name.
                      </p>
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Clear Search</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>
                          Matching Transactions ({filteredTransactions.length})
                        </span>
                        <span className="hidden sm:inline font-medium normal-case text-slate-400">
                          ↑↓ Navigate • Enter Open
                        </span>
                      </div>

                      <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {suggestions.map((txn, idx) => {
                          const isActive = idx === activeSuggestionIndex;
                          const matchedProduct = getMatchedProductName(txn, searchQuery);

                          return (
                            <li
                              key={txn.invoiceId}
                              role="option"
                              aria-selected={isActive}
                            >
                              <button
                                type="button"
                                onMouseEnter={() => setActiveSuggestionIndex(idx)}
                                onMouseDown={(e) => {
                                  // Prevent blur before click registers
                                  e.preventDefault();
                                  handleSelectSuggestion(txn);
                                }}
                                className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                                  isActive ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono text-xs font-bold text-blue-600 shrink-0">
                                      {txn.invoiceId}
                                    </span>
                                    <StatusBadge status={txn.status} />
                                  </div>
                                  <span className="font-mono text-xs font-bold text-slate-900 shrink-0">
                                    {formatBDT(txn.totalPayable)}
                                  </span>
                                </div>

                                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                                  <span className="truncate font-medium text-slate-800">
                                    {txn.customer?.name || 'Walk-in Customer'}
                                    {txn.customer?.phone && txn.customer.phone !== 'N/A'
                                      ? ` • ${txn.customer.phone}`
                                      : ''}
                                  </span>
                                  <span className="shrink-0 text-[10px] text-slate-400">
                                    {txn.paymentMethod} • {txn.dateDisplay}
                                  </span>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-mono">
                                  <span className="text-emerald-700">
                                    Paid: {formatBDT(txn.amountPaid)}
                                  </span>
                                  <span className={txn.dueAmount > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'}>
                                    Due: {formatBDT(txn.dueAmount)}
                                  </span>
                                  <span className="text-slate-400 font-sans">
                                    • {(txn.payments || []).length} {(txn.payments || []).length === 1 ? 'payment' : 'payments'}
                                  </span>
                                </div>

                                {matchedProduct && (
                                  <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-blue-50/70 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 max-w-full">
                                    <Package className="h-3 w-3 shrink-0" />
                                    <span className="truncate">Item: {matchedProduct}</span>
                                  </div>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>

                      {filteredTransactions.length > MAX_SUGGESTIONS && (
                        <div className="border-t border-slate-100 bg-slate-50/60 px-3.5 py-1.5 text-[10px] text-slate-500 text-center">
                          Showing top {MAX_SUGGESTIONS} of {filteredTransactions.length} matches — all results are listed below.
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Date Filter */}
            <div className="relative lg:col-span-3">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 py-2.5 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
              />
            </div>

            {/* Payment Method Filter */}
            <div className="lg:col-span-2">
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                aria-label="Filter by payment method"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method === 'All' ? 'All Payments' : method}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="lg:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by transaction status"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs sm:text-sm text-slate-700 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer"
              >
                {TRANSACTION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status === 'All' ? 'All Statuses' : status}
                  </option>
                ))}
              </select>
            </div>

            {/* Clear Filters Button */}
            <div className="lg:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
                title="Clear all filters"
                className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="lg:hidden xl:inline">Clear</span>
              </button>
            </div>
          </div>

          {/* Filter Results Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span>
              {isLoading ? (
                'Loading sales history...'
              ) : error ? (
                'Unable to load sales history'
              ) : (
                <>
                  Showing <strong className="text-slate-800">{filteredTransactions.length}</strong> of{' '}
                  <strong className="text-slate-800">{transactions.length}</strong> transactions
                </>
              )}
            </span>
            <span className="text-[11px] text-slate-400">
              Live data synced with MySQL backend
            </span>
          </div>
        </div>

        {/* 4. Transactions Table (Desktop/Tablet) & Card List (Mobile) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Loading sales history...</h3>
              <p className="text-xs text-slate-500">
                Fetching recorded POS transactions from the database.
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center space-y-2 max-w-md mx-auto">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Unable to load sales history</h3>
              <p className="text-xs text-slate-500">{error}</p>
              <button
                type="button"
                onClick={handleRetryFetch}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-3">
                <Receipt className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No sales recorded yet</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Completed POS checkouts will appear here automatically.
              </p>
              <Link
                to="/pos"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>Open POS Terminal</span>
              </Link>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-3">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No transactions found</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                {searchQuery.trim()
                  ? `No transactions matched "${searchQuery.trim()}" with your current filters.`
                  : 'Try adjusting your search query, date filter, payment method, or status filter.'}
              </p>
              {hasActiveFilters && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Clear Search</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-4">Invoice ID</th>
                      <th className="py-3.5 px-4">Date &amp; Time</th>
                      <th className="py-3.5 px-4">Customer</th>
                      <th className="py-3.5 px-4">Items</th>
                      <th className="py-3.5 px-4 text-right">Total Amount</th>
                      <th className="py-3.5 px-4">Payment Method</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredTransactions.map((txn) => (
                      <tr
                        key={txn.invoiceId}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(txn)}
                            className="font-mono text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                          >
                            {txn.invoiceId}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-800">
                            {txn.dateDisplay}
                          </div>
                          <div className="text-[11px] text-slate-400">{txn.timeDisplay}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-xs font-semibold text-slate-900">
                            {txn.customer.name}
                          </div>
                          <div className="text-[11px] text-slate-400">{txn.customer.phone}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            <span>{txn.totalItemsCount} pcs</span>
                            <span className="text-slate-400">({txn.items.length} SKU)</span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate max-w-[170px] mt-0.5">
                            {txn.items[0]?.name}
                            {txn.items.length > 1 ? ` +${txn.items.length - 1} more` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                            {formatBDT(txn.totalPayable)}
                          </div>
                          {txn.dueAmount > 0 && (
                            <div className="text-[10px] font-semibold text-amber-600">
                              Due: {formatBDT(txn.dueAmount)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <PaymentMethodBadge method={txn.paymentMethod} />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={txn.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(txn)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 transition-colors cursor-pointer"
                              title="View transaction details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Details</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenReprint(txn)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                              title="Reprint customer receipt"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Reprint</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Responsive Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredTransactions.map((txn) => (
                  <div key={txn.invoiceId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(txn)}
                          className="font-mono text-xs font-bold text-blue-600 hover:underline"
                        >
                          {txn.invoiceId}
                        </button>
                        <p className="text-[11px] text-slate-400 mt-0.5">{txn.fullDateTime}</p>
                      </div>
                      <StatusBadge status={txn.status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{txn.customer.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {txn.totalItemsCount} items • {txn.customer.phone}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-slate-900">
                          {formatBDT(txn.totalPayable)}
                        </p>
                        {txn.dueAmount > 0 && (
                          <p className="text-[10px] font-semibold text-amber-600">
                            Due: {formatBDT(txn.dueAmount)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <PaymentMethodBadge method={txn.paymentMethod} />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(txn)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenReprint(txn)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Reprint</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 5. Transaction Details Modal */}
      {detailsTransaction && (
        <Modal
          isOpen={Boolean(detailsTransaction)}
          onClose={() => setDetailsTransaction(null)}
          title={`Invoice ${detailsTransaction.invoiceId}`}
          subtitle={`Recorded on ${detailsTransaction.fullDateTime}`}
          size="lg"
          footer={
            <>
              <button
                type="button"
                onClick={() => setDetailsTransaction(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Close
              </button>
              {detailsTransaction.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={handleOpenReturnModal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Return / Refund</span>
                </button>
              )}
              {detailsTransaction.dueAmount > 0 && detailsTransaction.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={handleOpenCollectPayment}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Wallet className="h-4 w-4" />
                  <span>Collect Payment</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleOpenReprint(detailsTransaction)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Reprint Receipt</span>
              </button>
            </>
          }
        >
          <div className="space-y-5 no-print">
            {paymentSuccess && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 flex items-center justify-between gap-2">
                <span>{paymentSuccess}</span>
                <button
                  type="button"
                  onClick={() => setPaymentSuccess(null)}
                  className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
                  aria-label="Dismiss payment success"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {/* Invoice & Customer Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Invoice Info Card */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Invoice Details
                  </span>
                  <StatusBadge status={detailsTransaction.status} />
                </div>
                <div className="space-y-1 text-xs">
                  <p className="font-mono font-bold text-slate-900">
                    {detailsTransaction.invoiceId}
                  </p>
                  <p className="flex items-center gap-1.5 text-slate-600">
                    <Store className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{detailsTransaction.outlet}</span>
                  </p>
                  <p className="text-slate-500">Cashier: {detailsTransaction.cashier}</p>
                </div>
              </div>

              {/* Customer Info Card */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Customer Information
                </span>
                <div className="space-y-1 text-xs">
                  <p className="flex items-center gap-1.5 font-bold text-slate-900">
                    <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{detailsTransaction.customer.name}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-slate-600">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{detailsTransaction.customer.phone}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{detailsTransaction.customer.address}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Purchased Products Table */}
            <div className="rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200/80 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Purchased Products</span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {detailsTransaction.totalItemsCount} items total
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-4 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailsTransaction.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="font-mono text-[10px] text-slate-400">{item.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-slate-700">
                          {item.qty}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                          {formatBDT(item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                          {formatBDT(item.unitPrice * item.qty)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial & Payment Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Payment Summary */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5 text-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Payment Summary
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <PaymentMethodBadge method={detailsTransaction.paymentMethod} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatBDT(detailsTransaction.amountPaid)}
                  </span>
                </div>
                {detailsTransaction.dueAmount > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                    <span className="font-semibold text-amber-700">Remaining Due (Baki)</span>
                    <span className="font-mono font-bold text-amber-700">
                      {formatBDT(detailsTransaction.dueAmount)}
                    </span>
                  </div>
                )}
              </div>

              {/* Totals Summary */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-medium">
                    {formatBDT(detailsTransaction.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>
                    Discount
                    {detailsTransaction.discountPercent > 0
                      ? ` (${detailsTransaction.discountPercent}%)`
                      : ''}
                  </span>
                  <span className="font-mono font-medium">
                    -{formatBDT(detailsTransaction.discountAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>VAT (5%)</span>
                  <span className="font-mono font-medium">
                    {formatBDT(detailsTransaction.taxAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Net Total</span>
                  <span className="font-mono">{formatBDT(detailsTransaction.totalPayable)}</span>
                </div>
              </div>
            </div>

            {/* Complete Payment History */}
            <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Payment History ({(detailsTransaction.payments || []).length})
                </h4>
                <StatusBadge status={detailsTransaction.status} />
              </div>

              {(detailsTransaction.payments || []).length === 0 ? (
                <p className="px-4 py-4 text-xs text-slate-500 text-center">
                  No payments recorded yet for this invoice.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(detailsTransaction.payments || []).map((payment, idx) => {
                    const pDate = payment.paymentDate ? new Date(payment.paymentDate) : null;
                    const formattedPaymentDate =
                      pDate && !Number.isNaN(pDate.getTime())
                        ? new Intl.DateTimeFormat('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          }).format(pDate)
                        : '—';
                    const methodLabel =
                      PAYMENT_LABEL_MAP[payment.paymentMethod] ||
                      String(payment.paymentMethod || '—').toUpperCase();
                    const typeLabel = String(payment.paymentType || 'customer_payment')
                      .replace(/_/g, ' ')
                      .replace(/\b\w/g, (ch) => ch.toUpperCase());

                    return (
                      <div
                        key={payment.id ?? idx}
                        className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <PaymentMethodBadge method={methodLabel} />
                            <span className="font-semibold text-slate-800">{typeLabel}</span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {formattedPaymentDate}
                            {payment.referenceNumber ? ` • Ref: ${payment.referenceNumber}` : ''}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 shrink-0">
                          +{formatBDT(payment.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Running Payment Summary */}
              <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <p className="text-slate-500">Original Total Bill</p>
                  <p className="font-mono font-bold text-slate-900">
                    {formatBDT(detailsTransaction.totalPayable)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Total Amount Paid</p>
                  <p className="font-mono font-bold text-emerald-700">
                    {formatBDT(detailsTransaction.amountPaid)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Remaining Due</p>
                  <p
                    className={`font-mono font-bold ${
                      detailsTransaction.dueAmount > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatBDT(detailsTransaction.dueAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Payment Status</p>
                  <p className="font-bold text-slate-800">{detailsTransaction.status}</p>
                </div>
              </div>
            </div>

            {/* Return & Refund History */}
            {invoiceReturns.length > 0 && (
              <div className="rounded-xl border border-amber-200/80 bg-white overflow-hidden">
                <div className="border-b border-amber-100 bg-amber-50/70 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                  Returns & Refunds ({invoiceReturns.length})
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {invoiceReturns.map((ret) => (
                    <div key={ret.id} className="px-4 py-2.5 space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span className="font-mono text-amber-700">{ret.return_number}</span>
                        <span className="font-mono text-slate-900">
                          Refund: {formatBDT(ret.refund_amount)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Method: {String(ret.refund_method || '').replace('_', ' ').toUpperCase()}
                        {ret.reason ? ` • Reason: ${ret.reason}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* 6. Reprint Receipt Modal (Uses Existing POS Print System) */}
      {reprintTransaction && (
        <Modal
          isOpen={Boolean(reprintTransaction)}
          onClose={() => setReprintTransaction(null)}
          title="Reprint Customer Receipt"
          subtitle={`Thermal / A4 ready copy for ${reprintTransaction.invoiceId}`}
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setReprintTransaction(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
            </>
          }
        >
          {/* Dedicated POS Thermal Receipt Container */}
          <div
            id="pos-receipt-print"
            className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs space-y-3 pos-receipt-print"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h4 className="font-bold text-sm text-slate-900">KenaBecha Super Store</h4>
              <p className="text-[10px] text-slate-500">{reprintTransaction.outlet}</p>
              <p className="text-[10px] text-slate-500">BIN: 00234199-0102 • VAT Reg.</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mt-1">
                {reprintTransaction.paymentMethod === 'Baki'
                  ? 'Baki / Credit Receipt'
                  : '*** Duplicate Receipt Copy ***'}
              </p>
              <p className="text-[11px] text-slate-700 font-bold mt-1">
                Invoice #{reprintTransaction.invoiceId}
              </p>
              <p className="text-[10px] text-slate-400">{reprintTransaction.fullDateTime}</p>
            </div>

            <div className="text-[11px] text-slate-600 space-y-0.5">
              <p>Customer: {reprintTransaction.customer.name}</p>
              {reprintTransaction.customer.phone !== 'N/A' && (
                <p>Phone: {reprintTransaction.customer.phone}</p>
              )}
              <p>
                Payment:{' '}
                {reprintTransaction.paymentMethod === 'Baki'
                  ? 'BAKI / CREDIT'
                  : reprintTransaction.paymentMethod.toUpperCase()}
              </p>
              {reprintTransaction.payments?.[0]?.paymentMethod &&
                reprintTransaction.paymentMethod === 'Baki' && (
                  <p>
                    Initial Paid Via:{' '}
                    {reprintTransaction.payments[0].paymentMethod.toUpperCase()}
                  </p>
                )}
              <p className="font-bold text-slate-800">
                Status:{' '}
                {reprintTransaction.dueAmount <= 0
                  ? 'PAID'
                  : reprintTransaction.amountPaid > 0
                  ? 'PARTIALLY PAID'
                  : 'UNPAID'}
              </p>
            </div>

            {/* Itemized Table */}
            <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1.5">
              {reprintTransaction.items.map((it) => (
                <div key={it.id} className="flex justify-between text-[11px] gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate receipt-item-name font-medium text-slate-800">
                      {it.name}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {it.sku ? `${it.sku} • ` : ''}
                      {it.qty} × {formatBDT(it.unitPrice)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-slate-900">
                    {formatBDT(it.unitPrice * it.qty)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal:</span>
                <span>{formatBDT(reprintTransaction.subtotal)}</span>
              </div>
              {reprintTransaction.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount ({reprintTransaction.discountPercent}%):</span>
                  <span>-{formatBDT(reprintTransaction.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>VAT (5%):</span>
                <span>{formatBDT(reprintTransaction.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-300 pt-1">
                <span>Total Bill:</span>
                <span>{formatBDT(reprintTransaction.totalPayable)}</span>
              </div>
              <div className="flex justify-between text-slate-700 pt-0.5">
                <span>Paid Amount:</span>
                <span>{formatBDT(reprintTransaction.amountPaid)}</span>
              </div>
              <div
                className={`flex justify-between font-bold ${
                  reprintTransaction.dueAmount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                <span>Remaining Due:</span>
                <span>{formatBDT(reprintTransaction.dueAmount)}</span>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-300">
              <p>Thank you for shopping at KenaBecha!</p>
              <p>Software Powered by KenaBecha POS</p>
            </div>
          </div>
        </Modal>
      )}

      {/* 7. Collect Due Payment Modal */}
      {paymentModalOpen && detailsTransaction && (
        <Modal
          isOpen={paymentModalOpen}
          onClose={handleCloseCollectPayment}
          title="Collect Due Payment"
          subtitle={`Invoice ${detailsTransaction.invoiceId} • Remaining Due: ${formatBDT(detailsTransaction.dueAmount)}`}
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={handleCloseCollectPayment}
                disabled={isCollectingPayment}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="collect-payment-form"
                disabled={isCollectingPayment}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isCollectingPayment && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isCollectingPayment ? 'Saving...' : 'Record Payment'}</span>
              </button>
            </>
          }
        >
          <form id="collect-payment-form" onSubmit={handleSubmitPayment} className="space-y-4">
            {paymentError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{paymentError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Amount (৳)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={detailsTransaction.dueAmount}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethodInput}
                onChange={(e) => setPaymentMethodInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference Number (Optional)
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                maxLength={100}
                placeholder="e.g. bKash TrxID or receipt ref"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* 8. Sales Return & Refund Modal */}
      {returnModalOpen && detailsTransaction && (
        <Modal
          isOpen={returnModalOpen}
          onClose={() => !isReturning && setReturnModalOpen(false)}
          title="Process Sales Return"
          subtitle={`Invoice ${detailsTransaction.invoiceId}`}
          size="md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                disabled={isReturning}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="sales-return-form"
                disabled={isReturning}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
              >
                {isReturning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isReturning ? 'Processing...' : 'Confirm Return'}</span>
              </button>
            </>
          }
        >
          <form id="sales-return-form" onSubmit={handleSubmitReturn} className="space-y-3 text-xs">
            {returnError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {returnError}
              </div>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {returnItems.map((row, idx) => (
                <div key={row.sale_item_id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{row.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Sold: {row.soldQty} • Returnable: {row.maxReturnable} • {formatBDT(row.unitPrice)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="0"
                      max={row.maxReturnable}
                      value={row.quantity}
                      disabled={row.maxReturnable === 0}
                      onChange={(e) => {
                        const val = e.target.value;
                        setReturnItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, quantity: val } : it))
                        );
                      }}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 font-mono"
                    />
                    <select
                      value={row.item_condition}
                      disabled={row.maxReturnable === 0}
                      onChange={(e) => {
                        const val = e.target.value;
                        setReturnItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, item_condition: val } : it))
                        );
                      }}
                      className="rounded-lg border border-slate-200 px-2 py-1"
                    >
                      <option value="good">Good (Restock)</option>
                      <option value="damaged">Damaged</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Refund Method</label>
              <select
                value={returnMethod}
                onChange={(e) => setReturnMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
                <option value="due_adjustment">Customer Due Adjustment</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason (Optional)</label>
              <input
                type="text"
                maxLength={500}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="e.g. Expired item, wrong size, damaged packaging"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
