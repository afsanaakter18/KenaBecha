import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';

// Application Module Pages
import Dashboard from './pages/dashboard/Dashboard';
import POS from './pages/pos/POS';
import Sales from './pages/sales/Sales';
import Returns from './pages/returns/Returns';
import Products from './pages/products/Products';
import Inventory from './pages/inventory/Inventory';
import Customers from './pages/customers/Customers';
import Suppliers from './pages/suppliers/Suppliers';
import Reports from './pages/reports/Reports';
import Settings from './pages/settings/Settings';
import Login from './pages/auth/Login';
import Unauthorized from './pages/auth/Unauthorized';
import ProtectedRoute from './components/auth/ProtectedRoute';

/**
 * Enterprise Application Router Component
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route
            path="dashboard"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'accountant']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="pos"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'cashier']}>
                <POS />
              </ProtectedRoute>
            }
          />
          <Route
            path="sales"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'cashier', 'accountant']}>
                <Sales />
              </ProtectedRoute>
            }
          />
          <Route
            path="returns"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'cashier', 'accountant']}>
                <Returns />
              </ProtectedRoute>
            }
          />
          <Route
            path="products"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'inventory_staff', 'cashier', 'accountant']}>
                <Products />
              </ProtectedRoute>
            }
          />
          <Route
            path="inventory"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'inventory_staff', 'accountant']}>
                <Inventory />
              </ProtectedRoute>
            }
          />
          <Route
            path="customers"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'cashier', 'accountant']}>
                <Customers />
              </ProtectedRoute>
            }
          />
          <Route
            path="suppliers"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'inventory_staff', 'accountant']}>
                <Suppliers />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin', 'manager', 'accountant']}>
                <Reports />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route path="unauthorized" element={<Unauthorized />} />
          {/* Catch-all redirect to Dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
