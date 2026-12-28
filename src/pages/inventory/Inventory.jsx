import { apiFetch } from '../../services/apiClient';
import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Warehouse,
  Boxes,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  X,
  RotateCcw,
  RefreshCw,
  Loader2,
  Package,
  Plus,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;
const MOVEMENTS_API_URL = `${API_BASE_URL}/api/inventory/movements`;
const ADJUSTMENTS_API_URL = `${API_BASE_URL}/api/inventory/adjustments`;

const VALID_ADJUSTMENT_TYPES = ['Inward', 'Damaged', 'Correction'];

/**
 * Map a product record returned by GET /api/products
 * into the frontend inventory format.
 */
function mapBackendProduct(item) {
  return {
    id: item.id,
    name: item.name ?? '',
    sku: item.sku ?? '',
    unit: item.unit || 'pcs',
    costPrice: Number(item.cost_price ?? 0),
    sellingPrice: Number(item.selling_price ?? 0),
    stock: Number(item.stock_quantity ?? 0),
    minStock: Number(item.min_stock_level ?? 0),
  };
}

/**
 * Map backend movement_type / reference_type into a clear UI badge label.
 */
function formatMovementType(movementType, referenceType) {
  const ref = String(referenceType || '').toLowerCase();
  const type = String(movementType || '').toLowerCase();

  if (ref === 'inward' || type === 'purchase') return 'Inward';
  if (ref === 'damaged') return 'Damaged';
  if (ref === 'correction') return 'Correction';
  if (type === 'sale') return 'Sale';
  if (type === 'return') return 'Return';
  return 'Adjustment';
}

/**
 * Format an ISO/MySQL timestamp into a readable display string.
 */
