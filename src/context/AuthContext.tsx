import React, { createContext, useContext, useState } from 'react';

export type UserRole = 'admin' | 'staff' | 'operator' | 'driver';

export interface User {
  id: number | string;
  name: string;
  email: string;
  role: UserRole;
  operator_id?: number | string | null;
  driver_id?: number | string | null;
}

export const getRoleHomePath = (role: UserRole): string => {
  if (role === 'admin' || role === 'staff') return '/admin/dashboard';
  return `/${role}/dashboard`;
};

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ success: boolean; message: string }>;
  completeGoogleLogin: () => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('triportal_user');
      const token = localStorage.getItem('triportal_token');
      if (!stored || !token) throw new Error('No saved session');
      const parsed = JSON.parse(stored) as User;
      const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { role?: UserRole; exp?: number };
      if (!parsed.role || claims.role !== parsed.role || (claims.exp && claims.exp * 1000 <= Date.now())) {
        throw new Error('Saved session is stale');
      }
      return parsed;
    } catch {
      localStorage.removeItem('triportal_user');
      localStorage.removeItem('triportal_token');
      return null;
    }
  });

  const login = async (email: string, password: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({})) as { user?: User; token?: string; error?: string };
      if (!res.ok || !body.user || !body.token) {
        return { success: false, message: body.error || 'Invalid email or password.' };
      }
      setUser(body.user);
      localStorage.setItem('triportal_user', JSON.stringify(body.user));
      localStorage.setItem('triportal_token', body.token);
      return { success: true, message: 'Login successful.' };
    } catch {
      return { success: false, message: 'Unable to reach the authentication service.' };
    }
  };

  const completeGoogleLogin = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/auth/google/session', { credentials: 'include' });
      const body = await res.json().catch(() => ({})) as { user?: User; token?: string; error?: string };
      if (!res.ok || !body.user || !body.token) {
        return { success: false, message: body.error || 'Google sign-in could not be completed.' };
      }
      setUser(body.user);
      localStorage.setItem('triportal_user', JSON.stringify(body.user));
      localStorage.setItem('triportal_token', body.token);
      return { success: true, message: 'Google sign-in successful.' };
    } catch {
      return { success: false, message: 'Unable to reach the authentication service.' };
    }
  };

  const logout = (): void => {
    setUser(null);
    localStorage.removeItem('triportal_user');
    localStorage.removeItem('triportal_token');
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      completeGoogleLogin,
      logout,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin' || user?.role === 'staff',
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export default AuthContext;
