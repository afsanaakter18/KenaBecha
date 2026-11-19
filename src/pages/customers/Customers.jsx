import React, { useState, useMemo } from 'react';
import {
  Users,
  UserCheck,
  CreditCard,
  UserPlus,
  Search,
  Phone,
  Banknote,
} from 'lucide-react';
import { PageHeader, Modal } from '../../components/common';
import { StatCard } from '../../components/dashboard';

const INITIAL_CUSTOMERS = [
  {
    id: 1,
    name: 'Rahim Chowdhury',
    phone: '01711-482892',
    address: 'Mirpur-10, Dhaka',
    totalPurchases: 48500,
    totalOrders: 18,
    bakiBalance: 0,
    status: 'Active',
    lastPurchase: '19 Nov, 2026',
  },
  {
    id: 2,
    name: 'Fatima Akter',
    phone: '01819-223431',
    address: 'Pallabi, Mirpur, Dhaka',
    totalPurchases: 22400,
    totalOrders: 12,
    bakiBalance: 450,
    status: 'Baki Active',
    lastPurchase: '19 Nov, 2026',
  },
  {
    id: 3,
    name: 'Tanvir Enterprise',
    phone: '01912-887775',
    address: 'Kazipara Bus Stand, Dhaka',
    totalPurchases: 184500,
    totalOrders: 42,
    bakiBalance: 3200,
    status: 'Baki Active',
    lastPurchase: '18 Nov, 2026',
  },
  {
    id: 4,
    name: 'Kazi Nazmul Huda',
    phone: '01678-554120',
    address: 'Senpara Parbata, Mirpur',
    totalPurchases: 14200,
    totalOrders: 7,
    bakiBalance: 0,
    status: 'Active',
    lastPurchase: '17 Nov, 2026',
  },
  {
    id: 5,
    name: 'Sadia Islam',
    phone: '01755-908112',
    address: 'Section 11, Mirpur',
    totalPurchases: 9800,
    totalOrders: 5,
    bakiBalance: 0,
    status: 'Active',
    lastPurchase: '15 Nov, 2026',
  },
  {
    id: 6,
    name: 'Al-Hasan Super Store (Wholesale)',
    phone: '01844-332199',
    address: 'Mirpur-1, Dhaka',
    totalPurchases: 295000,
    totalOrders: 56,
    bakiBalance: 12500,
    status: 'Baki Active',
    lastPurchase: '12 Nov, 2026',
  },
];

