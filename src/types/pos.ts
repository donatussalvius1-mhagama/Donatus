export type ActiveView =
  | 'home'
  | 'products'
  | 'pos'
  | 'reports_summary'
  | 'expenses'
  | 'credit_customers'
  | 'sales_report';

export type PaymentMethod = 'cash' | 'mobile' | 'bank' | 'credit';

export type SaleStatus = 'completed' | 'voided';

export type ProductUnit =
  | 'Pcs'
  | 'Kg'
  | 'Lita'
  | 'Pakiti'
  | 'Katoni'
  | 'Mfuko'
  | 'Chupa'
  | 'Sanduku';

export interface Product {
  id: string;
  name: string;
  barcode: string;
  category: string;
  unit: ProductUnit | string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  lowStockThreshold: number;
  supplier: string;
  expiryDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  name: string;
  unit: string;
  quantity: number;
  costPrice: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  receiptNo: string;
  date: string; // ISO timestamp
  items: SaleItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  totalCost: number;
  profit: number;
  paymentMethod: PaymentMethod;
  amountPaid: number; // cash tendered or down payment for credit
  changeDue: number;
  balanceDue: number; // > 0 when sold on credit
  paymentRef?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  dueDate?: string;
  cashierName: string;
  note?: string;
  status: SaleStatus;
  voidedAt?: string;
  voidReason?: string;
}

export interface Expense {
  id: string;
  description: string;
  category: string;
  amount: number;
  paymentMethod: 'cash' | 'mobile' | 'bank';
  date: string; // YYYY-MM-DD
  recordedBy: string;
  reference?: string;
  note?: string;
  createdAt: string;
}

export interface DebtPayment {
  id: string;
  customerId: string;
  amount: number;
  date: string; // ISO timestamp
  method: 'cash' | 'mobile' | 'bank';
  reference?: string;
  note?: string;
}

export interface CreditEntry {
  id: string;
  saleId?: string;
  receiptNo?: string;
  description: string;
  amount: number;
  date: string; // ISO timestamp
  dueDate?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  totalDebt: number;
  totalPaid: number;
  balance: number;
  lastDueDate?: string;
  notes?: string;
  entries: CreditEntry[];
  payments: DebtPayment[];
  createdAt: string;
}

export interface RestockLog {
  id: string;
  productId: string;
  productName: string;
  quantityAdded: number;
  unitCost: number;
  supplier?: string;
  date: string;
}

export interface ShopSettings {
  shopName: string;
  ownerName: string;
  tagline: string;
  phone: string;
  address: string;
  taxEnabled: boolean;
  taxRate: number;
  receiptFooter: string;
  currencySymbol: string;
}

export interface PosDatabase {
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  restockLogs: RestockLog[];
  settings: ShopSettings;
  nextReceiptSeq: number;
}

export type UserRole = 'admin' | 'staff';

export interface UserPermissions {
  canSell: boolean;
  canViewProducts: boolean;
  canViewExpenses: boolean;
  canViewCredits: boolean;
  canViewReports: boolean;
  canVoidSales: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  username?: string;
  role: UserRole;
  active: boolean;
  permissions: UserPermissions;
  hint?: string;
  recoveryQuestion?: string;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}
