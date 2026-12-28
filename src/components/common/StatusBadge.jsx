import React from 'react';
import { useLanguage } from '../../i18n/LanguageContext';

const STATUS_KEY_MAP = {
  paid: 'status.paid',
  partial: 'status.partial',
  pending: 'status.pending',
  cancelled: 'status.cancelled',
  'in stock': 'status.inStock',
  'low stock': 'status.lowStock',
  'out of stock': 'status.outOfStock',
};

/**
 * Enterprise Status Badge Component
 *
 * @param {Object} props
 * @param {string} props.status - Status text (e.g. "In Stock", "Paid", "Pending", "Low Stock", "Out of Stock")
 * @param {'success'|'warning'|'danger'|'info'|'neutral'} [props.variant] - Optional explicit color variant
 * @param {'sm'|'md'} [props.size='sm'] - Badge size
 */
export default function StatusBadge({ status, variant, size = 'sm' }) {
  const { t } = useLanguage();
  const statusKey = STATUS_KEY_MAP[String(status || '').toLowerCase()];
  const displayLabel = statusKey ? t(statusKey, status) : status;
  // Derive variant if not explicitly supplied
  const resolvedVariant =
    variant ||
    (() => {
      const s = String(status).toLowerCase();
      if (['in stock', 'paid', 'active', 'completed', 'delivered', 'online'].includes(s)) {
        return 'success';
      }
      if (['low stock', 'pending', 'partial', 'warning', 'in progress', 'baki'].includes(s)) {
        return 'warning';
      }
      if (['out of stock', 'cancelled', 'overdue', 'failed', 'danger', 'critical'].includes(s)) {
        return 'danger';
      }
      if (['live', 'processing', 'new', 'info'].includes(s)) {
        return 'info';
      }
      return 'neutral';
    })();

  const variantStyles = {
    success: {
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dot: 'bg-emerald-500',
    },
    warning: {
      badge: 'bg-amber-50 text-amber-700 border-amber-200/80',
      dot: 'bg-amber-500',
    },
    danger: {
      badge: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dot: 'bg-rose-500',
    },
    info: {
      badge: 'bg-blue-50 text-blue-700 border-blue-200/80',
      dot: 'bg-blue-500',
    },
    neutral: {
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
      dot: 'bg-slate-400',
    },
  };

  const current = variantStyles[resolvedVariant] || variantStyles.neutral;
  const sizeClasses =
    size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2.5 py-0.5 text-[11px] gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold border ${current.badge} ${sizeClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${current.dot}`} />
      <span>{displayLabel}</span>
    </span>
  );
}
