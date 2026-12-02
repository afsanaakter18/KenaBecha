import React, { useState, useMemo, useEffect } from 'react';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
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
} from 'lucide-react';
import { StatCard } from '../../components/dashboard';
import { PageHeader, StatusBadge, Modal } from '../../components/common';

const PRODUCTS_API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/products`;

/**
 * Map a product record returned by GET /api/products (MySQL)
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
    unit: item.unit || 'piece',
    isActive: Boolean(item.is_active),
    createdAt: item.created_at ?? null,
    updatedAt: item.updated_at ?? null,
  };
}

/**
 * Enterprise Product Management Module
 */
export default function Products() {
  // Product dataset fetched from MySQL backend
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Modal states for interactive CRUD simulation
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState(null);

  // Form state for Add/Edit
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Groceries',
    sellingPrice: '',
    costPrice: '',
    stock: '',
    minStock: '',
    unit: 'piece',
  });

  // Retry fetching products after an error
  const handleRetryFetch = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((count) => count + 1);
  };

  // Fetch active products from the Express + MySQL backend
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
          // Ignore non-JSON body so we fall through to the status error below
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
            ? 'Could not reach the backend server. Please make sure the server is running on http://localhost:5000 and try again.'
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

  // Unique categories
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
        product.sku.toLowerCase().includes(q);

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

  // Add Product Form submit
  const handleSaveNewProduct = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.sellingPrice) {
      alert('Please fill in Product Name and Selling Price');
      return;
    }

    const newProd = {
      id: Date.now(),
      name: formData.name,
      sku: formData.sku || `SKU-${Math.floor(100 + Math.random() * 900)}`,
      category: formData.category || 'Groceries',
      sellingPrice: Number(formData.sellingPrice) || 0,
      costPrice: Number(formData.costPrice) || Math.round(Number(formData.sellingPrice) * 0.85),
      stock: Number(formData.stock) || 10,
      minStock: Number(formData.minStock) || 5,
      unit: formData.unit || 'piece',
    };

    setProducts([newProd, ...products]);
    setIsAddModalOpen(false);
    setFormData({
      name: '',
      sku: '',
      category: 'Groceries',
      sellingPrice: '',
      costPrice: '',
      stock: '',
      minStock: '',
      unit: 'piece',
    });
  };

  // Open Edit Modal
  const handleOpenEdit = (prod) => {
    setEditingProduct(prod);
    setFormData({
      name: prod.name,
      sku: prod.sku,
      category: prod.category,
      sellingPrice: prod.sellingPrice,
      costPrice: prod.costPrice,
      stock: prod.stock,
      minStock: prod.minStock,
      unit: prod.unit,
    });
  };

  // Save Edit
  const handleSaveEditProduct = (e) => {
    e.preventDefault();
    setProducts(
      products.map((p) =>
        p.id === editingProduct.id
          ? {
              ...p,
              name: formData.name,
              sku: formData.sku,
              category: formData.category,
              sellingPrice: Number(formData.sellingPrice),
              costPrice: Number(formData.costPrice),
              stock: Number(formData.stock),
              minStock: Number(formData.minStock),
              unit: formData.unit,
            }
          : p
      )
    );
    setEditingProduct(null);
  };

  // Delete product
  const handleConfirmDelete = () => {
    if (deleteConfirmProduct) {
      setProducts(products.filter((p) => p.id !== deleteConfirmProduct.id));
      setDeleteConfirmProduct(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Page Header with Breadcrumbs */}
      <PageHeader
        title="Product Management"
        subtitle="Manage master retail catalog, prices, and inventory stock thresholds."
        badge="Catalog"
        breadcrumbs={[{ label: 'Products' }]}
      >
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Product</span>
        </button>
      </PageHeader>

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
              placeholder="Search by product name or SKU..."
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
                        ৳{product.costPrice.toLocaleString()}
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
                            onClick={() => setDeleteConfirmProduct(product)}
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
                        onClick={() => setIsAddModalOpen(true)}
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

      {/* Add Product Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Retail Product"
        subtitle="Register SKU, price margins, and warehouse reorder threshold."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveNewProduct}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Save Product
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveNewProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Pran Premium Ghee 500g"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SKU Code</label>
              <input
                type="text"
                placeholder="e.g. GHE-PRN-500"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="Groceries">Groceries</option>
                <option value="Edible Oil">Edible Oil</option>
                <option value="Dairy">Dairy</option>
                <option value="Beverages">Beverages</option>
                <option value="Bakery & Snacks">Bakery & Snacks</option>
                <option value="Personal Care">Personal Care</option>
                <option value="Household">Household</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling (৳) *</label>
              <input
                type="number"
                required
                placeholder="450"
                value={formData.sellingPrice}
                onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cost (৳)</label>
              <input
                type="number"
                placeholder="390"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Qty</label>
              <input
                type="number"
                placeholder="20"
                value={formData.stock}
                onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Alert</label>
              <input
                type="number"
                placeholder="5"
                value={formData.minStock}
                onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      {editingProduct && (
        <Modal
          isOpen={true}
          onClose={() => setEditingProduct(null)}
          title={`Edit Product: ${editingProduct.name}`}
          subtitle={`Update details for SKU ${editingProduct.sku}`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditProduct}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Update Product
              </button>
            </>
          }
        >
          <form onSubmit={handleSaveEditProduct} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (৳)</label>
                <input
                  type="number"
                  value={formData.sellingPrice}
                  onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Stock</label>
                <input
                  type="number"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmProduct && (
        <Modal
          isOpen={true}
          onClose={() => setDeleteConfirmProduct(null)}
          title="Delete Product"
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setDeleteConfirmProduct(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                Delete SKU
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Are you sure you want to remove <strong className="text-slate-900 font-semibold">{deleteConfirmProduct.name}</strong> ({deleteConfirmProduct.sku}) from the catalog? This action will remove it from the frontend inventory.
          </p>
        </Modal>
      )}
    </div>
  );
}
