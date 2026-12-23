export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
}

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  category: string;
  sku?: string | null;
  imageUrl?: string | null;
  images?: string[];
  active: boolean;
}

export interface Client {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  document?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type PaymentMethod = 'PIX' | 'DINHEIRO' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO';

export interface Sale {
  id: string;
  saleNumber: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: string;
  cardFeeCents?: number | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
    phone?: string | null;
  };
  employee: {
    id: string;
    name: string;
  };
  items: {
    id: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    product: Product;
  }[];
}
