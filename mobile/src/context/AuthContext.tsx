import React, { createContext, useCallback, useContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { mobileApi, loadSavedApiUrl, SessionExpiredError, subscribeToUnauthorized } from '../services/api';

interface AuthContextData {
  user: User | null;
  token: string | null;
  loading: boolean;
  sessionMessage: string;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');
  const currentToken = useRef<string | null>(null);

  const clearSession = useCallback(async (message = '') => {
    currentToken.current = null;
    setLoading(true);
    setUser(null);
    setToken(null);
    setSessionMessage(message);
    try {
      await AsyncStorage.multiRemove(['@servih:token', '@servih:user']);
    } catch (error) {
      console.warn('Não foi possível limpar a sessão salva:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const unsubscribe = subscribeToUnauthorized(async (rejectedToken) => {
      if (currentToken.current === rejectedToken) {
        await clearSession('Sua sessão expirou. Entre novamente para continuar.');
      }
    });

    async function loadStorage() {
      try {
        await loadSavedApiUrl();
        const storedToken = await AsyncStorage.getItem('@servih:token');
        const storedUser = await AsyncStorage.getItem('@servih:user');

        if (!active || !storedToken) return;
        currentToken.current = storedToken;
        const timeout = setTimeout(() => controller.abort(), 8000);
        const restoredUser = await mobileApi.me(controller.signal).catch((error: unknown) => {
          if (error instanceof SessionExpiredError || !storedUser) throw error;
          return JSON.parse(storedUser) as User;
        }).finally(() => clearTimeout(timeout));

        if (!active || currentToken.current !== storedToken) return;
        setToken(storedToken);
        setUser(restoredUser);
      } catch (err) {
        if (active && !(err instanceof SessionExpiredError)) {
          console.warn('Não foi possível restaurar a sessão:', err);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStorage();
    return () => {
      active = false;
      controller.abort();
      unsubscribe();
    };
  }, [clearSession]);

  const login = async (email: string, password: string) => {
    const data = await mobileApi.login(email.trim().toLowerCase(), password);
    await AsyncStorage.multiSet([
      ['@servih:token', data.token],
      ['@servih:user', JSON.stringify(data.user)]
    ]);
    currentToken.current = data.token;
    setToken(data.token);
    setUser(data.user);
    setSessionMessage('');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, sessionMessage, login, logout: () => clearSession() }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
