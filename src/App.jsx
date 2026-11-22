import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';

// Application Module Pages
import Dashboard from './pages/dashboard/Dashboard';
import POS from './pages/pos/POS';
import Sales from './pages/sales/Sales';
import Products from './pages/products/Products';
import Inventory from './pages/inventory/Inventory';
import Customers from './pages/customers/Customers';
import Suppliers from './pages/suppliers/Suppliers';
import Reports from './pages/reports/Reports';
import Settings from './pages/settings/Settings';

/**
 * Enterprise Application Router Component
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="pos" element={<POS />} />
          <Route path="sales" element={<Sales />} />
          <Route path="products" element={<Products />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="customers" element={<Customers />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          {/* Catch-all redirect to Dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
