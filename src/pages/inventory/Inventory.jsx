import React, { useState } from 'react';
import {
  Warehouse,
  Boxes,
  AlertTriangle,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import { INITIAL_PRODUCTS } from '../products/mockProducts';

/**
 * Demo Stock Movement Log
 */
const INITIAL_MOVEMENTS = [
  {
    id: 'SM-801',
    date: '19 Nov, 04:30 PM',
    sku: 'GRC-ACI-025',
    product: 'ACI Pure Miniket Rice 25kg',
    type: 'Inward',
    quantity: '+10',
    reason: 'Supplier Purchase PO-104',
    staff: 'Admin Manager',
  },
  {
    id: 'SM-800',
    date: '19 Nov, 03:15 PM',
    sku: 'OIL-TEE-005',
    product: 'Teer Fortified Soybean Oil 5L',
    type: 'Sale',
    quantity: '-2',
    reason: 'POS Invoice #KB-9041',
    staff: 'Cashier 01',
  },
  {
    id: 'SM-799',
    date: '19 Nov, 01:45 PM',
    sku: 'DRY-DAN-001',
    product: 'Dano Full Cream Milk Powder 1kg',
    type: 'Adjustment',
    quantity: '-1',
    reason: 'Damaged packaging during handling',
    staff: 'Supervisor',
  },
  {
    id: 'SM-798',
    date: '19 Nov, 11:20 AM',
    sku: 'BEV-ISP-100',
    product: 'Ispahani Mirzapore Tea Bag 100s',
    type: 'Sale',
    quantity: '-3',
    reason: 'POS Invoice #KB-9038',
    staff: 'Cashier 01',
  },
  {
    id: 'SM-797',
    date: '18 Nov, 06:10 PM',
    sku: 'SNK-OLY-300',
    product: 'Olympic Energy Plus Biscuit 300g',
    type: 'Inward',
    quantity: '+24',
    reason: 'Restock Batch A4',
    staff: 'Admin Manager',
  },
];

export default function Inventory() {
  const [products] = useState(INITIAL_PRODUCTS);
  const [movements, setMovements] = useState(INITIAL_MOVEMENTS);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);

  // Form state for stock adjustment
  const [adjustmentData, setAdjustmentData] = useState({
    productId: products[0].id,
    type: 'Inward', // 'Inward' | 'Damaged' | 'Correction'
    quantity: '',
    reason: '',
  });

  // Calculate metrics
  const totalStockUnits = products.reduce((acc, p) => acc + p.stock, 0);
  const totalValuation = products.reduce(
    (acc, p) => acc + p.costPrice * p.stock,
    0
  );
  const lowStockCount = products.filter(
    (p) => p.stock > 0 && p.stock <= p.minStock
  ).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  const handleSaveAdjustment = (e) => {
    e.preventDefault();
    if (!adjustmentData.quantity) {
      alert('Please enter adjustment quantity');
      return;
    }

    const targetProduct = products.find(
      (p) => p.id === Number(adjustmentData.productId)
    );

    const newMovement = {
      id: `SM-${Math.floor(802 + Math.random() * 100)}`,
      date: 'Just now',
      sku: targetProduct ? targetProduct.sku : 'SKU-000',
      product: targetProduct ? targetProduct.name : 'Selected Product',
      type: adjustmentData.type,
      quantity:
        adjustmentData.type === 'Inward'
          ? `+${adjustmentData.quantity}`
          : `-${adjustmentData.quantity}`,
      reason: adjustmentData.reason || 'Manual Inventory Adjustment',
      staff: 'Current Admin',
    };

    setMovements([newMovement, ...movements]);
    setIsAdjustmentModalOpen(false);
    setAdjustmentData({
      productId: products[0].id,
      type: 'Inward',
      quantity: '',
      reason: '',
    });
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title="Inventory & Stock Management"
        subtitle="Live warehouse balances, stock valuations, and inventory movement logs."
        badge="Warehouse OS"
        breadcrumbs={[{ label: 'Inventory' }]}
      >
        <button
          type="button"
          onClick={() => setIsAdjustmentModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Stock Adjustment</span>
        </button>
      </PageHeader>

      {/* 2. Inventory Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Stock Units"
          value={totalStockUnits}
          icon={Boxes}
          colorScheme="blue"
          trend={{
            value: `${products.length} SKUs`,
            isPositive: true,
            label: 'in catalog',
          }}
          badge="Units"
        />

        <StatCard
          title="Stock Valuation"
          value={`৳${totalValuation.toLocaleString()}`}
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
          value={lowStockCount}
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
          value={outOfStockCount}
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

      {/* 3. Main Section: Stock Movement History Log */}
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
            {movements.length} Records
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
              {movements.map((m) => {
                const isInward = m.type === 'Inward';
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
                      <div className="font-mono text-[11px] text-slate-400">{m.sku}</div>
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
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={isAdjustmentModalOpen}
        onClose={() => setIsAdjustmentModalOpen(false)}
        title="Manual Stock Adjustment"
        subtitle="Log inward purchase batches, damaged stock write-offs, or audit count changes."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAdjustmentModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAdjustment}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Apply Adjustment
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveAdjustment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Product SKU
            </label>
            <select
              value={adjustmentData.productId}
              onChange={(e) =>
                setAdjustmentData({ ...adjustmentData, productId: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Available: {p.stock}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Movement Type
              </label>
              <select
                value={adjustmentData.type}
                onChange={(e) =>
                  setAdjustmentData({ ...adjustmentData, type: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="Inward">Inward Restock (+)</option>
                <option value="Damaged">Damaged / Expired (-)</option>
                <option value="Correction">Inventory Count Correction</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Units Quantity
              </label>
              <input
                type="number"
                required
                min="1"
                placeholder="e.g. 10"
                value={adjustmentData.quantity}
                onChange={(e) =>
                  setAdjustmentData({
                    ...adjustmentData,
                    quantity: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason / PO Number
            </label>
            <input
              type="text"
              placeholder="e.g. Inward from Supplier ACI PO-889"
              value={adjustmentData.reason}
              onChange={(e) =>
                setAdjustmentData({ ...adjustmentData, reason: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
