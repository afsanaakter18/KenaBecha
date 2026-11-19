import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

/**
 * Reusable Statistic Card Component
 *
 * @param {Object} props
 * @param {string} props.title - Metric title / label
 * @param {string|number} props.value - Metric value (e.g. ৳25,450)
 * @param {React.ElementType} props.icon - Lucide icon component
 * @param {Object} [props.trend] - Comparison info { value: '+12.5%', isPositive: true, label: 'vs yesterday' }
 * @param {string} [props.colorScheme='blue'] - 'blue' | 'indigo' | 'emerald' | 'amber' | 'rose'
 * @param {string} [props.badge] - Optional badge tag
 */
export default function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  colorScheme = 'blue',
  badge,
}) {
  const colorMap = {
    blue: {
      bg: 'bg-blue-50',
      text: 'text-blue-600',
      border: 'border-blue-100',
    },
    emerald: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
      border: 'border-emerald-100',
    },
    indigo: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-600',
      border: 'border-indigo-100',
    },
    amber: {
      bg: 'bg-amber-50',
      text: 'text-amber-600',
      border: 'border-amber-100',
    },
    rose: {
      bg: 'bg-rose-50',
      text: 'text-rose-600',
      border: 'border-rose-100',
    },
  };

  const scheme = colorMap[colorScheme] || colorMap.blue;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${scheme.bg} ${scheme.text} ${scheme.border}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {/* Trend / comparison note */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        {trend ? (
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`inline-flex items-center font-semibold ${
                trend.isPositive ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {trend.isPositive ? (
                <TrendingUp className="mr-0.5 h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="mr-0.5 h-3.5 w-3.5" />
              )}
              {trend.value}
            </span>
            <span className="text-slate-500 truncate">{trend.label}</span>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">Retail counter metric</span>
        )}

        {badge && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
