import type { Sale } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '../types';

export class SessionExpiredError extends Error {
  constructor() {
    super('Sua sessão expirou. Entre novamente para continuar.');
  }
}

export class RequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

let onUnauthorized: ((token: string) => Promise<void>) | undefined;

export function subscribeToUnauthorized(handler: (token: string) => Promise<void>) {
  onUnauthorized = handler;
  return () => {
    if (onUnauthorized === handler) onUnauthorized = undefined;
  };
}

async function checkSession(response: Response, token: string | null) {
  if (response.status === 401 && token) {
    await onUnauthorized?.(token);
    throw new SessionExpiredError();
  }
}

// URL padrão de produção (Render) ou IP local
export let API_BASE_URL = 'https://servih-sistema.onrender.com/api';

export async function setCustomApiUrl(url: string) {
  API_BASE_URL = url;
  await AsyncStorage.setItem('@servih:api_url', url);
}

export async function loadSavedApiUrl() {
  try {
    const saved = await AsyncStorage.getItem('@servih:api_url');
    if (saved) {
      API_BASE_URL = saved;
    }
  } catch {}
  return API_BASE_URL;
}

async function request<T>(endpoint: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const token = authenticated ? await AsyncStorage.getItem('@servih:token') : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  await checkSession(response, token);

  if (!response.ok) {
    let errorMsg = `Erro ${response.status}`;
    try {
      const err = await response.json();
      if (err.error) errorMsg = err.error;
    } catch {}
    throw new RequestError(errorMsg, response.status);
  }

  if (response.status === 204) return {} as T;
  return response.json();
}

interface SaleData {
  clientId?: string;
  newClient?: { name: string; phone?: string; document?: string; address?: string };
  items: { productId: string; quantity: number }[];
  paymentMethod: string;
  expectedTotalCents?: number;
  expectedUpdatedAt?: string;
  notes?: string;
}

export const mobileApi = {
  getAffiliateLink: () => request<{ url: string }>('/affiliates/me/link'),
  // Login
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, false),

  me: (signal: AbortSignal) => request<User>('/auth/me', { signal }),
  getMyMonthlyCommission: (signal?: AbortSignal) => request<{
    month: string;
    salesCount: number;
    commissionBps: number | null;
    commissionBaseCents: number;
    commissionCents: number | null;
  }>('/employees/me/commission', { signal }),

  // Produtos (Catálogo)
  getProducts: (search?: string, category?: string) => {
    const params = new URLSearchParams();
    params.append('activeOnly', 'true');
    if (search) params.append('search', search);
    if (category && category !== 'Todas') params.append('category', category);
    return request<any[]>(`/products?${params.toString()}`);
  },

  getCategories: () => request<string[]>('/products/categories'),

  // Clientes
  getClients: (search?: string) => {
    const params = search ? `?search=${encodeURIComponent(search)}` : '';
    return request<any[]>(`/clients${params}`);
  },

  createClient: (clientData: any) =>
    request<any>('/clients', {
      method: 'POST',
      body: JSON.stringify(clientData),
    }),

  // Vendas
  getCardFee: (signal?: AbortSignal) =>
    request<{ mode: 'NONE' | 'FIXED' | 'PERCENT'; value: number }>('/finance/card-fee', { signal }),

  sendPresence: () => request<void>('/employees/presence', { method: 'POST' }),
  getSale: (id: string) => request<Sale>(`/sales/${id}`),
  updateSale: (id: string, data: SaleData) => request<Sale>(`/sales/${id}`, {
    method: 'PUT', body: JSON.stringify(data)
  }),
  deleteSale: (id: string) => request<void>(`/sales/${id}`, { method: 'DELETE' }),
  createSale: (saleData: SaleData) =>
    request<any>('/sales', {
      method: 'POST',
      body: JSON.stringify(saleData),
    }),

  getMySales: (employeeId?: string) => {
    const query = employeeId ? `?employeeId=${employeeId}` : '';
    return request<any[]>(`/sales${query}`);
  },

  // Upload de Imagem no Mobile
  uploadImage: async (fileUri: string) => {
    const token = await AsyncStorage.getItem('@servih:token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const filename = fileUri.split('/').pop() || 'photo.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    const formData = new FormData();
    formData.append('image', {
      uri: fileUri,
      name: filename,
      type,
    } as any);

    const response = await fetch(`${API_BASE_URL}/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });

    await checkSession(response, token);

    if (!response.ok) {
      let errorMsg = 'Falha no upload da foto';
      try {
        const err = await response.json();
        if (err.error) errorMsg = err.error;
      } catch {}
      throw new Error(errorMsg);
    }

    return response.json() as Promise<{ url: string; filename: string }>;
  },

  getImageUrl: (path?: string | null) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
    return `${serverOrigin}${path.startsWith('/') ? '' : '/'}${path}`;
  },
};
