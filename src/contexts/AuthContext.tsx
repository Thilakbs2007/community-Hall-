import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '@/services/api';
import type { DemoAccount, UserProfile } from '@/types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  mode: 'supabase' | 'demo' | 'offline' | 'loading';
  demoAccounts: DemoAccount[];
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: { full_name: string; email: string; phone?: string; password: string }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'supabase' | 'demo' | 'offline' | 'loading'>('loading');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  const bootstrap = useCallback(async () => {
    try {
      const status = await api.status();
      setMode(status.mode);
      setDemoAccounts(status.demoAccounts || []);
    } catch {
      setMode('offline');
    }

    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.me();
      setUser(res.user);
      setMode(res.mode);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    setMode(res.mode);
    return res.user;
  };

  const register = async (payload: { full_name: string; email: string; phone?: string; password: string }) => {
    const res = await api.register(payload);
    setStoredToken(res.token);
    setUser(res.user);
    setMode(res.mode);
    return res.user;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore network error on sign-out
    }
    setStoredToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!getStoredToken()) return;
    const res = await api.me();
    setUser(res.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, mode, demoAccounts, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
