import React from 'react';
import { Receipt, ArrowUpRight } from 'lucide-react';

/**
 * Realistic Mock Data for Recent Sales (Frontend Demo)
 */
const MOCK_SALES = [
  {
    invoiceId: 'INV-2026-0104',
    customer: 'Rahim Chowdhury',
    phone: '01711-***892',
    date: '19 Nov, 04:45 PM',
    amount: '৳4,850',
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0103',
    customer: 'Fatima Akter',
    phone: '01819-***431',
    date: '19 Nov, 03:20 PM',
    amount: '৳1,200',
    status: 'Pending',
  },
  {
    invoiceId: 'INV-2026-0102',
    customer: 'Tanvir Enterprise',
    phone: '01912-***775',
    date: '19 Nov, 02:10 PM',
    amount: '৳12,650',
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0101',
    customer: 'Kazi Nazmul Huda',
    phone: '01678-***120',
    date: '19 Nov, 12:40 PM',
    amount: '৳3,400',
    status: 'Partial',
  },
  {
    invoiceId: 'INV-2026-0100',
    customer: 'Sadia Islam',
    phone: '01755-***908',
    date: '19 Nov, 11:15 AM',
    amount: '৳3,350',
    status: 'Paid',
  },
];

/**
 * Status Badge helper
 */
function StatusBadge({ status }) {
  const styles = {
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200/80',
    Partial: 'bg-blue-50 text-blue-700 border-blue-200/80',
  };

  const styleClass = styles[status] || 'bg-slate-50 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${styleClass}`}
    >
      {status}
    </span>
  );
}

/**
 * Recent Sales Component for Dashboard Overview
 *
 * @param {Object} props
 * @param {Array} [props.sales=MOCK_SALES] - Sales records to render
 * @param {Function} [props.onViewAll] - Optional click handler for viewing all transactions
 */
export default function RecentSales({ sales = MOCK_SALES, onViewAll }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      {/* Component Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Recent Sales</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Demo
              </span>
            </div>
            <p className="text-xs text-slate-500">Latest transactions across all registers</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onViewAll) {
              onViewAll();
            } else {
              alert('UI Preview: Redirect to full Sales Report page.');
            }
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 self-start sm:self-auto transition-colors"
        >
          <span>View All Sales</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Responsive Table Container (scrollable without page blowout) */}
      <div className="mt-4 -mx-5 px-5 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="pb-3 pl-1 font-semibold">Invoice ID</th>
              <th className="pb-3 font-semibold">Customer</th>
              <th className="pb-3 font-semibold">Date</th>
              <th className="pb-3 text-right font-semibold">Amount</th>
              <th className="pb-3 text-center font-semibold">Payment Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {sales.map((sale) => (
              <tr
                key={sale.invoiceId}
                className="hover:bg-slate-50/70 transition-colors group"
              >
                <td className="py-3 pl-1 font-mono text-xs font-medium text-slate-800">
                  {sale.invoiceId}
                </td>
                <td className="py-3 font-medium text-slate-900">
                  <div>{sale.customer}</div>
                  <div className="text-[11px] text-slate-400 font-normal">{sale.phone}</div>
                </td>
                <td className="py-3 text-xs text-slate-500">{sale.date}</td>
                <td className="py-3 text-right font-semibold text-slate-900 font-mono">
                  {sale.amount}
                </td>
                <td className="py-3 text-center">
                  <StatusBadge status={sale.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
