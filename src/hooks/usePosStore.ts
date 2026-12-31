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
import { formatReceiptNumber, generateId } from '../utils/format';

const STORAGE_KEY = 'salvius_pos_db_v1';

function loadDatabase(): PosDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDatabase();
    const parsed = JSON.parse(raw) as Partial<PosDatabase>;
    if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) {
      return createSeedDatabase();
    }
    return {
      products: parsed.products,
      sales: parsed.sales,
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

export interface CompleteSalePayload {
  items: SaleItem[];
  discount: number;
  taxRate: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  paymentRef?: string;
  customerId?: string;
  newCustomerName?: string;
  newCustomerPhone?: string;
  newCustomerAddress?: string;
  dueDate?: string;
  cashierName?: string;
  note?: string;
}

export function usePosStore() {
  const [db, setDb] = useState<PosDatabase>(() => loadDatabase());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  const addProduct = useCallback(
    (payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const product: Product = {
        ...payload,
        id: generateId('prd'),
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        products: [product, ...prev.products],
      }));
      return product;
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
    (productId: string, quantityAdded: number, unitCost: number, supplier?: string) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        if (!target) return prev;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  stock: p.stock + quantityAdded,
                  costPrice: unitCost > 0 ? unitCost : p.costPrice,
                  supplier: supplier?.trim() || p.supplier,
                  updatedAt: now,
                }
              : p,
          ),
          restockLogs: [
            {
              id: generateId('rst'),
              productId,
              productName: target.name,
              quantityAdded,
              unitCost: unitCost > 0 ? unitCost : target.costPrice,
              supplier: supplier?.trim() || target.supplier,
              date: now,
            },
            ...prev.restockLogs,
          ],
        };
      });
    },
    [],
  );

  const completeSale = useCallback(
    (payload: CompleteSalePayload): Sale => {
      const now = new Date().toISOString();
      const subtotal = payload.items.reduce((sum, item) => sum + item.lineTotal, 0);
      const safeDiscount = Math.max(0, Math.min(payload.discount, subtotal));
      const taxableAmount = subtotal - safeDiscount;
      const taxAmount = Math.round((taxableAmount * Math.max(0, payload.taxRate)) / 100);
      const total = taxableAmount + taxAmount;
      const totalCost = payload.items.reduce(
        (sum, item) => sum + item.costPrice * item.quantity,
        0,
      );
      const profit = total - totalCost - taxAmount;

      const isCredit = payload.paymentMethod === 'credit';
      const paid = isCredit
        ? Math.max(0, Math.min(payload.amountPaid, total))
        : Math.max(payload.amountPaid, total);
      const changeDue = isCredit ? 0 : Math.max(0, paid - total);
      const balanceDue = isCredit ? Math.max(0, total - paid) : 0;

      const receiptNo = formatReceiptNumber(db.nextReceiptSeq);
      const saleId = generateId('sale');

      let resolvedCustomerId = payload.customerId;
      let resolvedCustomerName = payload.newCustomerName?.trim();
      let resolvedCustomerPhone = payload.newCustomerPhone?.trim();

      if (resolvedCustomerId) {
        const existing = db.customers.find((c) => c.id === resolvedCustomerId);
        if (existing) {
          resolvedCustomerName = existing.name;
          resolvedCustomerPhone = existing.phone;
        }
      } else if (isCredit && resolvedCustomerName) {
        resolvedCustomerId = generateId('cust');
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
        amountPaid: paid,
        changeDue,
        balanceDue,
        paymentRef: payload.paymentRef?.trim() || undefined,
        customerId: resolvedCustomerId,
        customerName: resolvedCustomerName || undefined,
        customerPhone: resolvedCustomerPhone || undefined,
        dueDate: payload.dueDate || undefined,
        cashierName: payload.cashierName?.trim() || db.settings.ownerName,
        note: payload.note?.trim() || undefined,
        status: 'completed',
      };

      setDb((prev) => {
        const qtyMap = new Map<string, number>();
        payload.items.forEach((it) => {
          qtyMap.set(it.productId, (qtyMap.get(it.productId) || 0) + it.quantity);
        });

        const nextProducts = prev.products.map((p) => {
          const soldQty = qtyMap.get(p.id);
          if (!soldQty) return p;
          return {
            ...p,
            stock: Math.max(0, p.stock - soldQty),
            updatedAt: now,
          };
        });

        let nextCustomers = prev.customers;
        if (isCredit && balanceDue > 0 && resolvedCustomerId && resolvedCustomerName) {
          const existingIdx = prev.customers.findIndex((c) => c.id === resolvedCustomerId);
          const entry = {
            id: generateId('ce'),
            saleId,
            receiptNo,
            description: payload.items.map((i) => `${i.name} x${i.quantity}`).join(', '),
            amount: balanceDue,
            date: now,
            dueDate: payload.dueDate || undefined,
          };
          if (existingIdx >= 0) {
            nextCustomers = prev.customers.map((c, idx) =>
              idx === existingIdx
                ? {
                    ...c,
                    totalDebt: c.totalDebt + balanceDue,
                    balance: c.balance + balanceDue,
                    lastDueDate: payload.dueDate || c.lastDueDate,
                    entries: [entry, ...c.entries],
                  }
                : c,
            );
          } else {
            const newCustomer: Customer = {
              id: resolvedCustomerId,
              name: resolvedCustomerName,
              phone: resolvedCustomerPhone || '',
              address: payload.newCustomerAddress?.trim() || undefined,
              totalDebt: balanceDue,
              totalPaid: 0,
              balance: balanceDue,
              lastDueDate: payload.dueDate || undefined,
              entries: [entry],
              payments: [],
              createdAt: now,
            };
            nextCustomers = [newCustomer, ...prev.customers];
          }
        }

        return {
          ...prev,
          products: nextProducts,
          sales: [createdSale, ...prev.sales],
          customers: nextCustomers,
          nextReceiptSeq: prev.nextReceiptSeq + 1,
        };
      });

      return createdSale;
    },
    [db.nextReceiptSeq, db.customers, db.settings.ownerName],
  );

  const voidSale = useCallback((saleId: string, reason?: string) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const target = prev.sales.find((s) => s.id === saleId);
      if (!target || target.status === 'voided') return prev;

      const qtyMap = new Map<string, number>();
      target.items.forEach((it) => {
        qtyMap.set(it.productId, (qtyMap.get(it.productId) || 0) + it.quantity);
      });

      const nextProducts = prev.products.map((p) => {
        const restoreQty = qtyMap.get(p.id);
        if (!restoreQty) return p;
        return {
          ...p,
          stock: p.stock + restoreQty,
          updatedAt: now,
        };
      });

      let nextCustomers = prev.customers;
      if (target.paymentMethod === 'credit' && target.customerId && target.balanceDue > 0) {
        nextCustomers = prev.customers.map((c) => {
          if (c.id !== target.customerId) return c;
          const remainingEntries = c.entries.filter((e) => e.saleId !== target.id);
          const nextTotalDebt = Math.max(0, c.totalDebt - target.balanceDue);
          return {
            ...c,
            totalDebt: nextTotalDebt,
            balance: Math.max(0, nextTotalDebt - c.totalPaid),
            entries: remainingEntries,
          };
        });
      }

      return {
        ...prev,
        products: nextProducts,
        customers: nextCustomers,
        sales: prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                status: 'voided',
                voidedAt: now,
                voidReason: reason?.trim() || 'Imebatilishwa na Msimamizi',
              }
            : s,
        ),
      };
    });
  }, []);

  const addExpense = useCallback((payload: Omit<Expense, 'id' | 'createdAt'>) => {
    const expense: Expense = {
      ...payload,
      id: generateId('exp'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      expenses: [expense, ...prev.expenses],
    }));
    return expense;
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

  const addManualCustomer = useCallback(
    (payload: {
      name: string;
      phone: string;
      address?: string;
      openingDebt?: number;
      dueDate?: string;
      description?: string;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const debt = Math.max(0, payload.openingDebt || 0);
      const customer: Customer = {
        id: generateId('cust'),
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        address: payload.address?.trim() || undefined,
        totalDebt: debt,
        totalPaid: 0,
        balance: debt,
        lastDueDate: payload.dueDate || undefined,
        notes: payload.notes?.trim() || undefined,
        entries:
          debt > 0
            ? [
                {
                  id: generateId('ce'),
                  description: payload.description?.trim() || 'Deni la awali',
                  amount: debt,
                  date: now,
                  dueDate: payload.dueDate || undefined,
                },
              ]
            : [],
        payments: [],
        createdAt: now,
      };
      setDb((prev) => ({
        ...prev,
        customers: [customer, ...prev.customers],
      }));
      return customer;
    },
    [],
  );

  const addDebtPayment = useCallback(
    (
      customerId: string,
      payload: {
        amount: number;
        method: 'cash' | 'mobile' | 'bank';
        reference?: string;
        note?: string;
      },
    ) => {
      const now = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== customerId) return c;
          const amount = Math.max(0, payload.amount);
          const nextPaid = c.totalPaid + amount;
          return {
            ...c,
            totalPaid: nextPaid,
            balance: Math.max(0, c.totalDebt - nextPaid),
            payments: [
              {
                id: generateId('dp'),
                customerId,
                amount,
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
    },
    [],
  );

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

  const importDatabase = useCallback((next: PosDatabase) => {
    setDb({
      products: Array.isArray(next.products) ? next.products : [],
      sales: Array.isArray(next.sales) ? next.sales : [],
      expenses: Array.isArray(next.expenses) ? next.expenses : [],
      customers: Array.isArray(next.customers) ? next.customers : [],
      restockLogs: Array.isArray(next.restockLogs) ? next.restockLogs : [],
      settings: { ...DEFAULT_SETTINGS, ...(next.settings || {}) },
      nextReceiptSeq:
        typeof next.nextReceiptSeq === 'number' && next.nextReceiptSeq > 0
          ? next.nextReceiptSeq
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
