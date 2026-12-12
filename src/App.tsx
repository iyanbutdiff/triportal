import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';

import Landing     from './pages/Landing';
import Login       from './pages/Login';
import Register    from './pages/Register';

import Dashboard   from './pages/admin/Dashboard';
import Operators   from './pages/admin/Operators';
import Drivers     from './pages/admin/Drivers';
import Permits     from './pages/admin/Permits';
import Payments    from './pages/admin/Payments';
import SMS         from './pages/admin/SMS';
import Reports     from './pages/admin/Reports';
import Settings    from './pages/admin/Settings';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/"         element={<Landing />} />
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Admin (protected) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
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

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
