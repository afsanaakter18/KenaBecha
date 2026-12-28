import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Loader2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;

/**
 * Low Stock Products Component (Live MySQL data)
 */
export default function LowStockProducts({ products: productsProp, onReorderAll }) {
  const navigate = useNavigate();
  const { t, formatNumber } = useLanguage();
  const [fetchedProducts, setFetchedProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(!Array.isArray(productsProp));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (Array.isArray(productsProp)) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadProducts() {
      try {
        const response = await apiFetch(PRODUCTS_API_URL, {
          signal: controller.signal,
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message || `Failed to load products (HTTP ${response.status})`
          );
        }
        setFetchedProducts(Array.isArray(result.data) ? result.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Unable to load low stock products.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadProducts();
    return () => controller.abort();
  }, [productsProp]);

  const lowStockProducts = useMemo(() => {
    const source = Array.isArray(productsProp) ? productsProp : fetchedProducts;
    return source
      .map((item) => ({
        id: item.id,
        name: item.name || 'Unnamed Product',
        sku: item.sku || '—',
        category: item.category_name || item.category || 'Uncategorized',
        currentStock: Number(item.stock_quantity ?? item.currentStock ?? 0),
        minStock: Number(item.min_stock_level ?? item.minStock ?? 0),
        unit: item.unit || 'pcs',
      }))
      .filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock)
      .sort((a, b) => a.currentStock - b.currentStock);
  }, [productsProp, fetchedProducts]);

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
                {t('lowStock.title')}
              </h2>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600 border border-rose-200">
                {isLoading ? '—' : `${formatNumber(lowStockProducts.length)} ${lowStockProducts.length === 1 ? t('lowStock.item') : t('lowStock.items')}`}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t('lowStock.subtitle')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onReorderAll) {
              onReorderAll();
            } else {
              navigate('/inventory');
            }
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 self-start sm:self-auto transition-colors cursor-pointer"
        >
          <span>{t('lowStock.inventoryView')}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Product List */}
      <div className="mt-4 divide-y divide-slate-100">
        {isLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>{t('lowStock.loading')}</span>
          </div>
        ) : error ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : lowStockProducts.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {t('lowStock.empty')}
          </p>
        ) : (
          lowStockProducts.map((product) => {
            const percentage =
              product.minStock > 0
                ? Math.min(100, Math.round((product.currentStock / product.minStock) * 100))
                : 0;
            const isCritical = product.currentStock === 0 || product.currentStock <= 2;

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
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                        isCritical
                          ? 'bg-rose-50 text-rose-600 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {product.currentStock === 0
                        ? t('lowStock.out')
                        : isCritical
                        ? t('lowStock.critical')
                        : t('lowStock.low')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <span className="font-mono text-slate-500 font-medium">{product.sku}</span>
                    <span>•</span>
                    <span className="truncate">{product.category}</span>
                  </div>
                </div>

                {/* Stock Indicator and Levels */}
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="w-32 space-y-1">
                    <div className="flex justify-between text-[11px] font-medium text-slate-600">
                      <span className="font-bold text-slate-900">
                        {formatNumber(product.currentStock)} {product.unit}
                      </span>
                      <span className="text-slate-400">{t('lowStock.min')}: {formatNumber(product.minStock)}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isCritical ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
