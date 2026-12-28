# KenaBecha — Retail Management & POS System

KenaBecha is a full-stack Point of Sale (POS) and retail management system built for Bangladeshi businesses with bilingual (**English / বাংলা**) support.

## Key Features
- **Point of Sale (POS)**: Live product lookup, hardware & mobile camera barcode scanning (`@zxing/browser`), walk-in and registered customer checkout, Cash/bKash/Nagad/Card/Baki (Full & Partial) payments, printable thermal/A4 receipts, and mobile bottom-sheet cart.
- **Sales, Returns & Baki Khata**: Live Sales History, Invoice Search autocomplete, partial/full due collection, complete payment history, and transactional Sales Returns & Refunds (`Good` restock vs `Damaged`).
- **Inventory & Catalog**: Verified 316-product Bangladesh FMCG catalog import, live low-stock/out-of-stock alerts with filtered Inventory navigation, transactional stock adjustments, and movement audit logs.
- **Suppliers & Purchases**: Supplier CRUD with live autocomplete search, multi-item Purchase Orders (Full/Partial/Due), automatic stock & cost updates, supplier due payments, payment history, and Supplier Ledger.
- **Customers & Analytics**: Customer management with live purchase/payment/due totals, Sales & Financial Reports (ex-VAT revenue, COGS, profit minus returns, CSV export), and live Business Dashboard.
- **Security & RBAC**: `bcrypt` password hashing, revocable MySQL-backed JWT sessions, `helmet`, rate limiting, restricted CORS, audit logs, 6 roles (`super_admin`, `admin`, `manager`, `cashier`, `inventory_staff`, `accountant`), and Staff Management & Audit Logs UI.
- **Bilingual Support**: Centralized English / বাংলা i18n with `localStorage` persistence and `Noto Sans Bengali`.

## Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, React Router, Lucide React, `@zxing/browser`
- **Backend**: Node.js, Express.js, MySQL (`mysql2`), `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`

## Setup & Installation

### 1. Environment Variables
Copy the example files and fill in your local values:
```bash
cp .env.example .env.local
cp backend/.env.example backend/.env
```

### 2. Install Dependencies
```bash
npm install
npm --prefix backend install
```

### 3. Database Migration & Initial Super Admin
```bash
node --env-file=backend/.env backend/scripts/runMigration.js
node --env-file=backend/.env backend/scripts/createSuperAdmin.js
```

### 4. Run the Application
Start the backend:
```bash
node --env-file=backend/.env backend/server.js
```
Start the frontend (in a separate terminal):
```bash
npm run dev
```

## Verification & Build
```bash
node --test backend/tests/duePaymentRegression.test.js
npm run lint
npm run build
```
