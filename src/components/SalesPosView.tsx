import { Minus, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Customer, PaymentMethod, Product, Sale, SaleItem, ShopSettings } from '../types/pos';
import { CompleteSalePayload } from '../hooks/usePosStore';
import { formatCurrency } from '../utils/format';

interface SalesPosViewProps {
  products: Product[];
  customers: Customer[];
  settings: ShopSettings;
  cashierName: string;
  onCompleteSale: (payload: CompleteSalePayload) => Sale;
  onShowReceipt: (sale: Sale) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SalesPosView({
  products,
  customers,
  settings,
  cashierName,
  onCompleteSale,
  onShowReceipt,
  onNotify,
}: SalesPosViewProps) {
  const sym = settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [taxEnabled, setTaxEnabled] = useState(settings.taxEnabled);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  const categories = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.category)));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.barcode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, search, categoryFilter]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify(`"${product.name}" imeisha stoo.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          onNotify(`Stoo iliyobaki ya "${product.name}" ni ${product.stock}.`, 'info');
          return prev;
        }
        return prev.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                quantity: i.quantity + 1,
                lineTotal: (i.quantity + 1) * i.unitPrice,
              }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          quantity: 1,
          costPrice: product.costPrice,
          unitPrice: product.sellPrice,
          lineTotal: product.sellPrice,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    const prod = products.find((p) => p.id === productId);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    if (prod && nextQty > prod.stock) {
      onNotify(`Stoo iliyobaki ya "${prod.name}" ni ${prod.stock}.`, 'info');
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: nextQty, lineTotal: nextQty * i.unitPrice }
          : i,
      ),
    );
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find((p) => p.barcode.toLowerCase() === q);
    if (exact) {
      e.preventDefault();
      addToCart(exact);
      setSearch('');
    }
  };

  const subtotal = cart.reduce((sum, i) => sum + i.lineTotal, 0);
  const safeDiscount = Math.max(0, Math.min(Number(discount) || 0, subtotal));
  const taxable = subtotal - safeDiscount;
  const taxRate = taxEnabled ? settings.taxRate : 0;
  const taxAmount = Math.round((taxable * taxRate) / 100);
  const total = taxable + taxAmount;

  const numericPaid = amountPaid === '' ? (paymentMethod === 'credit' ? 0 : total) : Number(amountPaid) || 0;
  const changeDue = paymentMethod === 'credit' ? 0 : Math.max(0, numericPaid - total);
  const balanceDue = paymentMethod === 'credit' ? Math.max(0, total - numericPaid) : 0;

  const handleCheckout = (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      onNotify('Chagua angalau bidhaa moja kwenye kikapu.', 'error');
      return;
    }
    if (paymentMethod === 'cash' && amountPaid !== '' && numericPaid < total) {
      onNotify('Kiasi kilicholipwa ni pungufu ya jumla ya mauzo.', 'error');
      return;
    }
    if (paymentMethod === 'credit' && !customerId && !newCustomerName.trim()) {
      onNotify('Chagua mteja au andika jina la mteja anayekopa.', 'error');
      return;
    }

    const sale = onCompleteSale({
      items: cart,
      discount: safeDiscount,
      taxRate,
      paymentMethod,
      amountPaid: numericPaid,
      paymentRef: paymentRef.trim() || undefined,
      customerId: paymentMethod === 'credit' ? customerId || undefined : undefined,
      newCustomerName: paymentMethod === 'credit' && !customerId ? newCustomerName.trim() : undefined,
      newCustomerPhone: paymentMethod === 'credit' && !customerId ? newCustomerPhone.trim() : undefined,
      dueDate: paymentMethod === 'credit' ? dueDate || undefined : undefined,
      cashierName,
      note: note.trim() || undefined,
    });

    setCart([]);
    setDiscount('0');
    setAmountPaid('');
    setPaymentRef('');
    setCustomerId('');
    setNewCustomerName('');
    setNewCustomerPhone('');
    setDueDate('');
    setNote('');
    onNotify(`Mauzo ${sale.receiptNo} yamekamilika!`, 'success');
    onShowReceipt(sale);
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product catalog */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#112233]">Fanya Mauzo</h1>
            <p className="text-sm text-[#4C6272] mt-0.5">
              Chagua bidhaa au scan barcode kuongeza kwenye kikapu.
            </p>
          </div>

          <div className="bg-white border border-[#D4E0D7] rounded-xl p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Tafuta jina au scan barcode + Enter..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#CBD8CE] rounded-lg outline-none"
            >
              <option value="all">Makundi yote</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((p) => {
              const inCart = cart.find((i) => i.productId === p.id);
              const outOfStock = p.stock <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(p)}
                  className={`text-left bg-white border rounded-xl p-3.5 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                    inCart
                      ? 'border-[#2364A0] bg-[#F5F9FC]'
                      : 'border-[#D4E0D7] hover:border-[#2364A0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-bold text-[#112233] leading-snug">
                      {p.name}
                    </p>
                    {inCart && (
                      <span className="font-mono text-xs font-bold text-[#194A78] shrink-0">
                        x{inCart.quantity}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#4C6272] mt-1">{p.category}</p>
                  <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-[#E6EEE8]">
                    <span className="font-mono tabular-nums text-xs font-bold text-[#194A78]">
                      {formatCurrency(p.sellPrice, sym)}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        outOfStock
                          ? 'text-[#B91C1C]'
                          : p.stock <= p.lowStockThreshold
                            ? 'text-[#B45309]'
                            : 'text-[#166534]'
                      }`}
                    >
                      {outOfStock ? 'Imeisha' : `Stoo: ${p.stock}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Sticky checkout cart (clears TopNav + sticky BackBar) */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-5 lg:sticky lg:top-32 bg-white border border-[#CBD8CE] rounded-2xl overflow-hidden shadow-xs"
        >
          <div className="px-5 py-3.5 bg-[#F5F9FC] border-b border-[#D4E0D7] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#194A78]" />
              <h2 className="font-display text-sm font-bold text-[#112233]">
                Kikapu cha Mauzo ({cart.reduce((s, i) => s + i.quantity, 0)})
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
              >
                Futa yote
              </button>
            )}
          </div>

          <div className="p-4 space-y-4">
            {cart.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#4C6272]">
                Bado hujachagua bidhaa. Bonyeza bidhaa upande wa kushoto kuongeza.
              </p>
            ) : (
              <div className="divide-y divide-[#E6EEE8] max-h-60 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#112233] truncate">{item.name}</p>
                      <p className="text-[11px] font-mono text-[#4C6272]">
                        {formatCurrency(item.unitPrice, sym)} / {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="w-7 h-7 rounded bg-[#F2F7F3] hover:bg-[#DCE6DE] flex items-center justify-center cursor-pointer"
                        aria-label="Punguza"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="w-7 h-7 rounded bg-[#F2F7F3] hover:bg-[#DCE6DE] flex items-center justify-center cursor-pointer"
                        aria-label="Ongeza"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, 0)}
                        className="p-1 text-[#B91C1C] hover:bg-[#FEE2E2] rounded ml-0.5 cursor-pointer"
                        aria-label="Ondoa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="w-20 text-right font-mono tabular-nums text-xs font-bold text-[#112233] shrink-0">
                      {formatCurrency(item.lineTotal, sym)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Totals */}
            <div className="space-y-2 pt-3 border-t border-[#D4E0D7] text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#4C6272]">Jumla ndogo</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatCurrency(subtotal, sym)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label htmlFor="pos-discount" className="text-[#4C6272]">
                  Punguzo ({sym})
                </label>
                <input
                  id="pos-discount"
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-28 px-2 py-1 text-right font-mono border border-[#CBD8CE] rounded outline-none focus:border-[#2364A0]"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-[#4C6272] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxEnabled}
                    onChange={(e) => setTaxEnabled(e.target.checked)}
                    className="accent-[#2364A0]"
                  />
                  VAT ({settings.taxRate}%)
                </label>
                <span className="font-mono tabular-nums">
                  {formatCurrency(taxAmount, sym)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E6EEE8] text-base">
                <span className="font-display font-bold text-[#112233]">JUMLA KUU</span>
                <span className="font-mono tabular-nums font-extrabold text-[#194A78]">
                  {formatCurrency(total, sym)}
                </span>
              </div>
            </div>

            {/* Payment method */}
            <div className="space-y-3 pt-2 border-t border-[#E6EEE8]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F2F7F3] rounded-lg">
                {(
                  [
                    ['cash', 'Taslimu'],
                    ['mobile', 'Simu'],
                    ['bank', 'Benki'],
                    ['credit', 'Mkopo'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPaymentMethod(val)}
                    className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      paymentMethod === val
                        ? 'bg-[#2364A0] text-white'
                        : 'text-[#4C6272] hover:text-[#112233]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {paymentMethod === 'cash' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="pos-paid" className="text-xs font-semibold text-[#4C6272]">
                      Kiasi Alichotoa Mteja
                    </label>
                    <input
                      id="pos-paid"
                      type="number"
                      min="0"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      placeholder={String(total)}
                      className="w-36 px-3 py-1.5 text-right text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs bg-[#E3F5E8] border border-[#B6E0C3] rounded-lg px-3 py-2 text-[#14532D]">
                    <span className="font-semibold">Chenji ya Kurudisha</span>
                    <span className="font-mono tabular-nums font-bold">
                      {formatCurrency(changeDue, sym)}
                    </span>
                  </div>
                </div>
              )}

              {(paymentMethod === 'mobile' || paymentMethod === 'bank') && (
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Namba ya Muamala / Kumbukumbu (Hiari)
                  </label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={paymentMethod === 'mobile' ? 'Mfano: MPESA99412' : 'Mfano: CRDB-1204'}
                    className="w-full px-3 py-2 text-xs border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
              )}

              {paymentMethod === 'credit' && (
                <div className="space-y-2.5 bg-[#F5F9F6] border border-[#D4E0D7] rounded-lg p-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                      Chagua Mteja Aliyepo
                    </label>
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none"
                    >
                      <option value="">-- Au sajili mteja mpya hapa chini --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone || 'Hana simu'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!customerId && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                        placeholder="Jina la mteja *"
                        className="px-2.5 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none"
                      />
                      <input
                        type="text"
                        value={newCustomerPhone}
                        onChange={(e) => setNewCustomerPhone(e.target.value)}
                        placeholder="Namba ya simu"
                        className="px-2.5 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4C6272] mb-0.5">
                        Malipo ya Awali ({sym})
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#CBD8CE] rounded-md outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4C6272] mb-0.5">
                        Tarehe ya Kulipa
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none"
                      />
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-[#B45309]">
                    Salio la Deni: {formatCurrency(balanceDue, sym)}
                  </p>
                </div>
              )}

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Maelezo mafupi (hiari)"
                className="w-full px-3 py-1.5 text-xs border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
              />
            </div>

            <button
              type="submit"
              disabled={cart.length === 0}
              className="w-full py-3 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-50 text-white font-display font-bold text-sm transition-colors cursor-pointer"
            >
              Kamilisha Mauzo & Toa Risiti
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
