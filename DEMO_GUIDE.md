# KenaBecha — Public Demo & Classroom Bug-Bounty Guide

## 1. Separate Demo Database Setup
Never connect a public demo deployment to your real production database.

1. Create an isolated MySQL database:
   ```sql
   CREATE DATABASE kenabecha_demo;
   ```
2. Configure `backend/.env` for the demo instance:
   ```env
   DB_NAME=kenabecha_demo
   DEMO_MODE=true
   DEMO_USER_EMAIL=demo@kenabecha.local
   ```
3. Run the migration on `kenabecha_demo`:
   ```bash
   node --env-file=backend/.env backend/scripts/runMigration.js
   ```
4. Create a **limited-permission** demo account (`manager`, `cashier`, or `inventory_staff` — **never** `super_admin` or `admin`). The backend explicitly rejects `demo-login` if the configured user is an admin or super admin.

## 2. Safe Demo Data Reset
Because `kenabecha_demo` is isolated from `kenabecha_db`, you can safely reset demo data anytime by truncating transactional tables (`sales`, `sale_items`, `payments`, `sale_returns`, `sale_return_items`, `purchases`, `purchase_items`, `stock_movements`, `user_sessions`, `audit_logs`) on `kenabecha_demo` only.

## 3. Authorized Classroom Bug-Bounty Scope
**In Scope**
- UI/UX bugs, responsive layout issues, and Bangla/English translation issues
- Functional bugs in POS checkout, inventory adjustments, purchases, returns, and reports
- Authorization / RBAC bypass attempts using the demo account (`HTTP 401/403` verification)
- Validation edge cases (negative quantities, overpayments, duplicate submissions)

**Out of Scope**
- Denial-of-service (DoS) or aggressive load testing
- Accessing real databases, host machine files, or environment secrets
- Attacking third-party services or classmates' devices
