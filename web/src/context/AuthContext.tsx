import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '../types';
import { api, ApiError } from '../services/api';
import { portalAccessError, portalRole, portalStorage, tokenKey, userKey } from '../services/portal';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAdmin: boolean;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  registerAdmin: (data: { name: string; email: string; password: string; phone?: string }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function logout() {
    portalStorage.removeItem(tokenKey);
    portalStorage.removeItem(userKey);
    setUser(null);
    setToken(null);
  }

  useEffect(() => {
    let active = true;
    const savedToken = portalStorage.getItem(tokenKey);
    if (!savedToken) {
      setLoading(false);
      return;
    }
    api.me().then((currentUser) => {
      if (!active) return;
      if (!currentUser.active || currentUser.role !== portalRole) {
        logout();
        return;
      }
      setToken(savedToken);
      setUser(currentUser);
    }).catch(() => {
      if (active) logout();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let pending = false;
    async function revalidate() {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        const current = await api.me();
        if (active && (!current.active || current.role !== portalRole)) logout();
      } catch (error) {
        if (active && error instanceof ApiError && error.status === 401) logout();
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(revalidate, 30_000);
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === portalStorage && (event.key === tokenKey || event.key === null)) window.location.reload();
    };
    document.addEventListener('visibilitychange', revalidate);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', revalidate);
      window.removeEventListener('storage', onStorage);
    };
  }, [token]);

  function acceptSession(session: { token: string; user: User }) {
    if (session.user.role !== portalRole) throw new Error(portalAccessError);
    portalStorage.setItem(tokenKey, session.token);
    setToken(session.token);
    setUser(session.user);
  }

  const login: AuthContextType['login'] = async (credentials) => acceptSession(await api.login(credentials));
  const registerAdmin: AuthContextType['registerAdmin'] = async (data) => {
    if (portalRole !== 'ADMIN') throw new Error(portalAccessError);
    acceptSession(await api.registerAdmin(data));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, isAdmin: user?.role === 'ADMIN', login, registerAdmin, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
