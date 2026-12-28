import { apiFetch } from '../../services/apiClient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Truck,
  Building2,
  Phone,
  Mail,
  MapPin,
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';
import PurchasesTab from './PurchasesTab';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const SUPPLIERS_API_URL = `${API_BASE_URL}/api/suppliers`;

const EMPTY_FORM = {
  name: '',
  company_name: '',
  phone: '',
  email: '',
  address: '',
};

export default function Suppliers() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('suppliers'); // 'suppliers' | 'purchases'
  const [suppliers, setSuppliers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchContainerRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setIsSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const q = searchQuery.trim();
    const url = q
      ? `${SUPPLIERS_API_URL}?q=${encodeURIComponent(q)}`
      : SUPPLIERS_API_URL;

    async function loadSuppliers() {
      try {
        setIsSearching(true);
        setError(null);
        const response = await apiFetch(url, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message || `Failed to load suppliers (HTTP ${response.status})`
          );
        }
        setSuppliers(Array.isArray(result.data) ? result.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(
          err.message === 'Failed to fetch'
            ? `Could not reach the backend server at ${API_BASE_URL}.`
            : err.message || 'Unable to load suppliers right now.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsSearching(false);
        }
      }
    }

    loadSuppliers();
    return () => controller.abort();
  }, [reloadCount, searchQuery]);

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    setReloadCount((c) => c + 1);
  };

  const openAddModal = () => {
    setEditingSupplier(null);
    setFormData(EMPTY_FORM);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (supplier) => {
    setEditingSupplier(supplier);
    setFormData({
      name: supplier.name || '',
      company_name: supplier.company_name || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingSupplier(null);
    setFormError(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    setFormError(null);
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError('Supplier name is required.');
      return;
    }

    const isEditing = Boolean(editingSupplier);
    const url = isEditing
      ? `${SUPPLIERS_API_URL}/${editingSupplier.id}`
      : SUPPLIERS_API_URL;
    const method = isEditing ? 'PUT' : 'POST';

    setIsSaving(true);
    try {
      const response = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          company_name: formData.company_name.trim() || null,
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
          address: formData.address.trim() || null,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setFormError(
          result?.errors?.length
            ? `${result.message || 'Validation failed'}: ${result.errors.join(', ')}`
            : result?.message || `Failed to save supplier (HTTP ${response.status})`
        );
        return;
      }

      setFeedback({
        type: 'success',
        message: isEditing ? 'Supplier updated successfully.' : 'Supplier added successfully.',
      });
      setIsModalOpen(false);
      setEditingSupplier(null);
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFormError(err.message || 'Unable to save supplier right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (supplier) => {
    if (deletingId) return;
    if (!window.confirm(`Delete supplier "${supplier.name}"?`)) return;

    setDeletingId(supplier.id);
    setFeedback(null);
    try {
      const response = await apiFetch(`${SUPPLIERS_API_URL}/${supplier.id}`, {
        method: 'DELETE',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setFeedback({
          type: 'error',
          message: result?.message || `Failed to delete supplier (HTTP ${response.status})`,
        });
        return;
      }

      setFeedback({ type: 'success', message: 'Supplier deleted successfully.' });
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to delete supplier right now.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredSuppliers = suppliers;

  const withPhoneCount = useMemo(
    () => suppliers.filter((s) => s.phone && s.phone.trim() !== '').length,
    [suppliers]
  );
  const withCompanyCount = useMemo(
    () => suppliers.filter((s) => s.company_name && s.company_name.trim() !== '').length,
    [suppliers]
  );

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      <PageHeader
        title={t('suppliers.title')}
        subtitle={t('suppliers.subtitle')}
        badge={t('common.liveData')}
        breadcrumbs={[{ label: t('nav.suppliers') }]}
      >
        {activeTab === 'suppliers' && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t('suppliers.addSupplier')}</span>
          </button>
        )}
      </PageHeader>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('suppliers')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'suppliers'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t('suppliers.tabSuppliers')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('purchases')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'purchases'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t('suppliers.tabPurchases')}
        </button>
      </div>

      {activeTab === 'purchases' ? (
        <PurchasesTab />
      ) : (
        <>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Suppliers"
          value={isLoading ? '—' : suppliers.length}
          icon={Truck}
          colorScheme="blue"
          trend={{
            value: isLoading ? 'Loading...' : `${filteredSuppliers.length} shown`,
            isPositive: true,
            label: 'active records',
          }}
          badge="Directory"
        />
        <StatCard
          title="With Company Name"
          value={isLoading ? '—' : withCompanyCount}
          icon={Building2}
          colorScheme="indigo"
          trend={{
            value: 'Registered',
            isPositive: true,
            label: 'vendor firms',
          }}
          badge="B2B"
        />
        <StatCard
          title="With Phone Contact"
          value={isLoading ? '—' : withPhoneCount}
          icon={Phone}
          colorScheme="emerald"
          trend={{
            value: 'Reachable',
            isPositive: true,
            label: 'direct phone',
          }}
          badge="Contact"
        />
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search Toolbar with Live Autocomplete */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div ref={searchContainerRef} className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSuggestionsOpen(e.target.value.trim().length > 0);
            }}
            onFocus={() => {
              if (searchQuery.trim().length > 0) {
                setIsSuggestionsOpen(true);
              }
            }}
            placeholder="Search by name, company, phone, email, or address..."
            aria-label="Search suppliers"
            autoComplete="off"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setIsSuggestionsOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {isSuggestionsOpen && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 overflow-hidden">
              {isSearching ? (
                <div className="p-3 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  <span>Searching suppliers...</span>
                </div>
              ) : error ? (
                <div className="p-3 text-xs text-rose-600">{error}</div>
              ) : suppliers.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No suppliers found for &ldquo;{searchQuery.trim()}&rdquo;
                </div>
              ) : (
                <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {suppliers.slice(0, 8).map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchQuery(s.name);
                          setIsSuggestionsOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {s.name}
                          </span>
                          {s.company_name && (
                            <span className="text-[11px] text-slate-500 truncate">
                              {s.company_name}
                            </span>
                          )}
                        </div>
                        {(s.phone || s.address) && (
                          <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                            {[s.phone, s.address].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Suppliers List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-14 text-center space-y-2">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <p className="text-xs font-medium text-slate-500">Loading suppliers...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center space-y-2">
            <AlertCircle className="h-6 w-6 text-rose-600" />
            <p className="text-sm font-semibold text-slate-900">Unable to load suppliers</p>
            <p className="text-xs text-slate-500">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center space-y-2">
            <Truck className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-900">
              {suppliers.length === 0 ? 'No suppliers added yet' : 'No matching suppliers found'}
            </p>
            <p className="text-xs text-slate-500">
              {suppliers.length === 0
                ? 'Click "Add Supplier" to create your first vendor record.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Supplier Name</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Address</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {supplier.name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {supplier.company_name || '—'}
                    </td>
                    <td className="py-3.5 px-4 space-y-0.5 text-xs text-slate-600">
                      {supplier.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span>{supplier.phone}</span>
                        </div>
                      )}
                      {supplier.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          <span>{supplier.email}</span>
                        </div>
                      )}
                      {!supplier.phone && !supplier.email && '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[240px]">
                      {supplier.address ? (
                        <div className="flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{supplier.address}</span>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(supplier)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          title="Edit supplier"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(supplier)}
                          disabled={deletingId === supplier.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          title="Delete supplier"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Supplier Modal */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeModal}
          title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
          size="md"
          footer={
            <>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="supplier-form"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSaving ? 'Saving...' : editingSupplier ? 'Update Supplier' : 'Add Supplier'}</span>
              </button>
            </>
          }
        >
          <form id="supplier-form" onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supplier Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Sultan Mahmud"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Name
              </label>
              <input
                type="text"
                maxLength={150}
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                placeholder="e.g. ACI Consumer Brands Ltd."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="e.g. 01711-000000"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  maxLength={150}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="e.g. orders@company.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Address
              </label>
              <textarea
                rows={3}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Supplier office or warehouse address..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </form>
        </Modal>
      )}
        </>
      )}
    </div>
  );
}
