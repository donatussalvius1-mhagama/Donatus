import { ArrowDownToLine, Edit2, PackagePlus, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Product, ShopSettings } from '../types/pos';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  downloadCsv,
  formatCurrency,
  PRODUCT_UNITS,
} from '../utils/format';

interface ProductsViewProps {
  products: Product[];
  settings: ShopSettings;
  onAddProduct: (payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Product;
  onUpdateProduct: (id: string, updates: Partial<Omit<Product, 'id' | 'createdAt'>>) => void;
  onDeleteProduct: (id: string) => void;
  onRestockProduct: (productId: string, quantityAdded: number, unitCost: number, supplier?: string) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type StockFilter = 'all' | 'low' | 'out';

export function ProductsView({
  products,
  settings,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRestockProduct,
  onNotify,
}: ProductsViewProps) {
  const sym = settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<'name' | 'stock_asc' | 'price_desc'>('name');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState(DEFAULT_PRODUCT_CATEGORIES[0]);
  const [unit, setUnit] = useState(PRODUCT_UNITS[0]);
  const [costPrice, setCostPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stock, setStock] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [supplier, setSupplier] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('');
  const [restockCost, setRestockCost] = useState('');
  const [restockSupplier, setRestockSupplier] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set([...DEFAULT_PRODUCT_CATEGORIES, ...products.map((p) => p.category)]);
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.lowStockThreshold)) return false;
        if (stockFilter === 'out' && p.stock !== 0) return false;
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.barcode.toLowerCase().includes(q) &&
          !p.supplier.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'stock_asc') return a.stock - b.stock;
        if (sortBy === 'price_desc') return b.sellPrice - a.sellPrice;
        return a.name.localeCompare(b.name);
      });
  }, [products, search, categoryFilter, stockFilter, sortBy]);

  const totalInventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.costPrice * p.stock, 0),
    [products],
  );
  const totalRetailValue = useMemo(
    () => products.reduce((sum, p) => sum + p.sellPrice * p.stock, 0),
    [products],
  );
  const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
  const outCount = products.filter((p) => p.stock === 0).length;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setBarcode('');
    setCategory(DEFAULT_PRODUCT_CATEGORIES[0]);
    setUnit(PRODUCT_UNITS[0]);
    setCostPrice('');
    setSellPrice('');
    setStock('');
    setLowStockThreshold('5');
    setSupplier('');
    setExpiryDate('');
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setBarcode(p.barcode);
    setCategory(p.category);
    setUnit(p.unit);
    setCostPrice(String(p.costPrice));
    setSellPrice(String(p.sellPrice));
    setStock(String(p.stock));
    setLowStockThreshold(String(p.lowStockThreshold));
    setSupplier(p.supplier);
    setExpiryDate(p.expiryDate || '');
    setFormOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Tafadhali weka jina la bidhaa.', 'error');
      return;
    }
    const costNum = Math.max(0, Number(costPrice) || 0);
    const sellNum = Math.max(0, Number(sellPrice) || 0);
    const stockNum = Math.max(0, Number(stock) || 0);
    const lowNum = Math.max(0, Number(lowStockThreshold) || 0);

    if (sellNum <= 0) {
      onNotify('Bei ya kuuza lazima iwe zaidi ya 0.', 'error');
      return;
    }

    const payload = {
      name: name.trim(),
      barcode: barcode.trim(),
      category: category.trim() || 'Nyingine',
      unit: unit.trim() || 'Pcs',
      costPrice: costNum,
      sellPrice: sellNum,
      stock: stockNum,
      lowStockThreshold: lowNum,
      supplier: supplier.trim(),
      expiryDate: expiryDate || undefined,
    };

    if (editing) {
      onUpdateProduct(editing.id, payload);
      onNotify(`Bidhaa "${payload.name}" imesasishwa.`, 'success');
    } else {
      onAddProduct(payload);
      onNotify(`Bidhaa "${payload.name}" imeongezwa stoo.`, 'success');
    }
    setFormOpen(false);
  };

  const handleRestock = (e: FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Math.max(0, Number(restockQty) || 0);
    if (qty <= 0) {
      onNotify('Weka idadi sahihi ya kuongeza stoo.', 'error');
      return;
    }
    onRestockProduct(restockTarget.id, qty, Number(restockCost) || 0, restockSupplier);
    onNotify(`Stoo ya "${restockTarget.name}" imeongezwa kwa ${qty} ${restockTarget.unit}.`, 'success');
    setRestockTarget(null);
  };

  const handleExport = () => {
    downloadCsv(
      `bidhaa-salvius-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Jina', 'Barcode', 'Kundi', 'Kipimo', 'Bei ya Kununua', 'Bei ya Kuuza', 'Stoo', 'Kiwango cha Chini', 'Msambazaji'],
      filtered.map((p) => [
        p.name,
        p.barcode,
        p.category,
        p.unit,
        p.costPrice,
        p.sellPrice,
        p.stock,
        p.lowStockThreshold,
        p.supplier,
      ]),
    );
    onNotify('Orodha ya bidhaa (CSV) imepakuliwa.', 'success');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#112233]">
            Bidhaa & Usimamizi wa Stoo
          </h1>
          <p className="text-sm text-[#4C6272] mt-0.5">
            Ongeza bidhaa mpya, hariri bei na fuatilia kiasi kilichobaki stoo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5F9F6] border border-[#CBD8CE] text-xs font-semibold text-[#112233] cursor-pointer whitespace-nowrap"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Pakua CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Ongeza Bidhaa
          </button>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla ya Aina</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#112233] mt-1">
            {products.length}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Mtaji wa Stoo</p>
          <p className="font-mono tabular-nums text-lg font-bold text-[#194A78] mt-1">
            {formatCurrency(totalInventoryValue, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Thamani ya Mauzo</p>
          <p className="font-mono tabular-nums text-lg font-bold text-[#166534] mt-1">
            {formatCurrency(totalRetailValue, sym)}
          </p>
        </div>
        <div className="bg-[#E3F5E8] border border-[#B6E0C3] rounded-xl p-4">
          <p className="text-xs text-[#14532D] font-medium">Tahadhari ya Stoo</p>
          <p className="font-mono tabular-nums text-lg font-bold text-[#14532D] mt-1">
            {lowCount} Chini · {outCount} Zimeisha
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta jina, barcode au msambazaji..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex items-center gap-1 p-1 bg-[#F2F7F3] rounded-lg">
            {(
              [
                ['all', 'Zote'],
                ['low', 'Chini'],
                ['out', 'Zimeisha'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStockFilter(val)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  stockFilter === val
                    ? 'bg-white text-[#194A78] shadow-xs'
                    : 'text-[#4C6272] hover:text-[#112233]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 text-xs bg-white border border-[#CBD8CE] rounded-lg outline-none"
          >
            <option value="name">Panga: Jina (A-Z)</option>
            <option value="stock_asc">Panga: Stoo ndogo kwanza</option>
            <option value="price_desc">Panga: Bei kubwa kwanza</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F9F6] border-b border-[#D4E0D7] text-[11px] font-bold text-[#4C6272]">
                <th className="py-3 px-4">Bidhaa</th>
                <th className="py-3 px-4">Kundi</th>
                <th className="py-3 px-4 text-right">Bei Kununua</th>
                <th className="py-3 px-4 text-right">Bei Kuuza</th>
                <th className="py-3 px-4 text-right">Faida / Kipimo</th>
                <th className="py-3 px-4 text-right">Stoo</th>
                <th className="py-3 px-4 text-right">Hatua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EEE8] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#4C6272]">
                    Hakuna bidhaa zilizopatikana kwa vigezo ulivyochagua.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const unitProfit = p.sellPrice - p.costPrice;
                  const isOut = p.stock === 0;
                  const isLow = !isOut && p.stock <= p.lowStockThreshold;
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FCFA]">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#112233]">{p.name}</p>
                        <p className="text-xs text-[#4C6272]">
                          {p.barcode || 'Hakuna barcode'}
                          {p.supplier ? ` · ${p.supplier}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4C6272]">{p.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#4C6272]">
                        {formatCurrency(p.costPrice, sym)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-bold text-[#112233]">
                        {formatCurrency(p.sellPrice, sym)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#166534] font-semibold">
                        {formatCurrency(unitProfit, sym)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`font-mono tabular-nums text-xs font-bold ${
                            isOut
                              ? 'text-[#B91C1C]'
                              : isLow
                                ? 'text-[#B45309]'
                                : 'text-[#166534]'
                          }`}
                        >
                          {p.stock} {p.unit}
                        </span>
                        <p className="text-[11px] text-[#4C6272]">
                          {isOut ? 'Imeisha' : isLow ? 'Imepungua' : 'Ipo'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(p);
                              setRestockQty('');
                              setRestockCost(String(p.costPrice));
                              setRestockSupplier(p.supplier);
                            }}
                            title="Ongeza Stoo"
                            className="p-1.5 rounded-md text-[#166534] hover:bg-[#E3F5E8] cursor-pointer"
                          >
                            <PackagePlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Hariri Bidhaa"
                            className="p-1.5 rounded-md text-[#194A78] hover:bg-[#E8F1F9] cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1 pl-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProduct(p.id);
                                  setConfirmDeleteId(null);
                                  onNotify(`Bidhaa "${p.name}" imefutwa.`, 'info');
                                }}
                                className="px-2 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white rounded cursor-pointer"
                              >
                                Futa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-[#4C6272] cursor-pointer"
                              >
                                Ghairi
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              title="Futa Bidhaa"
                              className="p-1.5 rounded-md text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#112233]">
                {editing ? 'Hariri Bidhaa' : 'Ongeza Bidhaa Mpya'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-[#4C6272] hover:text-[#112233] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Bidhaa *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mfano: Sukari Kagera 1Kg"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Barcode / Namba ya Bidhaa
                  </label>
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Hiari"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Kundi</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Kipimo</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
                  >
                    {PRODUCT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Msambazaji
                  </label>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Jina la msambazaji"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Bei ya Kununua ({sym}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Bei ya Kuuza ({sym}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Idadi Iliyopo Stoo *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kiwango cha Tahadhari
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Tarehe ya Mwisho wa Matumizi (Hiari)
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6EEE8]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#4C6272] hover:bg-[#F2F7F3] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer"
                >
                  {editing ? 'Hifadhi Mabadiliko' : 'Hifadhi Bidhaa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#112233]">
                Ongeza Stoo: {restockTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-1 text-[#4C6272] hover:text-[#112233] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRestock} className="p-5 space-y-3.5">
              <p className="text-xs text-[#4C6272]">
                Stoo ya sasa:{' '}
                <strong className="text-[#112233]">
                  {restockTarget.stock} {restockTarget.unit}
                </strong>
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Idadi ya Kuongeza ({restockTarget.unit}) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  autoFocus
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Bei Mpya ya Kununua ({sym})
                </label>
                <input
                  type="number"
                  min="0"
                  value={restockCost}
                  onChange={(e) => setRestockCost(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Msambazaji
                </label>
                <input
                  type="text"
                  value={restockSupplier}
                  onChange={(e) => setRestockSupplier(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6EEE8]">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold cursor-pointer"
                >
                  Ongeza Stoo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
