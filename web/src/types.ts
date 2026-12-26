export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EMPLOYEE';
  phone?: string | null;
  cpf?: string | null;
  address?: string | null;
  active: boolean;
  createdAt?: string;
  _count?: {
    sales: number;
  };
}

export interface ProductPricing {
  purchaseCostCents: number;
  adjustments: ProductAdjustment[];
  excludedDefaults?: string[];
  rbt12Cents?: number;
  rbt12Overridden?: boolean;
}

export interface ProductAdjustment {
  name: string;
  mode: 'FIXED' | 'PERCENT';
  value: number;
  direction?: 'ADD' | 'DISCOUNT';
  defaultKey?: string;
  overridden?: boolean;
}

export interface ProductDefaults {
  rbt12Cents: number;
  adjustments: ProductAdjustment[];
}
export interface Product {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  pricing?: ProductPricing | null;
  stock: number;
  category: string;
  sku?: string | null;
  imageUrl?: string | null;
  images?: string[];
  hidePrice?: boolean;
  instagramUrl?: string | null;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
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
  notes?: string | null;
  referredById?: string | null;
  createdAt?: string;
  _count?: {
    sales: number;
  };
}

export interface ClientReport extends Client {
  sales: (Pick<Sale, 'id' | 'totalAmount' | 'paymentMethod' | 'status' | 'createdAt' | 'items'> & {
    saleNumber: number | null;
    employee?: { name: string } | null;
  })[];
  referrals: { id: string; name: string; createdAt: string }[];
}

export interface SaleItem {
  id: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  productId: string;
  product?: {
    id: string;
    name: string;
    category: string;
    imageUrl?: string | null;
  };
}

export interface Sale {
  affiliateContactId?: string | null;
  affiliateSellerName?: string | null;
  id: string;
  saleNumber: number;
  totalAmount: number;
  cardFeeCents?: number | null;
  paymentMethod: string;
  status: 'PENDING_PAYMENT' | 'COMPLETED' | 'CANCELLED';
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
  employeeId: string;
  employee: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
  };
  clientId: string;
  client: {
    id: string;
    name: string;
    phone?: string | null;
    document?: string | null;
    email?: string | null;
  };
  items: SaleItem[];
}

export interface CardFeeSettings {
  mode: 'NONE' | 'FIXED' | 'PERCENT';
  value: number;
}

export interface FinanceTransactionData {
  description: string;
  category?: string | null;
  direction: 'INCOME' | 'EXPENSE';
  amountCents: number;
  taxCents?: number | null;
  taxRateBps?: number | null;
  paymentStatus?: 'PAID' | 'PENDING' | null;
  dueDate?: string | null;
  date: string;
}

export interface FinanceTransaction extends FinanceTransactionData {
  id: string;
}

export type FinanceSale = Pick<Sale, 'id' | 'totalAmount' | 'paymentMethod' | 'status' | 'createdAt'> & {
  saleNumber: number | null;
  client: Pick<Client, 'name'>;
  employee?: Pick<User, 'id' | 'name'> | null;
};

export interface DashboardStats {
  summary: {
    revenueToday: number;
    countSalesToday: number;
    totalRevenue: number;
    cashBalance?: number;
    inventoryValue?: number;
    inventoryCost?: number;
    inventoryMissingCost?: number;
    payableTotal?: number;
    inventoryAdjustments?: { key: string; name: string; cents: number }[];
    totalSalesCount: number;
    totalEmployees: number;
    totalProducts: number;
    totalClients: number;
  };
  lowStockProducts: Product[];
  monthlySales?: { month: string; amount: number; count: number }[];
  recentSales: Sale[];
}

export interface EmployeeReport {
  totalCents: number;
  payments: { cash: number; card: number; pix: number; other: number };
  clients: number;
  commissionBps: number | null;
  commissionBaseCents: number;
  commissionCents: number | null;
}


export interface SiteSlide {
  image: string;
  titlePt: string;
  titleEn: string;
  descriptionPt: string;
  descriptionEn: string;
}
export interface SiteFaq { id: number; qPt: string; qEn: string; aPt: string; aEn: string }
export interface SiteStat { target: number; suffix: string; labelPt: string; labelEn: string }
export interface SiteSettings {
  faqs: SiteFaq[];
  stats: SiteStat[];
  slides: SiteSlide[];
  aboutPt: string | null;
  aboutEn: string | null;
}
