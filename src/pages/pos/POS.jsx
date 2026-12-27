import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  Barcode,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  Smartphone,
  Printer,
  CheckCircle2,
  RotateCcw,
  User,
  Loader2,
  AlertCircle,
  RefreshCw,
  Package,
  X,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;
const SALES_API_URL = `${API_BASE_URL}/api/sales`;

/**
 * Map a product record returned by GET /api/products (MySQL)
 * into the camelCase format expected by the POS component.
 */
function mapBackendProduct(item) {
  return {
    id: item.id,
    categoryId: item.category_id ?? null,
    name: item.name ?? '',
    sku: item.sku ?? '',
    barcode: item.barcode ?? '',
    category: item.category_name || 'Uncategorized',
    sellingPrice: Number(item.selling_price ?? 0),
    costPrice: Number(item.cost_price ?? 0),
    stock: Number(item.stock_quantity ?? 0),
    minStock: Number(item.min_stock_level ?? 0),
    unit: item.unit || 'pcs',
  };
}

/**
 * Demo Registered Customers for POS
 */
const POS_CUSTOMERS = [
  { id: 'walk-in', name: 'Walk-in Customer', phone: 'N/A', bakiBalance: 0 },
  { id: 'c1', name: 'Rahim Chowdhury', phone: '01711-***892', bakiBalance: 0 },
  { id: 'c2', name: 'Fatima Akter', phone: '01819-***431', bakiBalance: 450 },
  { id: 'c3', name: 'Tanvir Enterprise', phone: '01912-***775', bakiBalance: 3200 },
];

/**
 * Enterprise Retail POS (Point of Sale) Component
 */
