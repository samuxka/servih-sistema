import AsyncStorage from '@react-native-async-storage/async-storage';

// IP da máquina na rede local: 10.138.61.155 (acessível pelo celular físico e emulador)
export let API_BASE_URL = 'http://10.138.61.155:3333/api';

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

async function getHeaders(): Promise<HeadersInit> {
  const token = await AsyncStorage.getItem('@servih:token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = await getHeaders();
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let errorMsg = `Erro ${response.status}`;
    try {
      const err = await response.json();
      if (err.error) errorMsg = err.error;
    } catch {}
    throw new Error(errorMsg);
  }

  if (response.status === 204) return {} as T;
  return response.json();
}

export const mobileApi = {
  // Login
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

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
  createSale: (saleData: {
    clientId?: string;
    newClient?: { name: string; phone?: string; document?: string; address?: string };
    items: { productId: string; quantity: number }[];
    paymentMethod: string;
    notes?: string;
  }) =>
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
