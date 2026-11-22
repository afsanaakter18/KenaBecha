import React, { useState, useMemo } from 'react';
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
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { INITIAL_PRODUCTS } from '../products/mockProducts';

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
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [cart, setCart] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState('walk-in');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash'); // 'cash' | 'bkash' | 'nagad' | 'card' | 'baki'
  const [tenderedAmount, setTenderedAmount] = useState('');

  // Receipt Modal state
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);

  // Categories
  const categories = useMemo(() => {
    return ['all', ...new Set(products.map((p) => p.category))];
  }, [products]);

  // Catalog filtered items
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'all' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Add to cart handler
  const handleAddToCart = (product) => {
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
    setCart(cart.filter((item) => item.id !== productId));
  };

  const handleClearCart = () => {
    if (cart.length === 0) return;
    if (window.confirm('Clear all items from the current register ticket?')) {
      setCart([]);
      setTenderedAmount('');
    }
  };

  // Barcode scanning simulation
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;

    const matched = products.find(
      (p) =>
        p.sku.toLowerCase() === barcodeInput.toLowerCase().trim() ||
        p.id.toString() === barcodeInput.trim()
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

  // Checkout process
  const handleCheckout = () => {
    if (cart.length === 0) {
      alert('Cart is empty. Please add products to complete checkout.');
      return;
    }

    const orderRecord = {
      orderId: `KB-${Math.floor(100000 + Math.random() * 900000)}`,
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      customer: currentCustomer,
      items: [...cart],
      subtotal,
      discountAmount,
      taxAmount,
      totalPayable,
      paymentMethod,
      tenderedAmount: Number(tenderedAmount) || totalPayable,
      changeDue,
    };

    // Permanently deduct stock only after a successful checkout
    setProducts((prevProducts) =>
      prevProducts.map((p) => {
        const cartItem = cart.find((item) => item.id === p.id);
        if (cartItem) {
          return {
            ...p,
            stock: Math.max(0, p.stock - cartItem.qty),
          };
        }
        return p;
      })
    );

    setCompletedOrder(orderRecord);
    setReceiptModalOpen(true);
    setCart([]);
    setTenderedAmount('');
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
                  placeholder="Search products by name or SKU..."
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

              {/* Checkout Button */}
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete Checkout (৳{totalPayable.toLocaleString()})</span>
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
