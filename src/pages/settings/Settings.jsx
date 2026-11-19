import React, { useState } from 'react';
import {
  Store,
  ShieldCheck,
  Receipt,
  Save,
} from 'lucide-react';
import { PageHeader } from '../../components/common';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('store'); // 'store' | 'pos' | 'staff'

  const [storeData, setStoreData] = useState({
    storeName: 'KenaBecha Super Store',
    branchName: 'Mirpur-10 Main Outlet',
    tradeLicense: 'TRAD/DNCC/092811/2024',
    binNumber: '00234199-0102',
    phone: '+880 1711-000000',
    email: 'contact@kenabecha.com',
    address: 'Plot 12, Block D, Mirpur-10 Circle, Dhaka-1216',
    currency: '৳ (BDT)',
    vatRate: 5,
    autoPrintReceipt: true,
    invoiceFooterNote: 'Thank you for shopping at KenaBecha! Exchange within 3 days with receipt.',
  });

  const handleSaveSettings = (e) => {
    e.preventDefault();
    alert('Settings saved successfully (Frontend demo state).');
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title="Settings & System Preferences"
        subtitle="Configure store profile, business license, POS invoice parameters, and cashier permissions."
        badge="Configuration"
        breadcrumbs={[{ label: 'Settings' }]}
      >
        <button
          type="button"
          onClick={handleSaveSettings}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Save Changes</span>
        </button>
      </PageHeader>

      {/* 2. Settings Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('store')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors cursor-pointer ${
            activeTab === 'store'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Store className="h-4 w-4" />
          <span>Store Information</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pos')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors cursor-pointer ${
            activeTab === 'pos'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>POS & Billing</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('staff')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 transition-colors cursor-pointer ${
            activeTab === 'staff'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Staff & Roles</span>
        </button>
      </div>

      {/* 3. Tab Contents */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        {activeTab === 'store' && (
          <form onSubmit={handleSaveSettings} className="space-y-5 max-w-3xl">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Business & Retail Outlet Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Store Legal Entity Name
                </label>
                <input
                  type="text"
                  value={storeData.storeName}
                  onChange={(e) => setStoreData({ ...storeData, storeName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Branch / Outlet Name
                </label>
                <input
                  type="text"
                  value={storeData.branchName}
                  onChange={(e) => setStoreData({ ...storeData, branchName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trade License Number
                </label>
                <input
                  type="text"
                  value={storeData.tradeLicense}
                  onChange={(e) => setStoreData({ ...storeData, tradeLicense: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  BIN (Business Identification No.)
                </label>
                <input
                  type="text"
                  value={storeData.binNumber}
                  onChange={(e) => setStoreData({ ...storeData, binNumber: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Contact Phone
                </label>
                <input
                  type="text"
                  value={storeData.phone}
                  onChange={(e) => setStoreData({ ...storeData, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Support Email
                </label>
                <input
                  type="email"
                  value={storeData.email}
                  onChange={(e) => setStoreData({ ...storeData, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Store Location / Physical Address
              </label>
              <textarea
                rows="2"
                value={storeData.address}
                onChange={(e) => setStoreData({ ...storeData, address: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </form>
        )}

        {activeTab === 'pos' && (
          <form onSubmit={handleSaveSettings} className="space-y-5 max-w-3xl">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Billing, VAT & Thermal Receipt Configuration
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Currency
                </label>
                <input
                  type="text"
                  disabled
                  value={storeData.currency}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-700 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default VAT / Sales Tax Rate (%)
                </label>
                <input
                  type="number"
                  value={storeData.vatRate}
                  onChange={(e) => setStoreData({ ...storeData, vatRate: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thermal Receipt Footer Policy Note
              </label>
              <input
                type="text"
                value={storeData.invoiceFooterNote}
                onChange={(e) => setStoreData({ ...storeData, invoiceFooterNote: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <input
                type="checkbox"
                id="autoPrint"
                checked={storeData.autoPrintReceipt}
                onChange={(e) => setStoreData({ ...storeData, autoPrintReceipt: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="autoPrint" className="text-xs font-semibold text-slate-800">
                Automatically display printable thermal ticket after successful checkout
              </label>
            </div>
          </form>
        )}

        {activeTab === 'staff' && (
          <div className="space-y-4 max-w-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                Staff Accounts & Role Permissions
              </h3>
              <button
                type="button"
                onClick={() => alert('UI Preview: Add Staff member form')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700"
              >
                + Add Staff Member
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {[
                { name: 'Admin Manager', role: 'Super Admin', email: 'admin@kenabecha.com', active: true },
                { name: 'Sajid Cashier', role: 'POS Cashier', email: 'sajid@kenabecha.com', active: true },
                { name: 'Tarek Warehouse', role: 'Inventory Specialist', email: 'tarek@kenabecha.com', active: true },
              ].map((staff) => (
                <div key={staff.email} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center">
                      {staff.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{staff.name}</p>
                      <p className="text-slate-400">{staff.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 text-[11px] border border-blue-200">
                      {staff.role}
                    </span>
                    <span className="text-emerald-600 font-semibold flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Active
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
