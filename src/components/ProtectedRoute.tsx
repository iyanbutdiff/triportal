import React from 'react';
import { Navigate } from 'react-router-dom';
import { getRoleHomePath, useAuth, type UserRole } from '../context/AuthContext';

interface Props { children: React.ReactNode; allowedRoles?: UserRole[]; }

const ProtectedRoute: React.FC<Props> = ({ children, allowedRoles }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }
  return <>{children}</>;
};

export default ProtectedRoute;
