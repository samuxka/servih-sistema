import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { mobileApi, loadSavedApiUrl } from '../services/api';

interface AuthContextData {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStorage() {
      try {
        await loadSavedApiUrl();
        const storedToken = await AsyncStorage.getItem('@servih:token');
        const storedUser = await AsyncStorage.getItem('@servih:user');

        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        }
      } catch (err) {
        console.error('Erro ao carregar dados salvos:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStorage();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await mobileApi.login(email.trim().toLowerCase(), password);
    setToken(data.token);
    setUser(data.user);
    await AsyncStorage.setItem('@servih:token', data.token);
    await AsyncStorage.setItem('@servih:user', JSON.stringify(data.user));
  };

  const logout = async () => {
    setUser(null);
    setToken(null);
    await AsyncStorage.removeItem('@servih:token');
    await AsyncStorage.removeItem('@servih:user');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
