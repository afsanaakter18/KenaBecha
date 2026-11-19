import React from 'react';
import { ShoppingCart, PackagePlus, UserPlus, Truck } from 'lucide-react';

/**
 * Quick Action items configuration
 */
const ACTIONS = [
  {
    id: 'new-sale',
    label: 'New Sale',
    description: 'Launch POS terminal',
    icon: ShoppingCart,
    colorScheme: 'blue',
    badge: 'POS',
  },
  {
    id: 'add-product',
    label: 'Add Product',
    description: 'Catalog item or barcode',
    icon: PackagePlus,
    colorScheme: 'emerald',
  },
  {
    id: 'add-customer',
    label: 'Add Customer',
    description: 'Membership or loyalty',
    icon: UserPlus,
    colorScheme: 'indigo',
  },
  {
    id: 'add-purchase',
    label: 'Add Purchase',
    description: 'Stock inward & invoice',
    icon: Truck,
    colorScheme: 'amber',
  },
];

/**
 * Quick Actions Toolbar Component for Dashboard Overview
 *
 * @param {Object} props
 * @param {Function} [props.onActionSelect] - Handler when an action is clicked
 */
export default function QuickActions({ onActionSelect }) {
  const handleAction = (action) => {
    if (onActionSelect) {
      onActionSelect(action);
    } else {
      alert(`UI Preview: "${action.label}" action triggered. (Backend connection not yet active — Frontend demo)`);
    }
  };

  const colorVariants = {
    blue: {
      card: 'hover:border-blue-300 hover:bg-blue-50/30',
      iconBg: 'bg-blue-600 text-white shadow-xs',
    },
    emerald: {
      card: 'hover:border-emerald-300 hover:bg-emerald-50/30',
      iconBg: 'bg-emerald-600 text-white shadow-xs',
    },
    indigo: {
      card: 'hover:border-indigo-300 hover:bg-indigo-50/30',
      iconBg: 'bg-indigo-600 text-white shadow-xs',
    },
    amber: {
      card: 'hover:border-amber-300 hover:bg-amber-50/30',
      iconBg: 'bg-amber-600 text-white shadow-xs',
    },
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Quick Actions (UI Preview)
        </p>
        <span className="text-[11px] text-slate-400">Common retail shortcuts</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          const variant = colorVariants[action.colorScheme] || colorVariants.blue;

          return (
            <button
              key={action.id}
              type="button"
              onClick={() => handleAction(action)}
              className={`group flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition-all duration-200 cursor-pointer ${variant.card}`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${variant.iconBg}`}
              >
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {action.label}
                  </span>
                  {action.badge && (
                    <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[9px] font-bold text-blue-700">
                      {action.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {action.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
