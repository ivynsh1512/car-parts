'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, setStoredToken } from '@/lib/api';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  roleName: string;
  maxDiscountPct: number;
  monthlyTarget: number;
  avatarColor: string;
  permissions: Record<string, boolean>;
}

interface AuthContextValue {
  user: AuthUser | null;
  approvalsCount: number;
  loading: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  clearUser: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  approvalsCount: 0,
  loading: true,
  refreshUser: async () => null,
  clearUser: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [approvalsCount, setApprovalsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const r = await apiFetch('/api/auth/me');
      if (r.status === 401) {
        setStoredToken('');
        setUser(null);
        setLoading(false);
        return null;
      }
      const d = await r.json();
      if (d?.user) {
        setUser(d.user);
        setApprovalsCount(d.approvalsCount || 0);
        setLoading(false);
        return d.user as AuthUser;
      }
    } catch {
      // keep state
    }
    setLoading(false);
    return null;
  }, []);

  const clearUser = useCallback(() => {
    setStoredToken('');
    setUser(null);
    setApprovalsCount(0);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, approvalsCount, loading, refreshUser, clearUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
