import { useCallback, useEffect, useState } from 'react';
import { createSeedDatabase, DEFAULT_SETTINGS } from '../data/seedData';
import {
  Customer,
  Expense,
  PaymentMethod,
  PosDatabase,
  Product,
  Sale,
  SaleItem,
  ShopSettings,
} from '../types/pos';
import { formatReceiptNo, generateId } from '../utils/format';

const STORAGE_KEY = 'salvius_pos_db_v1';

function loadDatabase(): PosDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedDatabase();
    }
    const parsed = JSON.parse(raw) as Partial<PosDatabase>;
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      restockLogs: Array.isArray(parsed.restockLogs) ? parsed.restockLogs : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      nextReceiptSeq:
        typeof parsed.nextReceiptSeq === 'number' && parsed.nextReceiptSeq > 0
          ? parsed.nextReceiptSeq
          : 1001,
    };
  } catch {
    return createSeedDatabase();
  }
}

export interface CreateSalePayload {
  items: SaleItem[];
  discount: number;
  taxRate: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  paymentRef?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  dueDate?: string;
  cashierName?: string;
  note?: string;
}

export interface AddDebtPaymentPayload {
  customerId: string;
  amount: number;
  method: 'cash' | 'mobile' | 'bank';
  reference?: string;
  note?: string;
}

export interface AddManualCustomerPayload {
  name: string;
  phone: string;
  address?: string;
  openingDebt?: number;
  dueDate?: string;
  notes?: string;
}

