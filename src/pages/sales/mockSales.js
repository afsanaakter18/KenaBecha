/**
 * Realistic Bangladeshi Retail Sales Demo Dataset (Frontend Only)
 * All figures are in BDT (৳) with 5% standard retail VAT.
 */

function buildTransaction({
  invoiceId,
  dateISO,
  dateDisplay,
  timeDisplay,
  cashier,
  outlet = 'Mirpur-10 Main Outlet, Dhaka',
  customer,
  items,
  discountPercent = 0,
  paymentMethod,
  status,
  amountPaid,
}) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = Math.round(taxableAmount * 0.05);
  const totalPayable = taxableAmount + taxAmount;
  const resolvedPaid =
    amountPaid !== undefined
      ? amountPaid
      : status === 'Paid'
        ? totalPayable
        : status === 'Cancelled'
          ? 0
          : 0;
  const dueAmount = status === 'Cancelled' ? 0 : Math.max(0, totalPayable - resolvedPaid);

  const transactionId = `TXN-${String(invoiceId || '').replace(/^INV-/i, '')}`;

  return {
    transactionId,
    invoiceId,
    dateISO,
    dateDisplay,
    timeDisplay,
    fullDateTime: `${dateDisplay}, ${timeDisplay}`,
    cashier,
    outlet,
    customer,
    items,
    totalItemsCount: items.reduce((sum, item) => sum + item.qty, 0),
    subtotal,
    discountPercent,
    discountAmount,
    taxAmount,
    totalPayable,
    paymentMethod,
    status,
    amountPaid: resolvedPaid,
    dueAmount,
  };
}

