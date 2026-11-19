import React, { useState } from 'react';
import {
  Truck,
  Building2,
  Phone,
  Mail,
  CreditCard,
  Plus,
  Search,
  Clock,
  Layers,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';

const INITIAL_SUPPLIERS = [
  {
    id: 1,
    company: 'ACI Consumer Brands Ltd.',
    contactPerson: 'Sultan Mahmud',
    phone: '01713-994421',
    email: 'orders@acibd.com',
    categories: 'Groceries, Household',
    payable: 42000,
    openOrders: 2,
    leadTime: '2 Days',
    status: 'Preferred',
  },
  {
    id: 2,
    company: 'City Group (Teer)',
    contactPerson: 'Kamrul Hasan',
    phone: '01819-775510',
    email: 'sales@citygroup.com.bd',
    categories: 'Edible Oil, Sugar, Flour',
    payable: 18500,
    openOrders: 1,
    leadTime: '1 Day',
    status: 'Preferred',
  },
  {
    id: 3,
    company: 'Unilever Bangladesh Ltd.',
    contactPerson: 'Nusrat Jahan',
    phone: '01977-112233',
    email: 'distribution@unilever.com',
    categories: 'Personal Care, Cleaners',
    payable: 64000,
    openOrders: 3,
    leadTime: '3 Days',
    status: 'Active',
  },
  {
    id: 4,
    company: 'Ispahani Tea Ltd.',
    contactPerson: 'Anwar Hossain',
    phone: '01611-884433',
    email: 'tea.trade@ispahanibd.com',
    categories: 'Beverages',
    payable: 0,
    openOrders: 0,
    leadTime: '2 Days',
    status: 'Active',
  },
  {
    id: 5,
    company: 'Arla Foods (Dano)',
    contactPerson: 'Tariqul Islam',
    phone: '01712-445566',
    email: 'dairy.supply@arlafoods.com',
    categories: 'Dairy, Milk Powder',
    payable: 28000,
    openOrders: 1,
    leadTime: '4 Days',
    status: 'Active',
  },
];

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState(INITIAL_SUPPLIERS);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    company: '',
    contactPerson: '',
    phone: '',
    email: '',
    categories: '',
    payable: '',
  });

  // Calculate metrics
  const totalSuppliers = suppliers.length;
  const totalPayable = suppliers.reduce((sum, s) => sum + s.payable, 0);
  const totalOpenOrders = suppliers.reduce((sum, s) => sum + s.openOrders, 0);

  const filteredSuppliers = suppliers.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    return (
      !q ||
      s.company.toLowerCase().includes(q) ||
      s.contactPerson.toLowerCase().includes(q) ||
      s.categories.toLowerCase().includes(q)
    );
  });

  const handleSaveSupplier = (e) => {
    e.preventDefault();
    if (!formData.company || !formData.phone) {
      alert('Please fill company name and phone');
      return;
    }

    const newSupplier = {
      id: Date.now(),
      company: formData.company,
      contactPerson: formData.contactPerson || 'Account Rep',
      phone: formData.phone,
      email: formData.email || 'vendor@example.com',
      categories: formData.categories || 'FMCG Goods',
      payable: Number(formData.payable) || 0,
      openOrders: 0,
      leadTime: '2 Days',
      status: 'Active',
    };

    setSuppliers([...suppliers, newSupplier]);
    setIsAddModalOpen(false);
    setFormData({ company: '', contactPerson: '', phone: '', email: '', categories: '', payable: '' });
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title="Supplier & Vendor Directory"
        subtitle="Manage wholesale FMCG distributors, purchase payables, and delivery lead times."
        badge="Supply Chain"
        breadcrumbs={[{ label: 'Suppliers' }]}
      >
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </button>
      </PageHeader>

      {/* 2. Supplier Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Suppliers"
          value={totalSuppliers}
          icon={Building2}
          colorScheme="blue"
          trend={{
            value: 'Verified',
            isPositive: true,
            label: 'corporate distributors',
          }}
          badge="Vendors"
        />

        <StatCard
          title="Pending Payables"
          value={`৳${totalPayable.toLocaleString()}`}
          icon={CreditCard}
          colorScheme="amber"
          trend={{
            value: 'Due to Vendors',
            isPositive: false,
            label: 'across all accounts',
          }}
          badge="Payables"
        />

        <StatCard
          title="Open Purchase Orders"
          value={totalOpenOrders}
          icon={Truck}
          colorScheme="indigo"
          trend={{
            value: 'In transit',
            isPositive: true,
            label: 'scheduled deliveries',
          }}
          badge="Inward PO"
        />

        <StatCard
          title="Average Lead Time"
          value="2.2 Days"
          icon={Clock}
          colorScheme="emerald"
          trend={{
            value: 'Express SLA',
            isPositive: true,
            label: 'order to shelf',
          }}
          badge="Delivery"
        />
      </div>

      {/* 3. Supplier Directory Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by company, contact person, or category..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>
        </div>

        {/* Responsive Table */}
        <div className="-mx-5 px-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                <th className="py-3 pl-3">Company & Partner</th>
                <th className="py-3">Contact Person</th>
                <th className="py-3">Phone & Email</th>
                <th className="py-3">Supplied Categories</th>
                <th className="py-3 text-right">Outstanding Payable</th>
                <th className="py-3 text-center">Open POs</th>
                <th className="py-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSuppliers.map((sup) => (
                <tr key={sup.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-3">
                    <div className="font-semibold text-slate-900">{sup.company}</div>
                    <div className="text-[11px] text-slate-400">Lead time: {sup.leadTime}</div>
                  </td>
                  <td className="py-3.5 text-xs text-slate-700 font-medium">
                    {sup.contactPerson}
                  </td>
                  <td className="py-3.5 text-xs font-mono text-slate-600">
                    <div className="flex items-center gap-1">
                      <Phone className="h-3 w-3 text-slate-400" />
                      {sup.phone}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Mail className="h-3 w-3 text-slate-400" />
                      {sup.email}
                    </div>
                  </td>
                  <td className="py-3.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                      <Layers className="h-3 w-3 text-slate-400" />
                      {sup.categories}
                    </span>
                  </td>
                  <td className="py-3.5 text-right font-mono font-bold text-slate-900">
                    {sup.payable > 0 ? (
                      <span className="text-amber-700 bg-amber-50 border border-amber-200/80 rounded-md px-2 py-0.5 text-xs">
                        ৳{sup.payable.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-600 font-medium">৳0 (Clear)</span>
                    )}
                  </td>
                  <td className="py-3.5 text-center font-semibold text-slate-700">
                    {sup.openOrders}
                  </td>
                  <td className="py-3.5 pr-3 text-right">
                    <button
                      type="button"
                      onClick={() => alert(`Create PO for ${sup.company}`)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                      New PO
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Supplier Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Vendor / Supplier"
        subtitle="Register distributor, representative contacts, and credit terms."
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
              onClick={handleSaveSupplier}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Save Vendor
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Brand Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Square Consumer Products Ltd."
              value={formData.company}
              onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
              <input
                type="text"
                placeholder="Representative name"
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                placeholder="01711-******"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                placeholder="vendor@mail.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Payable (৳)</label>
              <input
                type="number"
                placeholder="0"
                value={formData.payable}
                onChange={(e) => setFormData({ ...formData, payable: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