export default function POS() {
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [cart, setCart] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState('walk-in');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash'); // 'cash' | 'bkash' | 'nagad' | 'card' | 'baki'
  const [tenderedAmount, setTenderedAmount] = useState('');

  // Receipt & Checkout submission state
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);
  const checkoutKeyRef = useRef(null);

  // Reset idempotency key whenever cart contents or checkout terms change
  useEffect(() => {
    checkoutKeyRef.current = null;
  }, [cart, discountPercent, paymentMethod, selectedCustomerId, tenderedAmount]);

  const handleRetryFetch = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  };

  // Fetch active products from MySQL backend
  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        const response = await fetch(PRODUCTS_API_URL, {
          signal: controller.signal,
        });
        let result = null;
        try {
          result = await response.json();
        } catch {
          // Non-JSON response handled below
        }

        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message || `Failed to load products (HTTP ${response.status})`
          );
        }

        const rows = Array.isArray(result.data) ? result.data : [];
        setProducts(rows.map(mapBackendProduct));
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server. Please make sure the server is running on ${API_BASE_URL} and try again.`
            : err.message || 'Unable to load products right now. Please try again.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadProducts();
    return () => controller.abort();
  }, [reloadCount]);

  // Categories
  const categories = useMemo(() => {
    return ['all', ...new Set(products.map((p) => p.category))];
  }, [products]);

  // Catalog filtered items (search by name, SKU, ID, and barcode)
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        String(p.id) === q ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      const matchesCategory =
        selectedCategory === 'all' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Add to cart handler
  const handleAddToCart = (product) => {
    setCheckoutError(null);
    const existing = cart.find((item) => item.id === product.id);
    const inCartQty = existing ? existing.qty : 0;
    const available = product.stock - inCartQty;

    if (available <= 0) {
      alert(`No more available stock for "${product.name}".`);
      return;
    }

    if (existing) {
      setCart(
        cart.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        )
      );
    } else {
      setCart([...cart, { ...product, qty: 1 }]);
    }
  };

  // Quantity adjustments
  const handleUpdateQty = (productId, delta) => {
    setCheckoutError(null);
    const item = cart.find((i) => i.id === productId);
    if (!item) return;

    const original = products.find((p) => p.id === productId);
    if (!original) return;

    const newQty = item.qty + delta;
    if (newQty <= 0) {
      handleRemoveItem(productId);
      return;
    }

    if (newQty > original.stock) {
      alert(`Cannot add more than available inventory (${original.stock} units) for "${original.name}".`);
      return;
    }

    setCart(
      cart.map((i) => (i.id === productId ? { ...i, qty: newQty } : i))
    );
  };

  const handleRemoveItem = (productId) => {
    setCheckoutError(null);
    setCart(cart.filter((item) => item.id !== productId));
  };

  const handleClearCart = () => {
    if (cart.length === 0) return;
    if (window.confirm('Clear all items from the current register ticket?')) {
      setCheckoutError(null);
      setCart([]);
      setTenderedAmount('');
    }
  };

  // Barcode / SKU / ID quick lookup
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    const rawCode = barcodeInput.trim();
    if (!rawCode) return;
    const code = rawCode.toLowerCase();

    const matched = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === code) ||
        p.sku.toLowerCase() === code ||
        String(p.id) === rawCode
    );

    if (matched) {
      const inCart = cart.find((item) => item.id === matched.id)?.qty || 0;
      if (matched.stock - inCart <= 0) {
        alert(`"${matched.name}" is out of available stock.`);
        setBarcodeInput('');
        return;
      }
      handleAddToCart(matched);
      setBarcodeInput('');
    } else {
      alert(`Barcode/SKU "${barcodeInput}" not found in current inventory.`);
      setBarcodeInput('');
    }
  };

  // Calculations
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.sellingPrice * item.qty, 0);
  }, [cart]);

  const discountAmount = useMemo(() => {
    return Math.round((subtotal * discountPercent) / 100);
  }, [subtotal, discountPercent]);

  const taxAmount = useMemo(() => {
    // 5% standard retail tax
    return Math.round((subtotal - discountAmount) * 0.05);
  }, [subtotal, discountAmount]);

  const totalPayable = subtotal - discountAmount + taxAmount;

  const currentCustomer =
    POS_CUSTOMERS.find((c) => c.id === selectedCustomerId) || POS_CUSTOMERS[0];

  const changeDue =
    Number(tenderedAmount) >= totalPayable
      ? Number(tenderedAmount) - totalPayable
      : 0;

  // Checkout process (transactional MySQL POST /api/sales)
  const handleCheckout = async () => {
    if (isCheckingOut) return;
    if (cart.length === 0) {
      setCheckoutError('Cart is empty. Please add products to complete checkout.');
      return;
    }

    setCheckoutError(null);

    if (paymentMethod === 'cash' && String(tenderedAmount).trim() !== '') {
      const cashGiven = Number(tenderedAmount);
      if (!Number.isFinite(cashGiven) || cashGiven < totalPayable) {
        setCheckoutError(
          `Tendered cash (৳${Number.isFinite(cashGiven) ? cashGiven : 0}) cannot be less than total payable (৳${totalPayable.toLocaleString()}).`
        );
        return;
      }
    }

    if (!checkoutKeyRef.current) {
      checkoutKeyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const numericCustomerId =
      typeof selectedCustomerId === 'number' || /^\d+$/.test(String(selectedCustomerId))
        ? Number(selectedCustomerId)
        : null;

    const resolvedTendered =
      paymentMethod === 'baki'
        ? 0
        : paymentMethod === 'cash' && String(tenderedAmount).trim() !== ''
        ? Number(tenderedAmount)
        : totalPayable;

    const payload = {
      items: cart.map((item) => ({
        product_id: item.id,
        quantity: item.qty,
        unit_price: item.sellingPrice,
      })),
      discount_percent: discountPercent,
      payment_method: paymentMethod,
      tendered_amount: resolvedTendered,
      customer_id: numericCustomerId,
      customer_name: currentCustomer.name,
      idempotency_key: checkoutKeyRef.current,
    };

    setIsCheckingOut(true);
    try {
      const response = await fetch(SALES_API_URL, {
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

      if (!response.ok || !result?.success || !result?.data) {
        const detailMsg = Array.isArray(result?.errors) && result.errors.length > 0
          ? `${result.message || 'Checkout validation failed'}: ${result.errors.join(', ')}`
          : result?.message || `Checkout failed (HTTP ${response.status})`;
        setCheckoutError(detailMsg);
        return;
      }

      const sale = result.data;
      const updatedStockMap = new Map(
        (sale.updated_stocks || []).map((row) => [row.product_id, Number(row.stock_quantity)])
      );

      // Sync remaining stock in React state from authoritative MySQL result
      setProducts((prevProducts) =>
        prevProducts.map((p) =>
          updatedStockMap.has(p.id)
            ? { ...p, stock: updatedStockMap.get(p.id) }
            : p
        )
      );

      const formattedDate = new Date(sale.sale_date || Date.now()).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const orderRecord = {
        saleId: sale.sale_id,
        orderId: sale.invoice_number,
        date: formattedDate,
        customer: { name: sale.customer_name || currentCustomer.name },
        items: (sale.items || []).map((line) => ({
          id: line.product_id,
          name: line.name,
          qty: Number(line.quantity),
          sellingPrice: Number(line.unit_price),
        })),
        subtotal: Number(sale.subtotal),
        discountAmount: Number(sale.discount),
        taxAmount: Number(sale.tax),
        totalPayable: Number(sale.total_amount),
        paymentMethod: sale.payment_method,
        tenderedAmount: Number(sale.tendered_amount),
        changeDue: Number(sale.change_due),
        amountPaid: Number(sale.amount_paid),
        dueAmount: Number(sale.due_amount),
      };

      checkoutKeyRef.current = null;
      setCompletedOrder(orderRecord);
      setReceiptModalOpen(true);
      setCart([]);
      setTenderedAmount('');
      setDiscountPercent(0);
      setCheckoutError(null);
    } catch (err) {
      setCheckoutError(
        err.message === 'Failed to fetch'
          ? `Could not reach the backend server at ${API_BASE_URL}. Your cart has been preserved.`
          : err.message || 'Unable to complete checkout right now. Your cart has been preserved.'
      );
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl w-full mx-auto pos-page-container">
      {/* Main Interactive POS Area (Hidden during receipt printing) */}
      <div className="no-print space-y-5">
        {/* 1. Header */}
        <PageHeader
          title="Point of Sale (POS)"
          subtitle="High-speed checkout terminal for retail counters and cashier operations."
          badge="Terminal #01"
          breadcrumbs={[{ label: 'POS Terminal' }]}
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Scanner Active
            </span>
          </div>
        </PageHeader>

        {/* 2. Main POS Grid: Product Catalog (Left) + Cart & Checkout (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Product Catalog (7 cols on desktop) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Search & Barcode Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Product Text Search */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products by name, SKU, ID, or barcode..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Barcode Quick Entry */}
              <form onSubmit={handleBarcodeSubmit} className="relative">
                <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan or enter barcode / SKU..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-14 py-2 text-xs font-mono text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Scan
                </button>
              </form>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-xl px-3 py-1.5 font-medium shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white shadow-xs font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'all' ? 'All Items' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Product Cards Grid */}
          {isLoading ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Loading products...
                </p>
                <p className="text-xs text-slate-500">
                  Fetching active inventory items from the database.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
              <div className="flex flex-col items-center justify-center space-y-2 max-w-md mx-auto">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Unable to load products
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
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Package className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {products.length === 0
                    ? 'No active products available'
                    : 'No products match your search'}
                </p>
                {(searchQuery.trim() !== '' || selectedCategory !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredProducts.map((product) => {
                const inCartQty = cart.find((item) => item.id === product.id)?.qty || 0;
                const availableStock = Math.max(0, product.stock - inCartQty);
                const isOutOfStock = availableStock === 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => handleAddToCart(product)}
                    className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                      isOutOfStock
                        ? 'border-slate-200 bg-slate-50/60 opacity-60 cursor-not-allowed'
                        : 'border-slate-200/80 bg-white hover:border-blue-400 hover:shadow-xs'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span className="font-mono text-slate-500">{product.sku}</span>
                        <span
                          className={`font-semibold ${
                            isOutOfStock
                              ? 'text-rose-600'
                              : availableStock <= product.minStock
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {isOutOfStock ? '0 Stock' : `${availableStock} left`}
                        </span>
                      </div>

                      <h3 className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                        {product.name}
                      </h3>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <span className="text-sm sm:text-base font-bold text-slate-900 font-mono">
                        ৳{product.sellingPrice.toLocaleString()}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        <Plus className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Register & Cart (5 cols on desktop) */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs flex flex-col h-full sticky top-20">
            {/* Ticket Header & Customer Selector */}
            <div className="border-b border-slate-100 p-4 space-y-3 bg-slate-50/60 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Current Ticket</h2>
                    <p className="text-[10px] text-slate-400">POS Order #KB-9042</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClearCart}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  title="Clear Cart"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {/* Customer Selector */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Customer Account
                </label>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-400" />
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    {POS_CUSTOMERS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.bakiBalance > 0 ? `(Baki: ৳${c.bakiBalance})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Cart Items List (Scrollable) */}
            <div className="flex-1 p-4 overflow-y-auto max-h-[300px] divide-y divide-slate-100 space-y-2">
              {cart.length > 0 ? (
                cart.map((item) => (
                  <div key={item.id} className="pt-2 first:pt-0 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        ৳{item.sellingPrice.toLocaleString()} × {item.qty}
                      </p>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>

                      <span className="w-5 text-center font-bold text-slate-900">
                        {item.qty}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="ml-1 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right w-16 font-mono font-bold text-slate-900">
                      ৳{(item.sellingPrice * item.qty).toLocaleString()}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-slate-400 text-xs">
                  <ShoppingCart className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  <p>Register cart is empty</p>
                  <p className="text-[11px] text-slate-400">Click products or scan barcode</p>
                </div>
              )}
            </div>

            {/* Calculations & Discounts */}
            <div className="border-t border-slate-100 p-4 space-y-2.5 bg-slate-50/50">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal ({cart.reduce((s, i) => s + i.qty, 0)} items)</span>
                <span className="font-mono font-semibold">৳{subtotal.toLocaleString()}</span>
              </div>

              {/* Discount selection */}
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Discount</span>
                <div className="flex items-center gap-1">
                  {[0, 5, 10].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDiscountPercent(d)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                        discountPercent === d
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {d}%
                    </button>
                  ))}
                  {discountAmount > 0 && (
                    <span className="font-mono text-emerald-600 ml-1">
                      -৳{discountAmount.toLocaleString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-between text-xs text-slate-600">
                <span>VAT / Tax (5%)</span>
                <span className="font-mono font-semibold">৳{taxAmount.toLocaleString()}</span>
              </div>

              <div className="border-t border-slate-200 pt-2 flex justify-between items-baseline">
                <span className="text-sm font-bold text-slate-900">Total Payable</span>
                <span className="text-xl font-extrabold text-blue-600 font-mono">
                  ৳{totalPayable.toLocaleString()}
                </span>
              </div>

              {/* Payment Methods */}
              <div className="pt-2">
                <p className="text-[11px] font-semibold text-slate-600 mb-1.5">Payment Method</p>
                <div className="grid grid-cols-5 gap-1.5 text-xs font-semibold">
                  {[
                    { id: 'cash', label: 'Cash', icon: Banknote },
                    { id: 'bkash', label: 'bKash', icon: Smartphone },
                    { id: 'nagad', label: 'Nagad', icon: Smartphone },
                    { id: 'card', label: 'Card', icon: CreditCard },
                    { id: 'baki', label: 'Baki', icon: User },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border text-[11px] transition-all cursor-pointer ${
                          paymentMethod === m.id
                            ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 mb-1" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash tender / change helper */}
              {paymentMethod === 'cash' && (
                <div className="pt-1 flex items-center gap-2 text-xs">
                  <div className="flex-1">
                    <input
                      type="number"
                      value={tenderedAmount}
                      onChange={(e) => setTenderedAmount(e.target.value)}
                      placeholder={`Tendered (e.g. ${totalPayable})`}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  {Number(tenderedAmount) > totalPayable && (
                    <div className="text-right text-[11px]">
                      <span className="text-slate-400">Change:</span>{' '}
                      <strong className="text-emerald-600 font-mono">
                        ৳{changeDue.toLocaleString()}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {/* Checkout Error Banner (preserves cart on failure) */}
              {checkoutError && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <p className="leading-relaxed">{checkoutError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckoutError(null)}
                    className="rounded p-0.5 text-rose-500 hover:bg-rose-100 cursor-pointer"
                    aria-label="Dismiss checkout error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Checkout Button */}
              <button
                type="button"
                disabled={cart.length === 0 || isCheckingOut}
                onClick={handleCheckout}
                className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isCheckingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  {isCheckingOut
                    ? 'Processing Sale...'
                    : `Complete Checkout (৳${totalPayable.toLocaleString()})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Printable Receipt Preview Modal */}
      {completedOrder && (
        <Modal
          isOpen={receiptModalOpen}
          onClose={() => setReceiptModalOpen(false)}
          title="Payment Successful & Retail Receipt"
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setReceiptModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Close Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
            </>
          }
        >
          {/* Thermal Receipt Style Box */}
          <div
            id="pos-receipt-print"
            className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs space-y-3 pos-receipt-print"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h4 className="font-bold text-sm text-slate-900">KenaBecha Super Store</h4>
              <p className="text-[10px] text-slate-500">Mirpur-10 Main Outlet, Dhaka</p>
              <p className="text-[10px] text-slate-500">BIN: 00234199-0102 • VAT Reg.</p>
              <p className="text-[11px] text-slate-700 font-bold mt-1">Invoice #{completedOrder.orderId}</p>
              <p className="text-[10px] text-slate-400">{completedOrder.date}</p>
            </div>

            <div className="text-[11px] text-slate-600">
              <p>Customer: {completedOrder.customer.name}</p>
              <p>Payment: {completedOrder.paymentMethod.toUpperCase()}</p>
            </div>

            {/* Itemized Table */}
            <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1">
              {completedOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between text-[11px] gap-2">
                  <span className="truncate max-w-[180px] receipt-item-name">
                    {it.name} x {it.qty}
                  </span>
                  <span className="shrink-0 font-medium">৳{(it.sellingPrice * it.qty).toLocaleString()}</span>
                </div>
              ))}
            </div>

            {/* Breakdown */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal:</span>
                <span>৳{completedOrder.subtotal.toLocaleString()}</span>
              </div>
              {completedOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount:</span>
                  <span>-৳{completedOrder.discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>VAT (5%):</span>
                <span>৳{completedOrder.taxAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-300 pt-1">
                <span>NET TOTAL:</span>
                <span>৳{completedOrder.totalPayable.toLocaleString()}</span>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-300">
              <p>Thank you for shopping at KenaBecha!</p>
              <p>Software Powered by KenaBecha POS</p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