function formatMovementDate(rawDate) {
  if (!rawDate) return '—';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Map a stock movement row returned by GET /api/inventory/movements
 * into the frontend Stock Movement History table format.
 */
function mapBackendMovement(item) {
  const qty = Number(item.quantity ?? 0);
  const formattedQty = qty > 0 ? `+${qty}` : String(qty);

  return {
    id: `SM-${item.id}`,
    rawId: item.id,
    date: formatMovementDate(item.movement_date),
    sku: item.product_sku ?? '',
    product: item.product_name ?? 'Unknown Product',
    unit: item.product_unit || 'pcs',
    type: formatMovementType(item.movement_type, item.reference_type),
    quantity: formattedQty,
    reason: item.note || 'Manual Inventory Adjustment',
    staff: item.user_name || 'System Admin',
  };
}

/**
 * Fetch both active products and stock movement history from the backend.
 */
async function fetchInventorySnapshot(signal) {
  const [productsRes, movementsRes] = await Promise.all([
    apiFetch(PRODUCTS_API_URL, { signal }),
    apiFetch(MOVEMENTS_API_URL, { signal }),
  ]);

  let productsResult = null;
  let movementsResult = null;

  try {
    productsResult = await productsRes.json();
  } catch {
    // Non-JSON response handled below
  }

  try {
    movementsResult = await movementsRes.json();
  } catch {
    // Non-JSON response handled below
  }

  if (!productsRes.ok || !productsResult?.success) {
    throw new Error(
      productsResult?.message ||
        `Failed to load products (HTTP ${productsRes.status})`
    );
  }

  if (!movementsRes.ok || !movementsResult?.success) {
    throw new Error(
      movementsResult?.message ||
        `Failed to load stock movements (HTTP ${movementsRes.status})`
    );
  }

  return {
    products: Array.isArray(productsResult.data)
      ? productsResult.data.map(mapBackendProduct)
      : [],
    movements: Array.isArray(movementsResult.data)
      ? movementsResult.data.map(mapBackendMovement)
      : [],
  };
}

/**
 * Format an API error response into a clear user-facing message.
 */
function formatApiError(result, status, fallbackMessage) {
  if (Array.isArray(result?.errors) && result.errors.length > 0) {
    return `${result.message || 'Validation failed'}: ${result.errors.join(', ')}`;
  }
  if (result?.message) {
    return result.message;
  }
  return `${fallbackMessage} (HTTP ${status})`;
}

/**
 * Validate Stock Adjustment form inputs before calling POST /api/inventory/adjustments.
 */
function validateAdjustmentForm(form) {
  if (!form.productId) {
    return 'Please select an active product.';
  }
  if (!VALID_ADJUSTMENT_TYPES.includes(form.type)) {
    return 'Please choose a valid movement type (Inward, Damaged, or Correction).';
  }
  if (
    form.type === 'Correction' &&
    form.direction !== 'increase' &&
    form.direction !== 'decrease'
  ) {
    return 'Please choose whether the correction should increase or decrease stock.';
  }

  const trimmedQty = String(form.quantity).trim();
  const parsedQty = Number(trimmedQty);
  if (trimmedQty === '' || !Number.isInteger(parsedQty) || parsedQty <= 0) {
    return 'Please enter a valid positive whole number for quantity.';
  }

  return null;
}

export default function Inventory() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Page-level success / warning feedback banner
  const [feedback, setFeedback] = useState(null);

  // Stock Adjustment modal & submission states
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentError, setAdjustmentError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [adjustmentData, setAdjustmentData] = useState({
    productId: '',
    type: 'Inward', // 'Inward' | 'Damaged' | 'Correction'
    direction: 'increase', // 'increase' | 'decrease' (used for Correction)
    quantity: '',
    note: '',
  });

  const handleRetryFetch = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  };

  // Fetch live active products and stock movement history from Express + MySQL
  useEffect(() => {
    const controller = new AbortController();

    async function loadInventoryData() {
      try {
        const snapshot = await fetchInventorySnapshot(controller.signal);
        setProducts(snapshot.products);
        setMovements(snapshot.movements);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server. Please make sure the server is running on ${API_BASE_URL} and try again.`
            : err.message || 'Unable to load inventory data right now. Please try again.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadInventoryData();
    return () => controller.abort();
  }, [reloadCount]);

  // Calculate live metrics from fetched active products
  const totalStockUnits = useMemo(
    () => products.reduce((acc, p) => acc + p.stock, 0),
    [products]
  );
  const totalValuation = useMemo(
    () => products.reduce((acc, p) => acc + p.costPrice * p.stock, 0),
    [products]
  );
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock === 0).length,
    [products]
  );

  const handleOpenAdjustmentModal = () => {
    setAdjustmentError(null);
    setAdjustmentData({
      productId: products[0]?.id ? String(products[0].id) : '',
      type: 'Inward',
      direction: 'increase',
      quantity: '',
      note: '',
    });
    setIsAdjustmentModalOpen(true);
  };

  const handleCloseAdjustmentModal = () => {
    if (isSubmitting) return;
    setIsAdjustmentModalOpen(false);
    setAdjustmentError(null);
  };

  // Submit stock adjustment to POST /api/inventory/adjustments and refresh live data
  const handleSaveAdjustment = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setAdjustmentError(null);

    const validationError = validateAdjustmentForm(adjustmentData);
    if (validationError) {
      setAdjustmentError(validationError);
      return;
    }

    const payload = {
      product_id: Number(adjustmentData.productId),
      type: adjustmentData.type,
      quantity: Number(adjustmentData.quantity),
    };

    if (adjustmentData.type === 'Correction') {
      payload.direction = adjustmentData.direction;
    }

    if (adjustmentData.note.trim() !== '') {
      payload.note = adjustmentData.note.trim();
    }

    setIsSubmitting(true);
    try {
      const response = await apiFetch(ADJUSTMENTS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let result = null;
      try {
        result = await response.json();
      } catch {
        // Non-JSON response handled below
      }

      if (!response.ok || !result?.success) {
        setAdjustmentError(
          formatApiError(result, response.status, 'Failed to apply stock adjustment')
        );
        return;
      }

      const updatedProductInfo = result.data?.product;
      const createdMovementInfo = result.data?.movement;

      // Refresh both products and movement history from the live backend
      let refreshFailed = false;
      try {
        const snapshot = await fetchInventorySnapshot();
        setProducts(snapshot.products);
        setMovements(snapshot.movements);
        setError(null);
      } catch {
        refreshFailed = true;
        // Fallback: apply returned server data locally so UI stays accurate
        if (updatedProductInfo) {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === updatedProductInfo.id
                ? { ...p, stock: Number(updatedProductInfo.stock_quantity) }
                : p
            )
          );
        }
        if (createdMovementInfo) {
          setMovements((prev) => [mapBackendMovement(createdMovementInfo), ...prev]);
        }
      }

      setIsAdjustmentModalOpen(false);
      setAdjustmentError(null);
      setAdjustmentData({
        productId: products[0]?.id ? String(products[0].id) : '',
        type: 'Inward',
        direction: 'increase',
        quantity: '',
        note: '',
      });

      const summaryText = updatedProductInfo
        ? `Stock updated for "${updatedProductInfo.name}" (${updatedProductInfo.previous_stock} → ${updatedProductInfo.stock_quantity} ${updatedProductInfo.unit || 'pcs'}).`
        : 'Stock adjustment recorded successfully.';

      setFeedback(
        refreshFailed
          ? `${summaryText} Live list refresh failed — click Try Again if needed.`
          : summaryText
      );
    } catch (err) {
      setAdjustmentError(
        err.message === 'Failed to fetch'
          ? `Could not connect to the backend server at ${API_BASE_URL}. Please try again.`
          : err.message || 'Unable to apply stock adjustment right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title={t('inventory.title')}
        subtitle={t('inventory.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('nav.inventory') }]}
      >
        <button
          type="button"
          onClick={handleOpenAdjustmentModal}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Stock Adjustment</span>
        </button>
      </PageHeader>

      {/* Success Feedback Banner */}
      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="font-medium">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-100 transition-colors cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 2. Inventory Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Stock Units"
          value={isLoading ? '—' : totalStockUnits.toLocaleString()}
          icon={Boxes}
          colorScheme="blue"
          trend={{
            value: isLoading ? 'Loading...' : `${products.length} SKUs`,
            isPositive: true,
            label: 'in catalog',
          }}
          badge="Units"
        />

        <StatCard
          title="Stock Valuation"
          value={isLoading ? '—' : `৳${totalValuation.toLocaleString()}`}
          icon={Warehouse}
          colorScheme="emerald"
          trend={{
            value: 'Cost Basis',
            isPositive: true,
            label: 'total inventory asset',
          }}
          badge="Asset"
        />

        <StatCard
          title="Low Stock Items"
          value={isLoading ? '—' : lowStockCount}
          icon={AlertTriangle}
          colorScheme="amber"
          trend={{
            value: 'Reorder required',
            isPositive: false,
            label: 'needs inward PO',
          }}
          badge="Warning"
        />

        <StatCard
          title="Out of Stock"
          value={isLoading ? '—' : outOfStockCount}
          icon={RotateCcw}
          colorScheme="rose"
          trend={{
            value: 'Zero balance',
            isPositive: false,
            label: 'unfulfillable',
          }}
          badge="Critical"
        />
      </div>

      {/* 3. Filtered Products Section (shown when navigated with ?filter=low-stock or ?filter=out-of-stock) */}
      {(() => {
        const activeFilter = searchParams.get('filter');
        if (activeFilter !== 'low-stock' && activeFilter !== 'out-of-stock') {
          return null;
        }
        const isOut = activeFilter === 'out-of-stock';
        const filtered = products.filter((p) => {
          const qty = Number(p.stock ?? 0);
          const min = Number(p.minStock ?? 0);
          return isOut ? qty <= 0 : qty > 0 && qty <= min;
        });

        return (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-slate-900">
                  {isOut ? 'Out of Stock Products' : 'Low Stock Products'}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                    isOut
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {isLoading ? '—' : `${filtered.length} ${filtered.length === 1 ? 'Product' : 'Products'}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start sm:self-auto cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear Filter</span>
              </button>
            </div>
            {isLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>Loading filtered products...</span>
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {isOut
                  ? 'No out-of-stock products found.'
                  : 'No low-stock products found.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs font-mono text-slate-500">{p.sku}</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <span className="font-bold text-slate-900">
                        Stock: {p.stock} {p.unit}
                      </span>
                      <span className="text-slate-500">Min: {p.minStock}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* 4. Main Section: Stock Movement History Log */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Stock Movement History
            </h2>
            <p className="text-xs text-slate-500">
              Real-time audit log of all inward shipments, POS sales, and damage adjustments.
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 self-start sm:self-auto">
            {isLoading ? 'Loading...' : `${movements.length} Records`}
          </span>
        </div>

        {/* Responsive Movements Table */}
        <div className="-mx-5 px-5 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                <th className="py-3 pl-3">Log ID</th>
                <th className="py-3">Timestamp</th>
                <th className="py-3">Product & SKU</th>
                <th className="py-3 text-center">Type</th>
                <th className="py-3 text-center">Change Qty</th>
                <th className="py-3">Reason / Reference</th>
                <th className="py-3 pr-3 text-right">Authorized By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        Loading inventory data...
                      </p>
                      <p className="text-xs text-slate-500">
                        Fetching active products and stock movement history from the database.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2 max-w-md mx-auto">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                        <AlertCircle className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        Unable to load inventory data
                      </p>
                      <p className="text-xs text-slate-500">{error}</p>
                      <button
                        type="button"
                        onClick={handleRetryFetch}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Try Again</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : movements.length > 0 ? (
                movements.map((m) => {
                  const isInward = m.type === 'Inward' || m.type === 'Return';
                  const isDamaged = m.type === 'Damaged';

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-3 font-mono text-xs font-semibold text-slate-800">
                        {m.id}
                      </td>
                      <td className="py-3.5 text-xs text-slate-500">{m.date}</td>
                      <td className="py-3.5">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {m.product}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {m.sku}
                          {m.unit ? ` · ${m.unit}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                            isInward
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isDamaged
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {m.type}
                        </span>
                      </td>
                      <td className="py-3.5 text-center font-mono font-bold">
                        <span
                          className={
                            m.quantity.startsWith('+')
                              ? 'text-emerald-600'
                              : 'text-slate-800'
                          }
                        >
                          {m.quantity}
                        </span>
                      </td>
                      <td className="py-3.5 text-xs text-slate-600">{m.reason}</td>
                      <td className="py-3.5 pr-3 text-right text-xs font-medium text-slate-700">
                        {m.staff}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2 max-w-md mx-auto">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Package className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        {products.length === 0
                          ? 'No products or stock movements yet'
                          : 'No stock movements recorded yet'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {products.length === 0
                          ? 'Your database currently has no active products. Add products first to track stock levels and movement history.'
                          : 'Inward restocks, sales, and manual stock adjustments will appear here once recorded.'}
                      </p>
                      {products.length > 0 && (
                        <button
                          type="button"
                          onClick={handleOpenAdjustmentModal}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Stock Adjustment</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={isAdjustmentModalOpen}
        onClose={handleCloseAdjustmentModal}
        title="Manual Stock Adjustment"
        subtitle="Log inward purchase batches, damaged stock write-offs, or audit count changes."
        footer={
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCloseAdjustmentModal}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="stock-adjustment-form"
              disabled={isSubmitting || products.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Applying...' : 'Apply Adjustment'}</span>
            </button>
          </>
        }
      >
        <form id="stock-adjustment-form" onSubmit={handleSaveAdjustment} className="space-y-4">
          {adjustmentError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <p className="leading-relaxed">{adjustmentError}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Product SKU *
            </label>
            <select
              disabled={isSubmitting || products.length === 0}
              value={adjustmentData.productId}
              onChange={(e) => {
                setAdjustmentError(null);
                setAdjustmentData({ ...adjustmentData, productId: e.target.value });
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400"
            >
              {products.length === 0 ? (
                <option value="">No active products available</option>
              ) : (
                products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} ({p.sku}) — Available: {p.stock} {p.unit}
                  </option>
                ))
              )}
            </select>
            {products.length === 0 && (
              <p className="mt-1 text-[11px] text-slate-400">
                Add products in Product Management before logging a stock adjustment.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Movement Type *
              </label>
              <select
                disabled={isSubmitting}
                value={adjustmentData.type}
                onChange={(e) => {
                  setAdjustmentError(null);
                  setAdjustmentData({ ...adjustmentData, type: e.target.value });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              >
                <option value="Inward">Inward Restock (+)</option>
                <option value="Damaged">Damaged / Expired (-)</option>
                <option value="Correction">Inventory Count Correction</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Units Quantity *
              </label>
              <input
                type="number"
                required
                min="1"
                step="1"
                disabled={isSubmitting}
                placeholder="e.g. 10"
                value={adjustmentData.quantity}
                onChange={(e) => {
                  setAdjustmentError(null);
                  setAdjustmentData({
                    ...adjustmentData,
                    quantity: e.target.value,
                  });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
            </div>
          </div>

          {adjustmentData.type === 'Correction' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Correction Direction *
              </label>
              <select
                disabled={isSubmitting}
                value={adjustmentData.direction}
                onChange={(e) => {
                  setAdjustmentError(null);
                  setAdjustmentData({
                    ...adjustmentData,
                    direction: e.target.value,
                  });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              >
                <option value="increase">Increase Stock (+)</option>
                <option value="decrease">Decrease Stock (-)</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason / PO Number
            </label>
            <input
              type="text"
              disabled={isSubmitting}
              placeholder="e.g. Inward from Supplier ACI PO-889"
              value={adjustmentData.note}
              onChange={(e) =>
                setAdjustmentData({ ...adjustmentData, note: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