export default function Customers() {
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBakiOnly, setFilterBakiOnly] = useState(false);

  // Modals
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [paymentCustomer, setPaymentCustomer] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    initialBaki: '',
  });

  // Calculate Metrics
  const totalCustomers = customers.length;
  const totalBakiOutstanding = useMemo(() => {
    return customers.reduce((sum, c) => sum + c.bakiBalance, 0);
  }, [customers]);
  const customersWithBaki = customers.filter((c) => c.bakiBalance > 0).length;

  // Filtered List
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q);

      const matchesBaki = !filterBakiOnly || c.bakiBalance > 0;
      return matchesSearch && matchesBaki;
    });
  }, [customers, searchQuery, filterBakiOnly]);

  // Handle Add Customer
  const handleSaveCustomer = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      alert('Please enter customer name and phone');
      return;
    }

    const newCust = {
      id: Date.now(),
      name: formData.name,
      phone: formData.phone,
      address: formData.address || 'Dhaka',
      totalPurchases: 0,
      totalOrders: 0,
      bakiBalance: Number(formData.initialBaki) || 0,
      status: Number(formData.initialBaki) > 0 ? 'Baki Active' : 'Active',
      lastPurchase: 'New Registered',
    };

    setCustomers([newCust, ...customers]);
    setIsAddCustomerOpen(false);
    setFormData({ name: '', phone: '', address: '', initialBaki: '' });
  };

  // Handle Receive Payment for Baki Khata
  const handleRecordPayment = (e) => {
    e.preventDefault();
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      alert('Please enter a valid received amount');
      return;
    }

    const amt = Number(paymentAmount);
    setCustomers(
      customers.map((c) =>
        c.id === paymentCustomer.id
          ? {
              ...c,
              bakiBalance: Math.max(0, c.bakiBalance - amt),
              status: c.bakiBalance - amt <= 0 ? 'Active' : 'Baki Active',
            }
          : c
      )
    );

    alert(`Received ৳${amt.toLocaleString()} from ${paymentCustomer.name}. Receipt logged.`);
    setPaymentCustomer(null);
    setPaymentAmount('');
  };

  return (
    <div className="space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Header */}
      <PageHeader
        title="Customer Management & Baki Khata"
        subtitle="Manage regular customers, transaction credit ledgers, and repayment history."
        badge="CRM & Ledger"
        breadcrumbs={[{ label: 'Customers' }]}
      >
        <button
          type="button"
          onClick={() => setIsAddCustomerOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Customer</span>
        </button>
      </PageHeader>

      {/* 2. Customer Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Customers"
          value={totalCustomers}
          icon={Users}
          colorScheme="blue"
          trend={{
            value: 'Registered',
            isPositive: true,
            label: 'in retail database',
          }}
          badge="CRM"
        />

        <StatCard
          title="Total Baki / Credit"
          value={`৳${totalBakiOutstanding.toLocaleString()}`}
          icon={CreditCard}
          colorScheme="amber"
          trend={{
            value: `${customersWithBaki} accounts`,
            isPositive: false,
            label: 'outstanding balance',
          }}
          badge="Receivables"
        />

        <StatCard
          title="Active This Month"
          value={totalCustomers}
          icon={UserCheck}
          colorScheme="emerald"
          trend={{
            value: '100% active',
            isPositive: true,
            label: 'repeat purchasers',
          }}
          badge="Loyalty"
        />

        <StatCard
          title="Collection Rate"
          value="92.4%"
          icon={Banknote}
          colorScheme="indigo"
          trend={{
            value: '+4.1%',
            isPositive: true,
            label: 'on-time credit payment',
          }}
          badge="Cash Flow"
        />
      </div>

      {/* 3. Customers Directory Table Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        {/* Search & Baki Filter Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customers by name, phone, or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterBakiOnly(!filterBakiOnly)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                filterBakiOnly
                  ? 'border-amber-300 bg-amber-50 text-amber-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Baki Accounts Only ({customersWithBaki})</span>
            </button>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="-mx-5 px-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                <th className="py-3 pl-3">Customer Name</th>
                <th className="py-3">Contact Phone</th>
                <th className="py-3">Address</th>
                <th className="py-3 text-center">Orders</th>
                <th className="py-3 text-right">Lifetime Spent</th>
                <th className="py-3 text-right">Baki Balance</th>
                <th className="py-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCustomers.map((cust) => (
                <tr key={cust.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-3">
                    <div className="font-semibold text-slate-900">{cust.name}</div>
                    <div className="text-[11px] text-slate-400">Last visited: {cust.lastPurchase}</div>
                  </td>
                  <td className="py-3.5 text-xs font-mono text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3 text-slate-400" />
                      {cust.phone}
                    </span>
                  </td>
                  <td className="py-3.5 text-xs text-slate-600 truncate max-w-[150px]">
                    {cust.address}
                  </td>
                  <td className="py-3.5 text-center font-semibold text-slate-700">
                    {cust.totalOrders}
                  </td>
                  <td className="py-3.5 text-right font-mono font-bold text-slate-900">
                    ৳{cust.totalPurchases.toLocaleString()}
                  </td>
                  <td className="py-3.5 text-right font-mono">
                    {cust.bakiBalance > 0 ? (
                      <span className="font-bold text-rose-600 bg-rose-50 border border-rose-200/80 rounded-md px-2 py-0.5 text-xs">
                        ৳{cust.bakiBalance.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-600 font-medium">৳0 (Clear)</span>
                    )}
                  </td>
                  <td className="py-3.5 pr-3 text-right">
                    {cust.bakiBalance > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentCustomer(cust);
                          setPaymentAmount(cust.bakiBalance.toString());
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                      >
                        <Banknote className="h-3 w-3" />
                        <span>Pay Baki</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => alert(`Customer profile: ${cust.name}`)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        Details
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Customer Modal */}
      <Modal
        isOpen={isAddCustomerOpen}
        onClose={() => setIsAddCustomerOpen(false)}
        title="Add Customer Profile"
        subtitle="Register regular retail shopper or wholesale account."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddCustomerOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCustomer}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Register Customer
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Mahbubur Rahman"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="text"
                required
                placeholder="01711-******"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Baki / Debt (৳)</label>
              <input
                type="number"
                placeholder="0"
                value={formData.initialBaki}
                onChange={(e) => setFormData({ ...formData, initialBaki: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address / Landmark</label>
            <input
              type="text"
              placeholder="e.g. House 14, Road 3, Mirpur-10"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </form>
      </Modal>

      {/* Receive Baki Payment Modal */}
      {paymentCustomer && (
        <Modal
          isOpen={true}
          onClose={() => setPaymentCustomer(null)}
          title={`Receive Baki Payment: ${paymentCustomer.name}`}
          subtitle={`Current Outstanding Debt: ৳${paymentCustomer.bakiBalance.toLocaleString()}`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setPaymentCustomer(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRecordPayment}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                Confirm Payment Receipt
              </button>
            </>
          }
        >
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Received (৳) *
              </label>
              <input
                type="number"
                required
                max={paymentCustomer.bakiBalance}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 font-mono text-lg font-bold focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <p className="text-xs text-slate-500">
              Payment will be credited directly to {paymentCustomer.name}&apos;s ledger.
            </p>
          </form>
        </Modal>
      )}
    </div>
  );
}
