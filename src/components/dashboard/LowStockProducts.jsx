import React from 'react';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';

/**
 * Realistic Mock Data for Low Stock Products (Frontend Demo)
 */
const MOCK_LOW_STOCK = [
  {
    id: 1,
    name: 'ACI Pure Miniket Rice 25kg',
    sku: 'GRC-ACI-025',
    category: 'Groceries',
    currentStock: 3,
    minStock: 10,
    unit: 'bags',
  },
  {
    id: 2,
    name: 'Radhuni Pure Mustard Oil 1L',
    sku: 'OIL-RAD-001',
    category: 'Cooking Oil',
    currentStock: 2,
    minStock: 15,
    unit: 'bottles',
  },
  {
    id: 3,
    name: 'Dano Full Cream Milk Powder 1kg',
    sku: 'DRY-DAN-001',
    category: 'Dairy',
    currentStock: 4,
    minStock: 12,
    unit: 'packs',
  },
  {
    id: 4,
    name: 'Ispahani Mirzapore Tea Bag 100s',
    sku: 'BEV-ISP-100',
    category: 'Beverages',
    currentStock: 1,
    minStock: 8,
    unit: 'boxes',
  },
  {
    id: 5,
    name: 'Wheel Washing Powder 1kg',
    sku: 'HSE-WHL-001',
    category: 'Household',
    currentStock: 5,
    minStock: 20,
    unit: 'packs',
  },
];

/**
 * Low Stock Products Component for Dashboard Overview
 *
 * @param {Object} props
 * @param {Array} [props.products=MOCK_LOW_STOCK] - Low stock products list
 * @param {Function} [props.onReorderAll] - Optional handler for reordering
 */
export default function LowStockProducts({
  products = MOCK_LOW_STOCK,
  onReorderAll,
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      {/* Component Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Low Stock Products
              </h2>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600 border border-rose-200">
                12 Items
              </span>
            </div>
            <p className="text-xs text-slate-500">Items requiring restocking soon (demo)</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onReorderAll) {
              onReorderAll();
            } else {
              alert('UI Preview: Restock request initiated for low stock products.');
            }
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 self-start sm:self-auto transition-colors"
        >
          <span>Inventory View</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Product List */}
      <div className="mt-4 divide-y divide-slate-100">
        {products.map((product) => {
          const percentage = Math.min(
            100,
            Math.round((product.currentStock / product.minStock) * 100)
          );
          const isCritical = product.currentStock <= 2;

          return (
            <div
              key={product.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/70 rounded-xl px-2 -mx-2 transition-colors"
            >
              {/* Product Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {product.name}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.2 text-[10px] font-semibold border ${
                      isCritical
                        ? 'bg-rose-50 text-rose-600 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {isCritical ? 'Critical' : 'Low'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                  <span className="font-mono text-slate-500 font-medium">{product.sku}</span>
                  <span>•</span>
                  <span>{product.category}</span>
                </div>
              </div>

              {/* Stock Indicator and Levels */}
              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="w-28 space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-600">
                    <span className="font-bold text-slate-900">
                      {product.currentStock} {product.unit}
                    </span>
                    <span className="text-slate-400">Min: {product.minStock}</span>
                  </div>
                  {/* Visual Progress Bar */}
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isCritical ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => alert(`UI Preview: Reorder modal for ${product.name}`)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Restock
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
