import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { KeyboardEvent, useMemo, useState } from 'react';
import { CreateSalePayload } from '../hooks/usePosStore';
import { Customer, PaymentMethod, Product, Sale, SaleItem, ShopSettings } from '../types/pos';
import { formatCurrency, formatNumber, toDateInputValue } from '../utils/format';

interface SalesPosViewProps {
  products: Product[];
  customers: Customer[];
  settings: ShopSettings;
  cashierName: string;
  onCompleteSale: (payload: CreateSalePayload) => Sale;
  onShowReceipt: (sale: Sale) => void;
  onBack: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

interface CartEntry {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export function SalesPosView({
  products,
  customers,
  settings,
  cashierName,
  onCompleteSale,
  onShowReceipt,
  onBack,
  onNotify,
}: SalesPosViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Zote');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [applyTax, setApplyTax] = useState(settings.taxEnabled);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return toDateInputValue(d);
  });
  const [note, setNote] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['Zote', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Zote' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify(`"${product.name}" imeisha stoo.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          onNotify(`Stoo iliyobaki ya "${product.name}" ni ${product.stock} ${product.unit}.`, 'info');
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.sellPrice }];
    });
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const q = search.trim().toLowerCase();
      const exactBarcode = products.find((p) => p.barcode.toLowerCase() === q);
      if (exactBarcode) {
        e.preventDefault();
        addToCart(exactBarcode);
        setSearch('');
      } else if (filteredProducts.length === 1) {
        e.preventDefault();
        addToCart(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== productId) return c;
          const clamped = Math.min(Math.max(0, nextQty), c.product.stock);
          return { ...c, quantity: clamped };
        })
        .filter((c) => c.quantity > 0),
    );
  };

  const updateCartPrice = (productId: string, nextPrice: number) => {
    setCart((prev) =>
      prev.map((c) =>
        c.product.id === productId
          ? { ...c, unitPrice: Number.isFinite(nextPrice) && nextPrice >= 0 ? nextPrice : 0 }
          : c,
      ),
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [cart],
  );

  const discountValue = useMemo(() => {
    const raw = Math.max(0, Number(discountInput) || 0);
    if (discountType === 'percent') {
      return Math.min(subtotal, Math.round((subtotal * Math.min(100, raw)) / 100));
    }
    return Math.min(subtotal, raw);
  }, [discountInput, discountType, subtotal]);

  const taxable = Math.max(0, subtotal - discountValue);
  const taxRate = applyTax ? settings.taxRate : 0;
  const taxAmount = taxRate > 0 ? Math.round((taxable * taxRate) / 100) : 0;
  const grandTotal = taxable + taxAmount;

  const cashTendered = Number(amountPaidInput) || 0;
  const changeDue = paymentMethod === 'cash' ? Math.max(0, cashTendered - grandTotal) : 0;
  const creditBalance =
    paymentMethod === 'credit' ? Math.max(0, grandTotal - Math.min(grandTotal, cashTendered)) : 0;

  const handleSelectExistingCustomer = (id: string) => {
    setSelectedCustomerId(id);
    if (!id) {
      return;
    }
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
    }
  };

  const resetCheckout = () => {
    setCart([]);
    setDiscountInput('');
    setAmountPaidInput('');
    setPaymentRef('');
    setSelectedCustomerId('');
    setCustomerName('');
    setCustomerPhone('');
    setNote('');
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      onNotify('Ongeza angalau bidhaa moja kwenye kikapu.', 'error');
      return;
    }
    if (paymentMethod === 'credit' && !selectedCustomerId && !customerName.trim()) {
      onNotify('Kwa mauzo ya mkopo, tafadhali weka jina la mteja.', 'error');
      return;
    }
    if (paymentMethod === 'cash' && amountPaidInput !== '' && cashTendered < grandTotal) {
      onNotify('Kiasi cha taslimu alichotoa mteja ni kidogo kuliko jumla ya mauzo.', 'error');
      return;
    }

    const items: SaleItem[] = cart.map((entry) => ({
      productId: entry.product.id,
      name: entry.product.name,
      unit: entry.product.unit,
      quantity: entry.quantity,
      costPrice: entry.product.costPrice,
      unitPrice: entry.unitPrice,
      lineTotal: entry.quantity * entry.unitPrice,
    }));

    const sale = onCompleteSale({
      items,
      discount: discountValue,
      taxRate,
      paymentMethod,
      amountPaid:
        paymentMethod === 'credit'
          ? Math.max(0, Math.min(grandTotal, cashTendered))
          : paymentMethod === 'cash'
            ? Math.max(grandTotal, cashTendered)
            : grandTotal,
      paymentRef: paymentRef || undefined,
      customerId: selectedCustomerId || undefined,
      customerName: customerName || undefined,
      customerPhone: customerPhone || undefined,
      dueDate: paymentMethod === 'credit' ? dueDate : undefined,
      cashierName,
      note: note || undefined,
    });

    onNotify(`Mauzo ${sale.receiptNo} yamekamilika!`, 'success');
    resetCheckout();
    onShowReceipt(sale);
  };

  const quickCashOptions = [
    grandTotal,
    Math.ceil(grandTotal / 1000) * 1000,
    Math.ceil(grandTotal / 5000) * 5000,
    Math.ceil(grandTotal / 10000) * 10000,
  ].filter((val, idx, arr) => val > 0 && arr.indexOf(val) === idx);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Fanya Mauzo
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Chagua bidhaa, panga punguzo na malipo, kisha toa stakabadhi papo hapo.
          </p>
        </div>
      </div>

      {/* Main 2-column POS Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Catalog */}
        <section className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Tafuta jina la bidhaa au piga barcode (bonyeza Enter kuongeza)..."
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#2364A0] border-[#2364A0] text-white font-semibold'
                      : 'bg-[#F8FAF8] border-[#D4E0D7] text-[#4C6272] hover:text-[#112233] hover:border-[#2364A0]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#D4E0D7] rounded-xl p-12 text-center">
              <p className="font-display font-bold text-[#112233]">Hakuna bidhaa zilizopatikana</p>
              <p className="text-sm text-[#4C6272] mt-1">
                Jaribu neno lingine au ongeza bidhaa mpya kwenye sehemu ya Bidhaa.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.product.id === product.id);
                const outOfStock = product.stock <= 0;
                const lowStock = !outOfStock && product.stock <= product.lowStockThreshold;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                      outOfStock
                        ? 'bg-[#F4F6F5] border-[#DCE3DE] opacity-65 cursor-not-allowed'
                        : inCart
                          ? 'bg-[#F0F6FC] border-[#2364A0] cursor-pointer'
                          : 'bg-white border-[#CBD8CE] hover:border-[#2364A0] cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#112233] leading-snug">
                          {product.name}
                        </h3>
                        {inCart && (
                          <span className="font-mono tabular-nums text-xs font-bold text-[#194A78] shrink-0">
                            ×{inCart.quantity}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4C6272] mt-1">
                        {product.category} · {product.unit}
                      </p>
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-2 border-t border-[#EBF2EC]">
                      <span className="font-mono tabular-nums text-base font-bold text-[#194A78]">
                        {formatCurrency(product.sellPrice, settings.currencySymbol)}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          outOfStock
                            ? 'text-[#B91C1C] font-semibold'
                            : lowStock
                              ? 'text-[#B45309] font-semibold'
                              : 'text-[#166534]'
                        }`}
                      >
                        {outOfStock ? 'Imeisha' : `Stoo: ${formatNumber(product.stock)}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Cart & Payment Panel */}
        <aside className="lg:col-span-5 xl:col-span-4 bg-white border border-[#CBD8CE] rounded-xl overflow-hidden lg:sticky lg:top-32">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3ECE5] bg-[#F5F9F6]">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#194A78]" />
              <h2 className="font-display text-base font-bold text-[#112233]">
                Kikapu cha Mauzo
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={resetCheckout}
                className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
              >
                Futa Yote
              </button>
            )}
          </div>

          <div className="p-5 space-y-5">
            {/* Cart items */}
            {cart.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#4C6272] border border-dashed border-[#CBD8CE] rounded-lg">
                Kikapu kipo tupu. Bonyeza bidhaa upande wa kushoto kuongeza.
              </div>
            ) : (
              <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
                {cart.map((entry) => (
                  <div
                    key={entry.product.id}
                    className="pb-3 border-b border-[#E7EFE9] last:border-b-0 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#112233] leading-snug">
                          {entry.product.name}
                        </p>
                        <p className="text-xs text-[#4C6272]">
                          Stoo: {entry.product.stock} {entry.product.unit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(entry.product.id)}
                        className="p-1 text-[#4C6272] hover:text-[#B91C1C] cursor-pointer"
                        aria-label={`Ondoa ${entry.product.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#CBD8CE] rounded-lg bg-[#F8FAF8]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(entry.product.id, entry.quantity - 1)}
                          className="p-1.5 hover:bg-[#E7EFE9] rounded-l-lg cursor-pointer"
                          aria-label="Punguza idadi"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={entry.product.stock}
                          value={entry.quantity}
                          onChange={(e) =>
                            updateCartQty(entry.product.id, Number(e.target.value) || 0)
                          }
                          className="w-11 text-center text-xs font-mono tabular-nums font-semibold bg-transparent outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQty(entry.product.id, entry.quantity + 1)}
                          className="p-1.5 hover:bg-[#E7EFE9] rounded-r-lg cursor-pointer"
                          aria-label="Ongeza idadi"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <input
                        type="number"
                        min="0"
                        value={entry.unitPrice}
                        onChange={(e) => updateCartPrice(entry.product.id, Number(e.target.value))}
                        title="Bei ya kuuza kwa kizio"
                        className="w-24 text-right text-xs font-mono tabular-nums px-2 py-1 border border-[#CBD8CE] rounded-md bg-white focus:border-[#2364A0] outline-none"
                      />

                      <span className="font-mono tabular-nums text-sm font-semibold text-[#112233] min-w-[78px] text-right">
                        {formatCurrency(entry.quantity * entry.unitPrice, settings.currencySymbol)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Totals & Discount */}
            <div className="space-y-2.5 pt-3 border-t border-[#E3ECE5] text-sm">
              <div className="flex items-center justify-between text-[#4C6272]">
                <span>Jumla Ndogo</span>
                <span className="font-mono tabular-nums font-medium text-[#112233]">
                  {formatCurrency(subtotal, settings.currencySymbol)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4C6272]">Punguzo</span>
                <div className="flex items-center gap-1">
                  <div className="inline-flex rounded-md border border-[#CBD8CE] overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setDiscountType('amount')}
                      className={`px-2 py-1 cursor-pointer ${
                        discountType === 'amount'
                          ? 'bg-[#2364A0] text-white font-semibold'
                          : 'bg-[#F8FAF8] text-[#4C6272]'
                      }`}
                    >
                      {settings.currencySymbol}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`px-2 py-1 cursor-pointer ${
                        discountType === 'percent'
                          ? 'bg-[#2364A0] text-white font-semibold'
                          : 'bg-[#F8FAF8] text-[#4C6272]'
                      }`}
                    >
                      %
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-24 text-right font-mono tabular-nums text-xs px-2 py-1.5 border border-[#CBD8CE] rounded-md focus:border-[#2364A0] outline-none"
                  />
                </div>
              </div>

              {discountValue > 0 && (
                <div className="flex items-center justify-between text-xs text-[#166534]">
                  <span>Punguzo lililotolewa</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(discountValue, settings.currencySymbol)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-[#4C6272]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyTax}
                    onChange={(e) => setApplyTax(e.target.checked)}
                    className="rounded border-[#CBD8CE] accent-[#2364A0]"
                  />
                  Weka Kodi / VAT ({settings.taxRate}%)
                </label>
                <span className="font-mono tabular-nums">
                  {formatCurrency(taxAmount, settings.currencySymbol)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#D4E0D7]">
                <span className="font-display font-bold text-base text-[#112233]">
                  JUMLA KUU
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-[#194A78]">
                  {formatCurrency(grandTotal, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-3 pt-3 border-t border-[#E3ECE5]">
              <p className="text-xs font-semibold text-[#4C6272]">Njia ya Malipo</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['cash', 'Taslimu', Banknote],
                    ['mobile', 'Simu', Smartphone],
                    ['bank', 'Benki / Kadi', CreditCard],
                    ['credit', 'Mkopo', Building2],
                  ] as [PaymentMethod, string, typeof Banknote][]
                ).map(([id, label, Icon]) => {
                  const active = paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(id);
                        setAmountPaidInput('');
                      }}
                      className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? id === 'credit'
                            ? 'bg-[#FEF3C7] border-[#B45309] text-[#92400E]'
                            : 'bg-[#E8F1F9] border-[#2364A0] text-[#194A78]'
                          : 'bg-[#F8FAF8] border-[#CBD8CE] text-[#4C6272] hover:text-[#112233]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Cash input & change */}
              {paymentMethod === 'cash' && grandTotal > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#4C6272]">
                    Kiasi alichotoa mteja ({settings.currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                    placeholder={String(grandTotal)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {quickCashOptions.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountPaidInput(String(amt))}
                        className="px-2.5 py-1 text-xs font-mono tabular-nums bg-[#F2F7F3] hover:bg-[#E2ECE4] border border-[#CBD8CE] rounded cursor-pointer"
                      >
                        {amt === grandTotal ? 'Kamili' : formatNumber(amt)}
                      </button>
                    ))}
                  </div>
                  {cashTendered >= grandTotal && amountPaidInput !== '' && (
                    <div className="flex items-center justify-between bg-[#E6F4EA] border border-[#BBDFC5] rounded-lg px-3 py-2 text-xs font-semibold text-[#166534]">
                      <span>Chenji ya mteja</span>
                      <span className="font-mono tabular-nums text-sm">
                        {formatCurrency(changeDue, settings.currencySymbol)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile / Bank ref */}
              {(paymentMethod === 'mobile' || paymentMethod === 'bank') && (
                <div>
                  <label className="block text-xs font-medium text-[#4C6272] mb-1">
                    Namba ya Muamala / Kumbukumbu (Hiari)
                  </label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={
                      paymentMethod === 'mobile' ? 'Mfano: MPESA-88412K' : 'Mfano: CRDB-2026991'
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>
              )}

              {/* Credit customer fields */}
              {paymentMethod === 'credit' && (
                <div className="space-y-3 bg-[#FFFBEB] border border-[#F5D08A] rounded-lg p-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#78350F] mb-1">
                      Chagua Mteja Aliyepo au Andika Mpya
                    </label>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E6C27A] rounded-lg outline-none"
                    >
                      <option value="">-- Mteja Mpya --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone || 'Hakuna simu'}) — Deni:{' '}
                          {formatCurrency(c.balance, settings.currencySymbol)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedCustomerId && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Jina la mteja *"
                        className="px-3 py-2 text-sm bg-white border border-[#E6C27A] rounded-lg outline-none"
                      />
                      <input
                        type="text"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Namba ya simu"
                        className="px-3 py-2 text-sm bg-white border border-[#E6C27A] rounded-lg outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-[#78350F] mb-1">
                        Malipo ya Awali (Hiari)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={grandTotal}
                        value={amountPaidInput}
                        onChange={(e) => setAmountPaidInput(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#E6C27A] rounded-lg outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#78350F] mb-1">
                        Tarehe ya Kulipa
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6C27A] rounded-lg outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-[#92400E] pt-1">
                    <span>Deni litakalobaki</span>
                    <span className="font-mono tabular-nums text-sm">
                      {formatCurrency(creditBalance, settings.currencySymbol)}
                    </span>
                  </div>
                </div>
              )}

              {/* Optional customer name for cash receipts */}
              {paymentMethod !== 'credit' && (
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Jina la mteja kwenye risiti (hiari)"
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              )}

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Maelezo ya ziada (hiari)"
                className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className="w-full py-3 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:bg-[#CBD8CE] disabled:cursor-not-allowed text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Kamilisha Mauzo
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