export const INITIAL_SALES_TRANSACTIONS = [
  buildTransaction({
    invoiceId: 'INV-2026-1048',
    dateISO: '2026-11-22',
    dateDisplay: '22 Nov 2026',
    timeDisplay: '08:45 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Rahim Chowdhury',
      phone: '01711-482892',
      address: 'Road 4, Mirpur-10, Dhaka',
    },
    items: [
      { id: 'p1', sku: 'KB-RICE-001', name: 'Miniket Rice Premium (5kg)', qty: 2, unitPrice: 390 },
      { id: 'p2', sku: 'KB-OIL-002', name: 'Rupchanda Soybean Oil (5L)', qty: 1, unitPrice: 860 },
      { id: 'p4', sku: 'KB-DAIR-004', name: 'Dano Milk Powder (500g)', qty: 2, unitPrice: 440 },
    ],
    discountPercent: 2,
    paymentMethod: 'Cash',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1047',
    dateISO: '2026-11-22',
    dateDisplay: '22 Nov 2026',
    timeDisplay: '07:15 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Fatima Akter',
      phone: '01819-223431',
      address: 'Pallabi Block-C, Mirpur, Dhaka',
    },
    items: [
      { id: 'p5', sku: 'KB-BEV-005', name: 'Ispahani Mirzapore Tea (400g)', qty: 2, unitPrice: 230 },
      { id: 'p3', sku: 'KB-GROC-003', name: 'Fresh Refined Sugar (1kg)', qty: 3, unitPrice: 135 },
      { id: 'p6', sku: 'KB-SNK-006', name: 'Olympic Energy Plus Biscuit', qty: 4, unitPrice: 65 },
    ],
    discountPercent: 0,
    paymentMethod: 'bKash',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1046',
    dateISO: '2026-11-22',
    dateDisplay: '22 Nov 2026',
    timeDisplay: '05:30 PM',
    cashier: 'Mehedi Hasan (Counter 02)',
    customer: {
      name: 'Tanvir Enterprise',
      phone: '01912-887775',
      address: 'Kazipara Bus Stand, Dhaka',
    },
    items: [
      { id: 'p1', sku: 'KB-RICE-001', name: 'Miniket Rice Premium (5kg)', qty: 10, unitPrice: 390 },
      { id: 'p2', sku: 'KB-OIL-002', name: 'Rupchanda Soybean Oil (5L)', qty: 6, unitPrice: 860 },
      { id: 'p10', sku: 'KB-HOME-010', name: 'Surf Excel Detergent (1kg)', qty: 5, unitPrice: 245 },
    ],
    discountPercent: 5,
    paymentMethod: 'Baki',
    status: 'Partial',
    amountPaid: 5000,
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1045',
    dateISO: '2026-11-22',
    dateDisplay: '22 Nov 2026',
    timeDisplay: '03:10 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Walk-in Customer',
      phone: 'N/A',
      address: 'Counter Walk-in',
    },
    items: [
      { id: 'p7', sku: 'KB-CARE-007', name: 'Sunsilk Black Shine Shampoo (375ml)', qty: 1, unitPrice: 410 },
      { id: 'p8', sku: 'KB-CARE-008', name: 'Lux Soft Touch Soap (150g)', qty: 3, unitPrice: 75 },
      { id: 'p9', sku: 'KB-CARE-009', name: 'Pepsodent Germicheck Toothpaste (200g)', qty: 1, unitPrice: 165 },
    ],
    discountPercent: 0,
    paymentMethod: 'Cash',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1044',
    dateISO: '2026-11-21',
    dateDisplay: '21 Nov 2026',
    timeDisplay: '08:20 PM',
    cashier: 'Mehedi Hasan (Counter 02)',
    customer: {
      name: 'Kazi Nazmul Huda',
      phone: '01678-554120',
      address: 'Senpara Parbata, Mirpur',
    },
    items: [
      { id: 'p11', sku: 'KB-RICE-011', name: 'Pran Chinigura Aromatic Rice (1kg)', qty: 4, unitPrice: 175 },
      { id: 'p2', sku: 'KB-OIL-002', name: 'Rupchanda Soybean Oil (5L)', qty: 2, unitPrice: 860 },
      { id: 'p12', sku: 'KB-GROC-012', name: 'ACI Pure Vacuum Salt (1kg)', qty: 2, unitPrice: 42 },
    ],
    discountPercent: 0,
    paymentMethod: 'Card',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1043',
    dateISO: '2026-11-21',
    dateDisplay: '21 Nov 2026',
    timeDisplay: '06:05 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Al-Hasan Super Store',
      phone: '01844-332199',
      address: 'Mirpur-1 Bazar Road, Dhaka',
    },
    items: [
      { id: 'p4', sku: 'KB-DAIR-004', name: 'Dano Milk Powder (500g)', qty: 8, unitPrice: 440 },
      { id: 'p5', sku: 'KB-BEV-005', name: 'Ispahani Mirzapore Tea (400g)', qty: 10, unitPrice: 230 },
    ],
    discountPercent: 3,
    paymentMethod: 'Baki',
    status: 'Pending',
    amountPaid: 0,
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1042',
    dateISO: '2026-11-21',
    dateDisplay: '21 Nov 2026',
    timeDisplay: '02:40 PM',
    cashier: 'Mehedi Hasan (Counter 02)',
    customer: {
      name: 'Sadia Islam',
      phone: '01755-908112',
      address: 'Section 11, Mirpur, Dhaka',
    },
    items: [
      { id: 'p7', sku: 'KB-CARE-007', name: 'Sunsilk Black Shine Shampoo (375ml)', qty: 2, unitPrice: 410 },
      { id: 'p10', sku: 'KB-HOME-010', name: 'Surf Excel Detergent (1kg)', qty: 2, unitPrice: 245 },
      { id: 'p6', sku: 'KB-SNK-006', name: 'Olympic Energy Plus Biscuit', qty: 3, unitPrice: 65 },
    ],
    discountPercent: 0,
    paymentMethod: 'Nagad',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1041',
    dateISO: '2026-11-20',
    dateDisplay: '20 Nov 2026',
    timeDisplay: '07:50 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Mahmudul Hasan',
      phone: '01722-619044',
      address: 'Shewrapara, Mirpur, Dhaka',
    },
    items: [
      { id: 'p1', sku: 'KB-RICE-001', name: 'Miniket Rice Premium (5kg)', qty: 3, unitPrice: 390 },
      { id: 'p3', sku: 'KB-GROC-003', name: 'Fresh Refined Sugar (1kg)', qty: 2, unitPrice: 135 },
    ],
    discountPercent: 0,
    paymentMethod: 'Cash',
    status: 'Paid',
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1040',
    dateISO: '2026-11-20',
    dateDisplay: '20 Nov 2026',
    timeDisplay: '04:15 PM',
    cashier: 'Mehedi Hasan (Counter 02)',
    customer: {
      name: 'Nusrat Jahan',
      phone: '01918-772301',
      address: 'Mirpur DOHS, Dhaka',
    },
    items: [
      { id: 'p2', sku: 'KB-OIL-002', name: 'Rupchanda Soybean Oil (5L)', qty: 1, unitPrice: 860 },
      { id: 'p8', sku: 'KB-CARE-008', name: 'Lux Soft Touch Soap (150g)', qty: 4, unitPrice: 75 },
    ],
    discountPercent: 0,
    paymentMethod: 'bKash',
    status: 'Cancelled',
    amountPaid: 0,
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1039',
    dateISO: '2026-11-19',
    dateDisplay: '19 Nov 2026',
    timeDisplay: '06:35 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Shakib Traders',
      phone: '01811-504922',
      address: 'Mirpur-6 Kacha Bazar, Dhaka',
    },
    items: [
      { id: 'p1', sku: 'KB-RICE-001', name: 'Miniket Rice Premium (5kg)', qty: 5, unitPrice: 390 },
      { id: 'p11', sku: 'KB-RICE-011', name: 'Pran Chinigura Aromatic Rice (1kg)', qty: 6, unitPrice: 175 },
      { id: 'p12', sku: 'KB-GROC-012', name: 'ACI Pure Vacuum Salt (1kg)', qty: 10, unitPrice: 42 },
    ],
    discountPercent: 2,
    paymentMethod: 'Baki',
    status: 'Partial',
    amountPaid: 2000,
  }),
  buildTransaction({
    invoiceId: 'INV-2026-1038',
    dateISO: '2026-11-19',
    dateDisplay: '19 Nov 2026',
    timeDisplay: '01:25 PM',
    cashier: 'Ariful Islam (Counter 01)',
    customer: {
      name: 'Walk-in Customer',
      phone: 'N/A',
      address: 'Counter Walk-in',
    },
    items: [
      { id: 'p5', sku: 'KB-BEV-005', name: 'Ispahani Mirzapore Tea (400g)', qty: 1, unitPrice: 230 },
      { id: 'p9', sku: 'KB-CARE-009', name: 'Pepsodent Germicheck Toothpaste (200g)', qty: 2, unitPrice: 165 },
      { id: 'p6', sku: 'KB-SNK-006', name: 'Olympic Energy Plus Biscuit', qty: 2, unitPrice: 65 },
    ],
    discountPercent: 0,
    paymentMethod: 'Cash',
    status: 'Paid',
  }),
];
