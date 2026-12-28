import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Loader2,
  AlertCircle,
  UserCheck,
  UserX,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../../services/apiClient';
import { useAuth } from '../../auth/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { Modal } from '../../components/common';

const ROLES = [
  'super_admin',
  'admin',
  'manager',
  'cashier',
  'inventory_staff',
  'accountant',
];

const formatRole = (r) =>
  String(r || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function StaffManagementPanel() {
  const { user: currentUser } = useAuth();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'cashier' });
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setError(null);
        const res = await apiFetch('/api/auth/users', { signal: controller.signal });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        setStaff(Array.isArray(json.data) ? json.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Failed to load staff');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [reloadCount]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);
    setIsSaving(true);
    try {
      const res = await apiFetch('/api/auth/users', {
        method: 'POST',
        body: JSON.stringify(formData),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFormError(json?.message || 'Failed to create staff account');
        return;
      }
      setIsAddOpen(false);
      setFormData({ name: '', email: '', password: '', role: 'cashier' });
      setFeedback({ type: 'success', text: isBn ? 'স্টাফ অ্যাকাউন্ট তৈরি হয়েছে' : 'Staff account created' });
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (target, patch) => {
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/auth/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({ type: 'error', text: json?.message || 'Update failed' });
        return;
      }
      setFeedback({ type: 'success', text: isBn ? 'অ্যাকাউন্ট আপডেট হয়েছে' : 'Account updated' });
      setReloadCount((c) => c + 1);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isBn ? 'স্টাফ ও রোল ব্যবস্থাপনা' : 'Staff & Roles Management'}
          </h3>
          <p className="text-xs text-slate-500">
            {isBn
              ? 'লাইভ স্টাফ অ্যাকাউন্ট তৈরি, রোল পরিবর্তন ও সক্রিয়/নিষ্ক্রিয় করুন।'
              : 'Create staff accounts, assign roles, and activate or deactivate access.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormData({ name: '', email: '', password: '', role: 'cashier' });
            setFormError(null);
            setIsAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{isBn ? 'নতুন স্টাফ' : 'Add Staff'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>{isBn ? 'লোড হচ্ছে...' : 'Loading staff...'}</span>
        </div>
      ) : error ? (
        <div className="py-8 flex flex-col items-center gap-2 text-xs text-rose-600">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full min-w-[600px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <th className="py-2.5 px-4">{isBn ? 'নাম' : 'Name'}</th>
                <th className="py-2.5 px-4">{isBn ? 'ইমেইল' : 'Email'}</th>
                <th className="py-2.5 px-4">{isBn ? 'রোল' : 'Role'}</th>
                <th className="py-2.5 px-4">{isBn ? 'অবস্থা' : 'Status'}</th>
                <th className="py-2.5 px-4 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isActive = Number(u.is_active) === 1;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {u.name} {isSelf && <span className="text-[10px] text-blue-600">({isBn ? 'আপনি' : 'You'})</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                    <td className="py-2.5 px-4">
                      <select
                        value={u.role}
                        disabled={u.role === 'super_admin' && currentUser?.role !== 'super_admin'}
                        onChange={(e) => handleUpdate(u, { role: e.target.value })}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        {ROLES.filter((r) => r !== 'super_admin' || currentUser?.role === 'super_admin').map((r) => (
                          <option key={r} value={r}>{formatRole(r)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {isActive ? (isBn ? 'সক্রিয়' : 'Active') : (isBn ? 'নিষ্ক্রিয়' : 'Inactive')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleUpdate(u, { is_active: isActive ? 0 : 1 })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        {isActive ? <UserX className="h-3.5 w-3.5 text-rose-600" /> : <UserCheck className="h-3.5 w-3.5 text-emerald-600" />}
                        <span>{isActive ? (isBn ? 'নিষ্ক্রিয়' : 'Deactivate') : (isBn ? 'সক্রিয়' : 'Activate')}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isAddOpen && (
        <Modal
          isOpen={isAddOpen}
          onClose={() => !isSaving && setIsAddOpen(false)}
          title={isBn ? 'নতুন স্টাফ অ্যাকাউন্ট' : 'Create Staff Account'}
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                form="create-staff-form"
                disabled={isSaving}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBn ? 'তৈরি করুন' : 'Create')}
              </button>
            </>
          }
        >
          <form id="create-staff-form" onSubmit={handleCreate} className="space-y-3 text-xs">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {formError}
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'নাম' : 'Full Name'} *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'ইমেইল' : 'Email'} *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'Password (min 8 chars)'} *</label>
              <input
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'রোল' : 'Role'}</label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {ROLES.filter((r) => r !== 'super_admin' || currentUser?.role === 'super_admin').map((r) => (
                  <option key={r} value={r}>{formatRole(r)}</option>
                ))}
              </select>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function AuditLogsPanel() {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);
  const PAGE_SIZE = 10;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setError(null);
        const res = await apiFetch('/api/auth/audit-logs', { signal: controller.signal });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        setLogs(Array.isArray(json.data) ? json.data : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Failed to load audit logs');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [reloadCount]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return logs;
    return logs.filter((l) =>
      [l.user_name, l.user_role, l.action, l.entity_type, l.details]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q))
    );
  }, [logs, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isBn ? 'অডিট লগ' : 'Audit Logs'}
          </h3>
          <p className="text-xs text-slate-500">
            {isBn ? 'লগইন, স্টাফ ও নিরাপত্তা কার্যক্রমের ইতিহাস।' : 'History of logins, staff changes, and security actions.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={isBn ? 'খুঁজুন...' : 'Search logs...'}
              className="rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setReloadCount((c) => c + 1)}
            className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>{isBn ? 'লোড হচ্ছে...' : 'Loading logs...'}</span>
        </div>
      ) : error ? (
        <div className="py-8 text-center text-xs text-rose-600">{error}</div>
      ) : paged.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          {isBn ? 'কোনো লগ পাওয়া যায়নি।' : 'No audit logs found.'}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[620px] text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-2.5 px-4">{isBn ? 'সময়' : 'Time'}</th>
                  <th className="py-2.5 px-4">{isBn ? 'ব্যবহারকারী' : 'User'}</th>
                  <th className="py-2.5 px-4">{isBn ? 'কাজ' : 'Action'}</th>
                  <th className="py-2.5 px-4">{isBn ? 'বিবরণ' : 'Details'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                      {l.created_at ? new Date(l.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      {l.user_name || '—'}
                      {l.user_role && <span className="ml-1 text-[10px] font-normal text-slate-400">({formatRole(l.user_role)})</span>}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-blue-600">{l.action}</td>
                    <td className="py-2.5 px-4 text-slate-600">{l.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {page} / {totalPages}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 cursor-pointer"
              >
                {isBn ? 'আগের' : 'Prev'}
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 cursor-pointer"
              >
                {isBn ? 'পরের' : 'Next'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
