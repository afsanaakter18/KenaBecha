import React from 'react';
import { Tag, TrendingUp, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const TOP_PRODUCTS = [
  {
    id: 1,
    name: 'ACI Pure Miniket Rice 25kg',
    category: 'Groceries',
    unitsSold: 42,
    revenue: '৳77,700',
    growth: '+18%',
  },
  {
    id: 2,
    name: 'Teer Fortified Soybean Oil 5L',
    category: 'Edible Oil',
    unitsSold: 38,
    revenue: '৳36,100',
    growth: '+12%',
  },
  {
    id: 3,
    name: 'Fresh White Sugar 1kg',
    category: 'Groceries',
    unitsSold: 95,
    revenue: '৳13,300',
    growth: '+24%',
  },
  {
    id: 4,
    name: 'Olympic Energy Plus 300g',
    category: 'Snacks',
    unitsSold: 80,
    revenue: '৳6,000',
    growth: '+8%',
  },
];

export default function TopSelling() {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
            <Tag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Top Selling Products</h2>
            <p className="text-xs text-slate-500">Highest grossing SKUs this week</p>
          </div>
        </div>

        <Link
          to="/products"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
        >
          <span>Catalog</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-4 divide-y divide-slate-100">
        {TOP_PRODUCTS.map((prod, index) => (
          <div
            key={prod.id}
            className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 rounded-xl px-2 -mx-2 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-600">
                #{index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  {prod.name}
                </p>
                <p className="text-[11px] text-slate-400">
                  {prod.category} • {prod.unitsSold} units sold
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 font-mono">
                {prod.revenue}
              </p>
              <p className="text-[10px] font-semibold text-emerald-600 flex items-center justify-end gap-0.5">
                <TrendingUp className="h-2.5 w-2.5" />
                {prod.growth}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
