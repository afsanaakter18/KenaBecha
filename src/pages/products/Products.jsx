import { apiFetch } from '../../services/apiClient';
import React, { useState, useMemo, useEffect } from 'react';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
  X,
  Plus,
  Search,
  Filter,
  SlidersHorizontal,
  Pencil,
  Trash2,
  RotateCcw,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard';
import { PageHeader, StatusBadge, Modal } from '../../components/common';
import CatalogImportModal from './CatalogImportModal';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const PRODUCTS_API_URL = `${API_BASE_URL}/api/products`;
const IMPORT_API_URL = `${PRODUCTS_API_URL}/import`;
const CATEGORIES_API_URL = `${API_BASE_URL}/api/categories`;

const EMPTY_FORM = {
  name: '',
  sku: '',
  categoryId: '',
  barcode: '',
  description: '',
  sellingPrice: '',
  costPrice: '',
  stock: '',
  minStock: '',
  unit: 'pcs',
};

/**
 * Map a product record returned by the MySQL backend API
 * into the camelCase format used by the frontend UI.
 */
function mapBackendProduct(item) {
  return {
    id: item.id,
    categoryId: item.category_id ?? null,
    name: item.name ?? '',
    sku: item.sku ?? '',
    barcode: item.barcode ?? '',
    description: item.description ?? '',
    category: item.category_name || 'Uncategorized',
    sellingPrice: Number(item.selling_price ?? 0),
    costPrice: Number(item.cost_price ?? 0),
    stock: Number(item.stock_quantity ?? 0),
    minStock: Number(item.min_stock_level ?? 0),
    unit: item.unit || 'pcs',
    isActive: Boolean(item.is_active),
    createdAt: item.created_at ?? null,
    updatedAt: item.updated_at ?? null,
  };
}

/**
 * Validate Add/Edit product form inputs against backend rules.
 * Returns an array of user-friendly error messages.
 */
function validateProductForm(form) {
  const errors = [];

  if (!form.name.trim()) {
    errors.push('Product Name is required.');
  }
  if (!form.sku.trim()) {
    errors.push('SKU Code is required.');
  }

  const sellingPrice = Number(form.sellingPrice);
  if (String(form.sellingPrice).trim() === '') {
    errors.push('Selling Price is required.');
  } else if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    errors.push('Selling Price must be 0 or greater.');
  }

  const costPrice = Number(form.costPrice);
  if (String(form.costPrice).trim() === '') {
    errors.push('Cost Price is required.');
  } else if (!Number.isFinite(costPrice) || costPrice < 0) {
    errors.push('Cost Price must be 0 or greater.');
  }

  const stock = Number(form.stock);
  if (String(form.stock).trim() === '') {
    errors.push('Stock Quantity is required.');
  } else if (!Number.isInteger(stock) || stock < 0) {
    errors.push('Stock Quantity must be a whole number 0 or greater.');
  }

  if (String(form.minStock).trim() !== '') {
    const minStock = Number(form.minStock);
    if (!Number.isInteger(minStock) || minStock < 0) {
      errors.push('Min Alert Level must be a whole number 0 or greater.');
    }
  }

  return errors;
}

/**
 * Build the snake_case JSON payload expected by POST/PUT /api/products.
 */
function buildProductPayload(form) {
  const payload = {
    name: form.name.trim(),
    sku: form.sku.trim(),
    category_id: form.categoryId ? Number(form.categoryId) : null,
    barcode: form.barcode.trim() || null,
    description: form.description.trim() || null,
    cost_price: Number(form.costPrice),
    selling_price: Number(form.sellingPrice),
    stock_quantity: Number(form.stock),
  };

  if (String(form.minStock).trim() !== '') {
    payload.min_stock_level = Number(form.minStock);
  }
  if (form.unit.trim() !== '') {
    payload.unit = form.unit.trim();
  }

  return payload;
}

/**
 * Format an API error response into a clear user-facing string.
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
 * Reusable form fields shared by the Add and Edit Product modals.
 */
