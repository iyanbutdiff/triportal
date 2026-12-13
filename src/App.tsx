import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';

import Landing     from './pages/Landing';
import Login       from './pages/Login';
import Register    from './pages/Register';
import GoogleCallback from './pages/GoogleCallback';

import Dashboard   from './pages/admin/Dashboard';
import Operators   from './pages/admin/Operators';
import Drivers     from './pages/admin/Drivers';
import Permits     from './pages/admin/Permits';
import Payments    from './pages/admin/Payments';
import SMS         from './pages/admin/SMS';
import Reports     from './pages/admin/Reports';
import Settings    from './pages/admin/Settings';
import AccountDashboard from './pages/AccountDashboard';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/"         element={<Landing />} />
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth/google/callback" element={<GoogleCallback />} />

          {/* Admin (protected) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'staff']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index          element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard"    element={<Dashboard />} />
            <Route path="operators"    element={<Operators />} />
            <Route path="drivers"      element={<Drivers />} />
            <Route path="permits"      element={<Permits />} />
            <Route path="payments"     element={<Payments />} />
            <Route path="sms"          element={<SMS />} />
            <Route path="reports"      element={<Reports />} />
            <Route path="settings"     element={<Settings />} />
          </Route>

          <Route path="/operator" element={
            <ProtectedRoute allowedRoles={['operator']}><Navigate to="/operator/dashboard" replace /></ProtectedRoute>
          } />
          <Route path="/operator/dashboard" element={
            <ProtectedRoute allowedRoles={['operator']}><AccountDashboard /></ProtectedRoute>
          } />
          <Route path="/driver" element={
            <ProtectedRoute allowedRoles={['driver']}><Navigate to="/driver/dashboard" replace /></ProtectedRoute>
          } />
          <Route path="/driver/dashboard" element={
            <ProtectedRoute allowedRoles={['driver']}><AccountDashboard /></ProtectedRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
