import type { CardFeeSettings, ClientReport, EmployeeReport, FinanceSale, FinanceTransaction, FinanceTransactionData, ProductDefaults, SiteSettings } from '../types';

const BASE_URL = import.meta.env.VITE_API_URL || 'https://servih-sistema.onrender.com/api';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('@servih:token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function toQueryString(params?: Record<string, any>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '' && val !== 'undefined') {
      searchParams.append(key, String(val));
    }
  }
  const str = searchParams.toString();
  return str ? `?${str}` : '';
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });

  if (!response.ok) {
    let errorMessage = `Erro ${response.status}: ${response.statusText}`;
    try {
      const errorData = await response.json();
      if (errorData.error) {
        errorMessage = errorData.error;
      }
    } catch {
      // Ignora erro de parse de JSON
    }
    throw new Error(errorMessage);
  }

  // Para responses 204 ou vazias
  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

export const api = {
  getSiteSettings: () => request<SiteSettings>('/site'),
  saveSiteSettings: (settings: SiteSettings) => request<SiteSettings>('/site', {
    method: 'PUT', body: JSON.stringify(settings),
  }),

  // Auth
  getSetupStatus: () => request<{ needsSetup: boolean; usersCount: number }>('/auth/setup-status'),
  registerAdmin: (data: { name: string; email: string; password: string; phone?: string }) =>
    request<{ token: string; user: any }>('/auth/register-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (credentials: { email: string; password: string }) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  me: () => request<any>('/auth/me'),

  // Funcionários
  getOnlineSellers: () => request<{ id: string; name: string }[]>('/employees/online'),
  getLatestSaleNumber: () => request<{ number: number }>('/sales/latest-number'),
  getEmployees: (params?: { search?: string; role?: string }) => {
    return request<any[]>(`/employees${toQueryString(params)}`);
  },
  getEmployeeById: (id: string) => request<any>(`/employees/${id}`),
  getEmployeeReport: (id: string) => request<EmployeeReport>(`/employees/${id}/report`),
  updateEmployeeCommission: (id: string, commissionBps: number | null) =>
    request<{ commissionBps: number | null }>(`/employees/${id}/commission`, {
      method: 'PUT', body: JSON.stringify({ commissionBps })
    }),
  createEmployee: (data: any) =>
    request<any>('/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEmployee: (id: string, data: any) =>
    request<any>(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteEmployee: (id: string) =>
    request<any>(`/employees/${id}`, { method: 'DELETE' }),

  // Produtos
  getProducts: (params?: { search?: string; category?: string; activeOnly?: string }) => {
    return request<any[]>(`/products${toQueryString(params)}`);
  },
  getCategories: () => request<string[]>('/products/categories'),
  getProductById: (id: string) => request<any>(`/products/${id}`),
  createProduct: (data: any) =>
    request<any>('/products', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateProduct: (id: string, data: any) =>
    request<any>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteProduct: (id: string) =>
    request<any>(`/products/${id}`, { method: 'DELETE' }),

  // Clientes
  getClients: (params?: { search?: string }) => {
    return request<any[]>(`/clients${toQueryString(params)}`);
  },
  getClientById: (id: string) => request<ClientReport>(`/clients/${id}`),
  createClient: (data: any) =>
    request<any>('/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateClient: (id: string, data: any) =>
    request<any>(`/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteClient: (id: string) =>
    request<any>(`/clients/${id}`, { method: 'DELETE' }),

  // Vendas
  createSale: (data: any) =>
    request<any>('/sales', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getSales: (params?: { employeeId?: string; clientId?: string; limit?: number }) => {
    return request<any[]>(`/sales${toQueryString(params)}`);
  },
  getSaleById: (id: string) => request<any>(`/sales/${id}`),
  confirmPayment: (id: string) =>
    request<any>(`/sales/${id}/confirm-payment`, {
      method: 'PATCH',
    }),
  getDashboardStats: () => request<any>('/sales/dashboard-stats'),
  getFinanceSales: (startDate: string, endDate: string) =>
    request<FinanceSale[]>(`/sales/finance${toQueryString({ startDate, endDate })}`),
  getFinanceTransactions: (start: string, end: string) =>
    request<FinanceTransaction[]>(`/finance/transactions${toQueryString({ start, end })}`),
  getFinanceCategories: () => request<string[]>('/finance/transactions/categories'),
  getProductDefaults: () => request<ProductDefaults>('/finance/product-defaults'),
  updateProductDefaults: (data: ProductDefaults) => request<ProductDefaults & { updated: number; skipped: number }>(
    '/finance/product-defaults', { method: 'PUT', body: JSON.stringify(data) }),
  getCardFee: () => request<CardFeeSettings>('/finance/card-fee'),
  updateCardFee: (settings: CardFeeSettings) =>
    request<CardFeeSettings>('/finance/card-fee', { method: 'PUT', body: JSON.stringify(settings) }),
  createFinanceTransaction: (data: FinanceTransactionData) =>
    request<FinanceTransaction>('/finance/transactions', { method: 'POST', body: JSON.stringify(data) }),
  updateFinanceTransaction: (id: string, data: FinanceTransactionData) =>
    request<FinanceTransaction>(`/finance/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFinanceTransaction: (id: string) =>
    request<void>(`/finance/transactions/${id}`, { method: 'DELETE' }),

  // Upload de Imagem
  uploadImage: async (file: File) => {
    const formData = new FormData();
    formData.append('images', file);
    const token = localStorage.getItem('@servih:token');
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!response.ok) {
      let err = 'Falha ao fazer upload da imagem';
      try {
        const data = await response.json();
        if (data.error) err = data.error;
      } catch {}
      throw new Error(err);
    }
    return response.json() as Promise<{ url: string; images: string[] }>;
  },
  uploadMultipleImages: async (files: File[]) => {
    const formData = new FormData();
    files.forEach((f) => formData.append('images', f));
    const token = localStorage.getItem('@servih:token');
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!response.ok) {
      let err = 'Falha ao fazer upload das imagens';
      try {
        const data = await response.json();
        if (data.error) err = data.error;
      } catch {}
      throw new Error(err);
    }
    return response.json() as Promise<{ url: string; images: string[] }>;
  },
  getImageUrl: (path?: string | null) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const serverOrigin = BASE_URL.replace(/\/api\/?$/, '');
    return `${serverOrigin}${path.startsWith('/') ? '' : '/'}${path}`;
  },
};