function ProductFormFields({
  formId,
  formData,
  setFormData,
  dbCategories,
  formError,
  isSubmitting,
  onSubmit,
}) {
  return (
    <form id={formId} onSubmit={onSubmit} className="space-y-4">
      {formError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <p className="leading-relaxed">{formError}</p>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Product Name *
        </label>
        <input
          type="text"
          required
          disabled={isSubmitting}
          placeholder="e.g. Pran Premium Ghee 500g"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            SKU Code *
          </label>
          <input
            type="text"
            required
            disabled={isSubmitting}
            placeholder="e.g. GHE-PRN-500"
            value={formData.sku}
            onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Category
          </label>
          <select
            disabled={isSubmitting}
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          >
            <option value="">Uncategorized (No Category)</option>
            {dbCategories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
          {dbCategories.length === 0 && (
            <p className="mt-1 text-[11px] text-slate-400">
              No categories in database yet — product will be saved as Uncategorized.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Selling (৳) *
          </label>
          <input
            type="number"
            required
            min="0"
            step="0.01"
            disabled={isSubmitting}
            placeholder="450"
            value={formData.sellingPrice}
            onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Cost (৳) *
          </label>
          <input
            type="number"
            required
            min="0"
            step="0.01"
            disabled={isSubmitting}
            placeholder="390"
            value={formData.costPrice}
            onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Stock Qty *
          </label>
          <input
            type="number"
            required
            min="0"
            step="1"
            disabled={isSubmitting}
            placeholder="20"
            value={formData.stock}
            onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Min Alert
          </label>
          <input
            type="number"
            min="0"
            step="1"
            disabled={isSubmitting}
            placeholder="5"
            value={formData.minStock}
            onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Unit
          </label>
          <input
            type="text"
            disabled={isSubmitting}
            placeholder="e.g. pcs, pack, kg, bottle"
            value={formData.unit}
            onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Barcode (Optional)
          </label>
          <input
            type="text"
            disabled={isSubmitting}
            placeholder="e.g. 8901234567890"
            value={formData.barcode}
            onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Description (Optional)
        </label>
        <textarea
          rows={2}
          disabled={isSubmitting}
          placeholder="Optional product notes or packaging details..."
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 resize-none"
        />
      </div>
    </form>
  );
}

/**
 * Enterprise Product Management Module
 */
export default function Products() {
  const { t } = useLanguage();
  // Product & category datasets fetched from MySQL backend
  const [products, setProducts] = useState([]);
  const [dbCategories, setDbCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Page-level success notification banner
  const [feedback, setFeedback] = useState(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Modal & mutation states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Retry fetching products after an error
  const handleRetryFetch = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  };

  // Fetch active products and available categories from Express + MySQL
  useEffect(() => {
    const controller = new AbortController();

    async function loadProductsAndCategories() {
      try {
        const productsResponse = await apiFetch(PRODUCTS_API_URL, {
          signal: controller.signal,
        });
        let productsResult = null;

        try {
          productsResult = await productsResponse.json();
        } catch {
          // Ignore non-JSON body so we fall through to the status error below
        }

        if (!productsResponse.ok || !productsResult?.success) {
          throw new Error(
            productsResult?.message ||
              `Failed to load products (HTTP ${productsResponse.status})`
          );
        }

        const rows = Array.isArray(productsResult.data) ? productsResult.data : [];
        setProducts(rows.map(mapBackendProduct));

        // Fetch categories non-fatally so products still load even if categories fail
        try {
          const categoriesResponse = await apiFetch(CATEGORIES_API_URL, {
            signal: controller.signal,
          });
          if (categoriesResponse.ok) {
            const categoriesResult = await categoriesResponse.json();
            if (categoriesResult?.success && Array.isArray(categoriesResult.data)) {
              setDbCategories(categoriesResult.data);
            }
          }
        } catch (catErr) {
          if (catErr.name === 'AbortError') return;
        }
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

    loadProductsAndCategories();
    return () => controller.abort();
  }, [reloadCount]);

  // Calculate Summary Metrics dynamically from the dataset
  const totalProducts = products.length;
  const inStockCount = useMemo(
    () => products.filter((p) => p.stock > p.minStock).length,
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

  // Unique category names present in loaded products for table filtering
  const categories = useMemo(() => {
    return ['all', ...new Set(products.map((p) => p.category))];
  }, [products]);

  // Filter & Search Logic
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        (product.barcode && product.barcode.toLowerCase().includes(q));

      const matchesCategory =
        selectedCategory === 'all' || product.category === selectedCategory;

      let matchesStatus = true;
      if (selectedStatus === 'in-stock') {
        matchesStatus = product.stock > product.minStock;
      } else if (selectedStatus === 'low-stock') {
        matchesStatus = product.stock > 0 && product.stock <= product.minStock;
      } else if (selectedStatus === 'out-of-stock') {
        matchesStatus = product.stock === 0;
      }

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, searchQuery, selectedCategory, selectedStatus]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safeCurrentPage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedStatus !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedStatus('all');
    setCurrentPage(1);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData(EMPTY_FORM);
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleCloseAdd = () => {
    if (isSubmitting) return;
    setIsAddModalOpen(false);
    setFormError(null);
  };

  // Create Product (POST /api/products)
  const handleSaveNewProduct = async (e) => {
    e.preventDefault();
    setFormError(null);

    const validationErrors = validateProductForm(formData);
    if (validationErrors.length > 0) {
      setFormError(validationErrors.join(' '));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiFetch(PRODUCTS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildProductPayload(formData)),
      });

      let result = null;
      try {
        result = await response.json();
      } catch {
        // Non-JSON response handled below
      }

      if (!response.ok || !result?.success) {
        setFormError(
          formatApiError(result, response.status, 'Failed to create product')
        );
        return;
      }

      const createdProduct = mapBackendProduct(result.data);
      setProducts((prev) => [createdProduct, ...prev]);
      setCurrentPage(1);
      setIsAddModalOpen(false);
      setFormData(EMPTY_FORM);
      setFeedback(`"${createdProduct.name}" was added to the catalog.`);
    } catch (err) {
      setFormError(
        err.message === 'Failed to fetch'
          ? `Could not connect to the backend server at ${API_BASE_URL}. Please try again.`
          : err.message || 'Unable to create product right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (prod) => {
    setFormError(null);
    setEditingProduct(prod);
    setFormData({
      name: prod.name,
      sku: prod.sku,
      categoryId: prod.categoryId ? String(prod.categoryId) : '',
      barcode: prod.barcode || '',
      description: prod.description || '',
      sellingPrice: String(prod.sellingPrice),
      costPrice: String(prod.costPrice),
      stock: String(prod.stock),
      minStock: String(prod.minStock),
      unit: prod.unit || 'pcs',
    });
  };

  const handleCloseEdit = () => {
    if (isSubmitting) return;
    setEditingProduct(null);
    setFormError(null);
  };

  // Update Product (PUT /api/products/:id)
  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    setFormError(null);

    const validationErrors = validateProductForm(formData);
    if (validationErrors.length > 0) {
      setFormError(validationErrors.join(' '));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiFetch(`${PRODUCTS_API_URL}/${editingProduct.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildProductPayload(formData)),
      });

      let result = null;
      try {
        result = await response.json();
      } catch {
        // Non-JSON response handled below
      }

      if (!response.ok || !result?.success) {
        setFormError(
          formatApiError(result, response.status, 'Failed to update product')
        );
        return;
      }

      const updatedProduct = mapBackendProduct(result.data);
      setProducts((prev) =>
        prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
      );
      setEditingProduct(null);
      setFormData(EMPTY_FORM);
      setFeedback(`"${updatedProduct.name}" was updated successfully.`);
    } catch (err) {
      setFormError(
        err.message === 'Failed to fetch'
          ? `Could not connect to the backend server at ${API_BASE_URL}. Please try again.`
          : err.message || 'Unable to update product right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Delete Confirmation Modal
  const handleOpenDelete = (prod) => {
    setDeleteError(null);
    setDeleteConfirmProduct(prod);
  };

  const handleCloseDelete = () => {
    if (isDeleting) return;
    setDeleteConfirmProduct(null);
    setDeleteError(null);
  };

  // Soft-Delete Product (DELETE /api/products/:id)
  const handleConfirmDelete = async () => {
    if (!deleteConfirmProduct) return;

    setDeleteError(null);
    setIsDeleting(true);

    try {
      const response = await apiFetch(
        `${PRODUCTS_API_URL}/${deleteConfirmProduct.id}`,
        { method: 'DELETE' }
      );

      let result = null;
      try {
        result = await response.json();
      } catch {
        // Non-JSON response handled below
      }

      if (!response.ok || !result?.success) {
        setDeleteError(
          formatApiError(result, response.status, 'Failed to delete product')
        );
        return;
      }

      const deletedName = deleteConfirmProduct.name;
      setProducts((prev) =>
        prev.filter((p) => p.id !== deleteConfirmProduct.id)
      );
      setDeleteConfirmProduct(null);
      setFeedback(`"${deletedName}" was removed from the active catalog.`);
    } catch (err) {
      setDeleteError(
        err.message === 'Failed to fetch'
          ? `Could not connect to the backend server at ${API_BASE_URL}. Please try again.`
          : err.message || 'Unable to delete product right now.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Page Header with Breadcrumbs */}
      <PageHeader
        title={t('products.title')}
        subtitle={t('products.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('nav.products') }]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4 text-slate-500" />
            <span>Import Catalog</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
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

      {/* 2. Four Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Products"
          value={isLoading ? '—' : totalProducts}
          icon={Package}
          colorScheme="blue"
          trend={{
            value: isLoading ? 'Loading...' : `${totalProducts} SKUs`,
            isPositive: true,
            label: 'active catalog',
          }}
          badge="Catalog"
        />

        <StatCard
          title="In Stock"
          value={isLoading ? '—' : inStockCount}
          icon={CheckCircle2}
          colorScheme="emerald"
          trend={{
            value: isLoading
              ? 'Loading...'
              : `${Math.round((inStockCount / (totalProducts || 1)) * 100)}%`,
            isPositive: true,
            label: 'healthy stock',
          }}
          badge="Available"
        />

        <StatCard
          title="Low Stock"
          value={isLoading ? '—' : lowStockCount}
          icon={AlertTriangle}
          colorScheme="amber"
          trend={{
            value: 'Reorder alert',
            isPositive: false,
            label: 'below threshold',
          }}
          badge="Action Needed"
        />

        <StatCard
          title="Out of Stock"
          value={isLoading ? '—' : outOfStockCount}
          icon={XCircle}
          colorScheme="rose"
          trend={{
            value: 'Zero quantity',
            isPositive: false,
            label: 'needs restock',
          }}
          badge="Critical"
        />
      </div>

      {/* 3. Product Table & Controls Section */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by product name, SKU, or barcode..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <Filter className="absolute left-3 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none rounded-xl border border-slate-200 bg-white pl-8 pr-8 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories
                  .filter((cat) => cat !== 'all')
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
            </div>

            <div className="relative flex items-center">
              <SlidersHorizontal className="absolute left-3 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <select
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none rounded-xl border border-slate-200 bg-white pl-8 pr-8 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="in-stock">In Stock ({inStockCount})</option>
                <option value="low-stock">Low Stock ({lowStockCount})</option>
                <option value="out-of-stock">Out of Stock ({outOfStockCount})</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                title="Reset all search and filter conditions"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            {isLoading ? (
              'Loading products...'
            ) : error ? (
              'Unable to load products'
            ) : (
              <>
                Showing <strong className="text-slate-800">{filteredProducts.length}</strong> of{' '}
                <strong className="text-slate-800">{totalProducts}</strong> products
                {hasActiveFilters && ' (filtered)'}
              </>
            )}
          </span>
          {!isLoading && !error && hasActiveFilters && (
            <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Active Filter
            </span>
          )}
        </div>

        {/* Responsive Product Table */}
        <div className="-mx-5 px-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                <th className="py-3 pl-3">Product</th>
                <th className="py-3">SKU</th>
                <th className="py-3">Category</th>
                <th className="py-3 text-right">Selling Price</th>
                <th className="py-3 text-right">Cost Price</th>
                <th className="py-3 text-center">Stock</th>
                <th className="py-3 text-center">Status</th>
                <th className="py-3 pr-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        Loading products...
                      </p>
                      <p className="text-xs text-slate-500">
                        Fetching active catalog items from the database.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center">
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
                  </td>
                </tr>
              ) : paginatedProducts.length > 0 ? (
                paginatedProducts.map((product) => {
                  const statusLabel =
                    product.stock === 0
                      ? 'Out of Stock'
                      : product.stock <= product.minStock
                      ? 'Low Stock'
                      : 'In Stock';

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/70 transition-colors group"
                    >
                      <td className="py-3.5 pl-3">
                        <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Unit: {product.unit}
                          {product.barcode ? ` · Barcode: ${product.barcode}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 font-mono text-xs text-slate-600 font-medium">
                        {product.sku}
                      </td>

                      <td className="py-3.5 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 font-medium">
                          <Layers className="h-3 w-3 text-slate-400" />
                          {product.category}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono font-semibold text-slate-900">
                        ৳{product.sellingPrice.toLocaleString()}
                      </td>

                      <td className="py-3.5 text-right font-mono text-xs text-slate-500">
                        <div>৳{product.costPrice.toLocaleString()}</div>
                        {product.costPrice === 0 && (
                          <div className="text-[10px] font-sans text-amber-600">
                            Unverified placeholder
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 text-center">
                        <span
                          className={`font-semibold ${
                            product.stock === 0
                              ? 'text-rose-600'
                              : product.stock <= product.minStock
                              ? 'text-amber-600'
                              : 'text-slate-800'
                          }`}
                        >
                          {product.stock}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1">
                          / {product.minStock} min
                        </span>
                      </td>

                      <td className="py-3.5 text-center">
                        <StatusBadge status={statusLabel} />
                      </td>

                      <td className="py-3.5 pr-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(product)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title={`Edit ${product.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenDelete(product)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title={`Delete ${product.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : totalProducts === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2 max-w-md mx-auto">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Package className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        No products yet
                      </p>
                      <p className="text-xs text-slate-500">
                        Your catalog is currently empty. Add your first product to start managing inventory.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenAdd}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Product</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr>
                  <td colSpan="8" className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Search className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        No products match your criteria
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Filters</span>
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar */}
        {!isLoading && !error && filteredProducts.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value={5}>5</option>
                <option value={8}>8</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>per page</span>
              <span className="text-slate-300">|</span>
              <span>
                {(safeCurrentPage - 1) * pageSize + 1}–
                {Math.min(safeCurrentPage * pageSize, filteredProducts.length)} of{' '}
                {filteredProducts.length} items
              </span>
            </div>

            <div className="flex items-center gap-1.5 self-center sm:self-auto">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>

              <span className="px-2 text-xs font-semibold text-slate-700">
                Page {safeCurrentPage} of {totalPages}
              </span>

              <button
                type="button"
                disabled={safeCurrentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Import Catalog Modal */}
      <CatalogImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        importApiUrl={IMPORT_API_URL}
        onImportComplete={(summary) => {
          setIsImportModalOpen(false);
          setCurrentPage(1);
          setIsLoading(true);
          setReloadCount((count) => count + 1);
          setFeedback(
            `Imported ${summary.insertedCount} products (${summary.categoriesCreatedCount} new categories, ${summary.skippedCount} skipped).`
          );
        }}
      />

      {/* Add Product Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseAdd}
        title="Add New Retail Product"
        subtitle="Register SKU, price margins, and warehouse reorder threshold."
        footer={
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCloseAdd}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-product-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Saving...' : 'Save Product'}</span>
            </button>
          </>
        }
      >
        <ProductFormFields
          formId="add-product-form"
          formData={formData}
          setFormData={setFormData}
          dbCategories={dbCategories}
          formError={formError}
          isSubmitting={isSubmitting}
          onSubmit={handleSaveNewProduct}
        />
      </Modal>

      {/* Edit Product Modal */}
      {editingProduct && (
        <Modal
          isOpen={true}
          onClose={handleCloseEdit}
          title={`Edit Product: ${editingProduct.name}`}
          subtitle={`Update details for SKU ${editingProduct.sku}`}
          footer={
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCloseEdit}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-product-form"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSubmitting ? 'Updating...' : 'Update Product'}</span>
              </button>
            </>
          }
        >
          <ProductFormFields
            formId="edit-product-form"
            formData={formData}
            setFormData={setFormData}
            dbCategories={dbCategories}
            formError={formError}
            isSubmitting={isSubmitting}
            onSubmit={handleSaveEditProduct}
          />
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmProduct && (
        <Modal
          isOpen={true}
          onClose={handleCloseDelete}
          title="Delete Product"
          size="sm"
          footer={
            <>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleCloseDelete}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isDeleting ? 'Deleting...' : 'Delete Product'}</span>
              </button>
            </>
          }
        >
          <div className="space-y-3">
            {deleteError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{deleteError}</span>
              </div>
            )}
            <p className="text-sm text-slate-600">
              Are you sure you want to remove{' '}
              <strong className="text-slate-900 font-semibold">
                {deleteConfirmProduct.name}
              </strong>{' '}
              ({deleteConfirmProduct.sku}) from the active catalog? The product will be deactivated and hidden from active inventory.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