export function usePosStore() {
  const [db, setDb] = useState<PosDatabase>(loadDatabase);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors silently in constrained environments
    }
  }, [db]);

  const addProduct = useCallback(
    (payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Product => {
      const now = new Date().toISOString();
      const newProduct: Product = {
        ...payload,
        id: generateId('prd'),
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
      return newProduct;
    },
    [],
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Omit<Product, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id ? { ...p, ...updates, updatedAt: now } : p,
        ),
      }));
    },
    [],
  );

  const deleteProduct = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  }, []);

  const restockProduct = useCallback(
    (id: string, quantityAdded: number, newCostPrice?: number, supplier?: string) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const target = prev.products.find((p) => p.id === id);
        if (!target || quantityAdded <= 0) return prev;
        const unitCost = newCostPrice !== undefined && newCostPrice >= 0 ? newCostPrice : target.costPrice;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === id
              ? {
                  ...p,
                  stock: p.stock + quantityAdded,
                  costPrice: unitCost,
                  supplier: supplier?.trim() || p.supplier,
                  updatedAt: now,
                }
              : p,
          ),
          restockLogs: [
            {
              id: generateId('rst'),
              productId: id,
              productName: target.name,
              quantityAdded,
              unitCost,
              supplier: supplier?.trim() || target.supplier,
              date: now,
            },
            ...prev.restockLogs,
          ].slice(0, 200),
        };
      });
    },
    [],
  );

  const completeSale = useCallback(
    (payload: CreateSalePayload): Sale => {
      const now = new Date().toISOString();
      const subtotal = payload.items.reduce((sum, item) => sum + item.lineTotal, 0);
      const safeDiscount = Math.max(0, Math.min(payload.discount, subtotal));
      const taxable = Math.max(0, subtotal - safeDiscount);
      const taxAmount = payload.taxRate > 0 ? Math.round((taxable * payload.taxRate) / 100) : 0;
      const total = taxable + taxAmount;
      const totalCost = payload.items.reduce((sum, item) => sum + item.costPrice * item.quantity, 0);
      const profit = taxable - totalCost;

      const isCredit = payload.paymentMethod === 'credit';
      const paidNow = isCredit
        ? Math.max(0, Math.min(payload.amountPaid, total))
        : Math.max(total, payload.amountPaid);
      const balanceDue = isCredit ? Math.max(0, total - paidNow) : 0;
      const changeDue = isCredit ? 0 : Math.max(0, paidNow - total);

      const receiptNo = formatReceiptNo(db.nextReceiptSeq);
      const saleId = generateId('sale');
      const cleanName = payload.customerName?.trim();
      const cleanPhone = payload.customerPhone?.trim() || '';
      let assignedCustomerId = payload.customerId;
      if (isCredit && balanceDue > 0 && !assignedCustomerId) {
        assignedCustomerId = generateId('cust');
      }

      const createdSale: Sale = {
        id: saleId,
        receiptNo,
        date: now,
        items: payload.items,
        subtotal,
        discount: safeDiscount,
        taxRate: payload.taxRate,
        taxAmount,
        total,
        totalCost,
        profit,
        paymentMethod: payload.paymentMethod,
        amountPaid: paidNow,
        changeDue,
        balanceDue,
        paymentRef: payload.paymentRef?.trim() || undefined,
        customerId: assignedCustomerId,
        customerName: cleanName || undefined,
        customerPhone: cleanPhone || undefined,
        dueDate: isCredit ? payload.dueDate : undefined,
        cashierName: payload.cashierName?.trim() || db.settings.ownerName,
        note: payload.note?.trim() || undefined,
        status: 'completed',
      };

      setDb((prev) => {
        let customers = prev.customers;

        if (isCredit && balanceDue > 0) {
          if (payload.customerId) {
            customers = prev.customers.map((c) => {
              if (c.id !== payload.customerId) return c;
              const entry = {
                id: generateId('ce'),
                saleId,
                receiptNo,
                description: `Mkopo wa mauzo (${receiptNo})`,
                amount: total,
                date: now,
                dueDate: payload.dueDate,
              };
              const newPayments =
                paidNow > 0
                  ? [
                      {
                        id: generateId('dp'),
                        customerId: c.id,
                        amount: paidNow,
                        date: now,
                        method: 'cash' as const,
                        note: `Malipo ya awali (${receiptNo})`,
                      },
                      ...c.payments,
                    ]
                  : c.payments;
              const newTotalDebt = c.totalDebt + total;
              const newTotalPaid = c.totalPaid + paidNow;
              return {
                ...c,
                phone: cleanPhone || c.phone,
                totalDebt: newTotalDebt,
                totalPaid: newTotalPaid,
                balance: Math.max(0, newTotalDebt - newTotalPaid),
                lastDueDate: payload.dueDate || c.lastDueDate,
                entries: [entry, ...c.entries],
                payments: newPayments,
              };
            });
          } else if (assignedCustomerId) {
            const newCustomer: Customer = {
              id: assignedCustomerId,
              name: cleanName || 'Mteja wa Mkopo',
              phone: cleanPhone,
              totalDebt: total,
              totalPaid: paidNow,
              balance: balanceDue,
              lastDueDate: payload.dueDate,
              entries: [
                {
                  id: generateId('ce'),
                  saleId,
                  receiptNo,
                  description: `Mkopo wa mauzo (${receiptNo})`,
                  amount: total,
                  date: now,
                  dueDate: payload.dueDate,
                },
              ],
              payments:
                paidNow > 0
                  ? [
                      {
                        id: generateId('dp'),
                        customerId: assignedCustomerId,
                        amount: paidNow,
                        date: now,
                        method: 'cash',
                        note: `Malipo ya awali (${receiptNo})`,
                      },
                    ]
                  : [],
              createdAt: now,
            };
            customers = [newCustomer, ...prev.customers];
          }
        }

        const soldQtyByProduct = new Map<string, number>();
        for (const item of payload.items) {
          soldQtyByProduct.set(
            item.productId,
            (soldQtyByProduct.get(item.productId) || 0) + item.quantity,
          );
        }

        const products = prev.products.map((p) => {
          const sold = soldQtyByProduct.get(p.id);
          if (!sold) return p;
          return {
            ...p,
            stock: Math.max(0, p.stock - sold),
            updatedAt: now,
          };
        });

        return {
          ...prev,
          products,
          customers,
          sales: [createdSale, ...prev.sales],
          nextReceiptSeq: prev.nextReceiptSeq + 1,
        };
      });

      return createdSale;
    },
    [db.nextReceiptSeq, db.settings.ownerName],
  );

  const voidSale = useCallback((saleId: string, reason?: string) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const target = prev.sales.find((s) => s.id === saleId);
      if (!target || target.status === 'voided') return prev;

      const qtyBack = new Map<string, number>();
      for (const item of target.items) {
        qtyBack.set(item.productId, (qtyBack.get(item.productId) || 0) + item.quantity);
      }

      const products = prev.products.map((p) => {
        const back = qtyBack.get(p.id);
        if (!back) return p;
        return { ...p, stock: p.stock + back, updatedAt: now };
      });

      let customers = prev.customers;
      if (target.paymentMethod === 'credit' && target.customerId && target.balanceDue > 0) {
        customers = prev.customers.map((c) => {
          if (c.id !== target.customerId) return c;
          const updatedDebt = Math.max(0, c.totalDebt - target.balanceDue);
          return {
            ...c,
            totalDebt: updatedDebt,
            balance: Math.max(0, updatedDebt - c.totalPaid),
            entries: [
              {
                id: generateId('ce'),
                saleId: target.id,
                receiptNo: target.receiptNo,
                description: `Batilisho la mauzo (${target.receiptNo})`,
                amount: -target.balanceDue,
                date: now,
              },
              ...c.entries,
            ],
          };
        });
      }

      return {
        ...prev,
        products,
        customers,
        sales: prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                status: 'voided',
                voidedAt: now,
                voidReason: reason?.trim() || 'Imebatilishwa na msimamizi',
              }
            : s,
        ),
      };
    });
  }, []);

  const addExpense = useCallback((payload: Omit<Expense, 'id' | 'createdAt'>) => {
    const newExpense: Expense = {
      ...payload,
      id: generateId('exp'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      expenses: [newExpense, ...prev.expenses],
    }));
    return newExpense;
  }, []);

  const updateExpense = useCallback(
    (id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => {
      setDb((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
      }));
    },
    [],
  );

  const deleteExpense = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  }, []);

  const addManualCustomer = useCallback((payload: AddManualCustomerPayload) => {
    const now = new Date().toISOString();
    const opening = Math.max(0, payload.openingDebt || 0);
    const newCustomer: Customer = {
      id: generateId('cust'),
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      address: payload.address?.trim() || undefined,
      totalDebt: opening,
      totalPaid: 0,
      balance: opening,
      lastDueDate: payload.dueDate || undefined,
      notes: payload.notes?.trim() || undefined,
      entries:
        opening > 0
          ? [
              {
                id: generateId('ce'),
                description: 'Deni la awali (lililoingizwa)',
                amount: opening,
                date: now,
                dueDate: payload.dueDate,
              },
            ]
          : [],
      payments: [],
      createdAt: now,
    };
    setDb((prev) => ({
      ...prev,
      customers: [newCustomer, ...prev.customers],
    }));
    return newCustomer;
  }, []);

  const addDebtPayment = useCallback((payload: AddDebtPaymentPayload) => {
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== payload.customerId) return c;
        const payAmount = Math.max(0, Math.min(payload.amount, c.balance));
        if (payAmount <= 0) return c;
        const newTotalPaid = c.totalPaid + payAmount;
        return {
          ...c,
          totalPaid: newTotalPaid,
          balance: Math.max(0, c.totalDebt - newTotalPaid),
          payments: [
            {
              id: generateId('dp'),
              customerId: c.id,
              amount: payAmount,
              date: now,
              method: payload.method,
              reference: payload.reference?.trim() || undefined,
              note: payload.note?.trim() || undefined,
            },
            ...c.payments,
          ],
        };
      }),
    }));
  }, []);

  const deleteCustomer = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
    }));
  }, []);

  const updateSettings = useCallback((updates: Partial<ShopSettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...updates },
    }));
  }, []);

  const importDatabase = useCallback((raw: PosDatabase) => {
    setDb({
      products: Array.isArray(raw.products) ? raw.products : [],
      sales: Array.isArray(raw.sales) ? raw.sales : [],
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      customers: Array.isArray(raw.customers) ? raw.customers : [],
      restockLogs: Array.isArray(raw.restockLogs) ? raw.restockLogs : [],
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
      nextReceiptSeq:
        typeof raw.nextReceiptSeq === 'number' && raw.nextReceiptSeq > 0
          ? raw.nextReceiptSeq
          : 1001,
    });
  }, []);

  const resetToSampleData = useCallback(() => {
    setDb(createSeedDatabase());
  }, []);

  const clearAllData = useCallback(() => {
    setDb((prev) => ({
      products: [],
      sales: [],
      expenses: [],
      customers: [],
      restockLogs: [],
      settings: prev.settings,
      nextReceiptSeq: 1001,
    }));
  }, []);

  return {
    db,
    addProduct,
    updateProduct,
    deleteProduct,
    restockProduct,
    completeSale,
    voidSale,
    addExpense,
    updateExpense,
    deleteExpense,
    addManualCustomer,
    addDebtPayment,
    deleteCustomer,
    updateSettings,
    importDatabase,
    resetToSampleData,
    clearAllData,
  };
}
