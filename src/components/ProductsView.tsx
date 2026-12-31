import {
  Download,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Product, ProductUnit, ShopSettings } from '../types/pos';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  downloadCsv,
  formatCurrency,
  formatNumber,
} from '../utils/format';

interface ProductsViewProps {
  products: Product[];
  settings: ShopSettings;
  onAddProduct: (payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateProduct: (id: string, updates: Partial<Omit<Product, 'id' | 'createdAt'>>) => void;
  onDeleteProduct: (id: string) => void;
  onRestockProduct: (
    id: string,
    quantityAdded: number,
    newCostPrice?: number,
    supplier?: string,
  ) => void;
  onBack: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const UNITS: ProductUnit[] = [
  'Pcs',
  'Kg',
  'Lita',
  'Pakiti',
  'Katoni',
  'Mfuko',
  'Chupa',
  'Sanduku',
];

type StockFilter = 'all' | 'in_stock' | 'low' | 'out';

interface ProductFormState {
  name: string;
  barcode: string;
  category: string;
  unit: string;
  costPrice: string;
  sellPrice: string;
  stock: string;
  lowStockThreshold: string;
  supplier: string;
  expiryDate: string;
}

const emptyForm: ProductFormState = {
  name: '',
  barcode: '',
  category: 'Vyakula',
  unit: 'Pcs',
  costPrice: '',
  sellPrice: '',
  stock: '',
  lowStockThreshold: '10',
  supplier: '',
  expiryDate: '',
};

export function ProductsView({
  products,
  settings,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRestockProduct,
  onBack,
  onNotify,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Zote');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<'name' | 'stock' | 'sellPrice' | 'margin'>('name');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [customCategory, setCustomCategory] = useState('');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('');
  const [restockCost, setRestockCost] = useState('');
  const [restockSupplier, setRestockSupplier] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_PRODUCT_CATEGORIES);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['Zote', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'Zote' && p.category !== categoryFilter) return false;
      if (stockFilter === 'in_stock' && p.stock <= p.lowStockThreshold) return false;
      if (stockFilter === 'low' && (p.stock === 0 || p.stock > p.lowStockThreshold)) return false;
      if (stockFilter === 'out' && p.stock !== 0) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'stock') return a.stock - b.stock;
      if (sortBy === 'sellPrice') return b.sellPrice - a.sellPrice;
      const marginA = a.sellPrice - a.costPrice;
      const marginB = b.sellPrice - b.costPrice;
      return marginB - marginA;
    });
  }, [products, search, categoryFilter, stockFilter, sortBy]);

  const summary = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const totalCostValue = products.reduce((s, p) => s + p.stock * p.costPrice, 0);
    const totalSellValue = products.reduce((s, p) => s + p.stock * p.sellPrice, 0);
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
    const outCount = products.filter((p) => p.stock === 0).length;
    return {
      totalUnits,
      totalCostValue,
      totalSellValue,
      expectedProfit: totalSellValue - totalCostValue,
      lowCount,
      outCount,
    };
  }, [products]);

  const openAddForm = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setCustomCategory('');
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      barcode: product.barcode,
      category: product.category,
      unit: product.unit,
      costPrice: String(product.costPrice),
      sellPrice: String(product.sellPrice),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      supplier: product.supplier,
      expiryDate: product.expiryDate || '',
    });
    setCustomCategory('');
    setFormOpen(true);
  };

  const handleSaveProduct = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const costPrice = Number(form.costPrice);
    const sellPrice = Number(form.sellPrice);
    const stock = Math.max(0, Number(form.stock) || 0);
    const lowStockThreshold = Math.max(0, Number(form.lowStockThreshold) || 5);
    const finalCategory = customCategory.trim() || form.category || 'Mengineyo';

    if (!name) {
      onNotify('Tafadhali weka jina la bidhaa.', 'error');
      return;
    }
    if (!Number.isFinite(costPrice) || costPrice < 0 || !Number.isFinite(sellPrice) || sellPrice <= 0) {
      onNotify('Bei ya kununua na kuuza lazima ziwe namba sahihi.', 'error');
      return;
    }

    const payload = {
      name,
      barcode: form.barcode.trim(),
      category: finalCategory,
      unit: form.unit || 'Pcs',
      costPrice,
      sellPrice,
      stock,
      lowStockThreshold,
      supplier: form.supplier.trim(),
      expiryDate: form.expiryDate || undefined,
    };

    if (editingProduct) {
      onUpdateProduct(editingProduct.id, payload);
      onNotify(`Bidhaa "${name}" imesasishwa.`, 'success');
    } else {
      onAddProduct(payload);
      onNotify(`Bidhaa "${name}" imeongezwa stoo.`, 'success');
    }
    setFormOpen(false);
    setEditingProduct(null);
  };

  const handleOpenRestock = (product: Product) => {
    setRestockTarget(product);
    setRestockQty('');
    setRestockCost(String(product.costPrice));
    setRestockSupplier(product.supplier);
  };

  const handleConfirmRestock = (e: FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Number(restockQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify('Ingiza idadi sahihi ya kuongeza stoo.', 'error');
      return;
    }
    const cost = restockCost !== '' ? Number(restockCost) : undefined;
    onRestockProduct(restockTarget.id, qty, cost, restockSupplier);
    onNotify(`Umeongeza ${qty} ${restockTarget.unit} za "${restockTarget.name}".`, 'success');
    setRestockTarget(null);
  };

  const handleExportCsv = () => {
    downloadCsv(
      'orodha-ya-bidhaa.csv',
      [
        'Jina la Bidhaa',
        'Barcode/SKU',
        'Aina',
        'Kizio',
        'Bei ya Kununua',
        'Bei ya Kuuza',
        'Faida kwa Kizio',
        'Idadi Stoo',
        'Kiwango cha Tahadhari',
        'Msambazaji',
      ],
      filteredProducts.map((p) => [
        p.name,
        p.barcode,
        p.category,
        p.unit,
        p.costPrice,
        p.sellPrice,
        p.sellPrice - p.costPrice,
        p.stock,
        p.lowStockThreshold,
        p.supplier,
      ]),
    );
    onNotify('Faili la CSV la bidhaa limepakuliwa.', 'info');
  };

  const previewCost = Number(form.costPrice) || 0;
  const previewSell = Number(form.sellPrice) || 0;
  const previewProfit = previewSell - previewCost;
  const previewMargin = previewSell > 0 ? Math.round((previewProfit / previewSell) * 100) : 0;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Ingiza Bidhaa na Stoo
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Ongeza bidhaa mpya, sasisha bei, kagua stoo na ongeza mzigo mpya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Pakua CSV
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ongeza Bidhaa Mpya
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE5]">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#4C6272]">Aina za Bidhaa</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-[#112233] mt-1">
            {products.length}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
            Jumla ya vipande: {formatNumber(summary.totalUnits)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#4C6272]">Thamani ya Mtaji (Stoo)</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-[#112233] mt-1">
            {formatCurrency(summary.totalCostValue, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5">Kwa bei ya kununua</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#4C6272]">Thamani ya Mauzo</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-[#194A78] mt-1">
            {formatCurrency(summary.totalSellValue, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#166534] mt-0.5 tabular-nums">
            Faida tarajiwa: {formatCurrency(summary.expectedProfit, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#4C6272]">Tahadhari za Stoo</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-[#B45309] mt-1">
            {summary.lowCount + summary.outCount}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
            {summary.lowCount} chache · {summary.outCount} zimeisha
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tafuta kwa jina la bidhaa, barcode au msambazaji..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Chuja kwa kategoria"
              className="px-3 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  Aina: {cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Panga bidhaa"
              className="px-3 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
            >
              <option value="name">Panga: Jina (A-Z)</option>
              <option value="stock">Panga: Stoo Chache Kwanza</option>
              <option value="sellPrice">Panga: Bei ya Juu</option>
              <option value="margin">Panga: Faida Kubwa</option>
            </select>
          </div>
        </div>

        {/* Segmented stock filter */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg w-fit">
          {(
            [
              ['all', `Zote (${products.length})`],
              ['in_stock', 'Zinatosha'],
              ['low', `Zinakaribia Kuisha (${summary.lowCount})`],
              ['out', `Zimeisha (${summary.outCount})`],
            ] as [StockFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStockFilter(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stockFilter === id
                  ? 'bg-white text-[#112233] shadow-sm font-semibold'
                  : 'text-[#4C6272] hover:text-[#112233]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-lg font-bold text-[#112233]">Hakuna bidhaa zilizopatikana</p>
            <p className="text-sm text-[#4C6272] mt-1">
              {products.length === 0
                ? 'Anza kwa kuingiza bidhaa yako ya kwanza kwenye stoo.'
                : 'Badilisha vigezo vya utafutaji au ongeza bidhaa mpya.'}
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ongeza Bidhaa
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D4E0D7] bg-[#F5F9F6] text-[#4C6272] text-xs font-semibold">
                  <th className="text-left px-4 py-3">Bidhaa</th>
                  <th className="text-left px-4 py-3">Aina</th>
                  <th className="text-right px-4 py-3">Bei Kununua</th>
                  <th className="text-right px-4 py-3">Bei Kuuza</th>
                  <th className="text-right px-4 py-3">Faida / Kizio</th>
                  <th className="text-right px-4 py-3">Stoo</th>
                  <th className="text-left px-4 py-3">Hali</th>
                  <th className="text-right px-4 py-3">Vitendo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE9]">
                {filteredProducts.map((p) => {
                  const unitProfit = p.sellPrice - p.costPrice;
                  const statusLabel =
                    p.stock === 0
                      ? 'Imeisha'
                      : p.stock <= p.lowStockThreshold
                        ? 'Inakaribia kuisha'
                        : 'Inatosha';
                  const statusColor =
                    p.stock === 0
                      ? 'text-[#B91C1C] font-semibold'
                      : p.stock <= p.lowStockThreshold
                        ? 'text-[#B45309] font-semibold'
                        : 'text-[#166534] font-medium';

                  return (
                    <tr key={p.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#112233]">{p.name}</div>
                        <div className="text-xs text-[#4C6272] mt-0.5 font-mono">
                          {p.barcode || 'Hakuna SKU'}
                          {p.supplier ? ` · ${p.supplier}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#4C6272] whitespace-nowrap">{p.category}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#4C6272] whitespace-nowrap">
                        {formatCurrency(p.costPrice, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#112233] whitespace-nowrap">
                        {formatCurrency(p.sellPrice, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className={unitProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}>
                          {formatCurrency(unitProfit, settings.currencySymbol)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#112233] whitespace-nowrap">
                        {formatNumber(p.stock)}{' '}
                        <span className="font-sans font-normal text-xs text-[#4C6272]">
                          {p.unit}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-xs whitespace-nowrap ${statusColor}`}>
                        {statusLabel}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-[#B91C1C] font-medium">Futa?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProduct(p.id);
                                setConfirmDeleteId(null);
                                onNotify(`Bidhaa "${p.name}" imefutwa.`, 'info');
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                            >
                              Ndio
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-[#4C6272] hover:text-[#112233] cursor-pointer"
                            >
                              Hapana
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenRestock(p)}
                              title="Ongeza stoo"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#E6F4EA] rounded-md cursor-pointer transition-colors"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              Ongeza
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              title="Hariri bidhaa"
                              className="p-1.5 text-[#194A78] hover:bg-[#E8F1F9] rounded-md cursor-pointer transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              title="Futa bidhaa"
                              className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <h2 className="font-display text-lg font-bold text-[#112233]">
                {editingProduct ? 'Hariri Taarifa za Bidhaa' : 'Ingiza Bidhaa Mpya'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#4C6272] hover:text-[#112233] hover:bg-[#E7EFE9] cursor-pointer"
                aria-label="Funga dirisha"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Bidhaa *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Mfano: Mchele wa Mbeya 1Kg"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Barcode / Msimbo (SKU)
                  </label>
                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    placeholder="Mfano: 6161001099"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Kizio</label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none bg-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kategoria / Aina
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none bg-white"
                  >
                    {categories
                      .filter((c) => c !== 'Zote')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Au Andika Aina Mpya
                  </label>
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Acha wazi ikiwa umetumia ya kushoto"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Bei ya Kununua ({settings.currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Bei ya Kuuza ({settings.currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={form.sellPrice}
                    onChange={(e) => setForm({ ...form, sellPrice: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                {(previewCost > 0 || previewSell > 0) && (
                  <div className="sm:col-span-2 bg-[#F2F7F3] border border-[#D4E0D7] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#4C6272]">Kadirio la faida kwa kizio kimoja:</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        previewProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {formatCurrency(previewProfit, settings.currencySymbol)} ({previewMargin}%)
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Idadi Iliyopo Stoo *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kiwango cha Tahadhari
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    placeholder="10"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Msambazaji (Hiari)
                  </label>
                  <input
                    type="text"
                    value={form.supplier}
                    onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                    placeholder="Jina la kampuni / mtu"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Tarehe ya Kuisha Muda (Hiari)
                  </label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E3ECE5]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4C6272] hover:text-[#112233] rounded-lg cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#2364A0] hover:bg-[#194A78] rounded-lg cursor-pointer"
                >
                  {editingProduct ? 'Hifadhi Mabadiliko' : 'Hifadhi Bidhaa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <h2 className="font-display text-lg font-bold text-[#112233]">Ongeza Stoo</h2>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-1.5 rounded-lg text-[#4C6272] hover:text-[#112233] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} className="p-6 space-y-4">
              <div className="bg-[#F2F7F3] rounded-lg p-3.5 text-sm">
                <p className="font-semibold text-[#112233]">{restockTarget.name}</p>
                <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
                  Stoo ya sasa: {formatNumber(restockTarget.stock)} {restockTarget.unit}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Idadi ya Kuongeza ({restockTarget.unit}) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  placeholder="Mfano: 50"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Bei Mpya ya Kununua ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={restockCost}
                  onChange={(e) => setRestockCost(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">Msambazaji</label>
                <input
                  type="text"
                  value={restockSupplier}
                  onChange={(e) => setRestockSupplier(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECE5]">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg cursor-pointer"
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
