import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Expense, ShopSettings } from '../types/pos';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  downloadCsv,
  formatCurrency,
  formatDateSw,
  isSameDay,
  isThisMonth,
  toDateInputValue,
} from '../utils/format';

interface ExpensesViewProps {
  expenses: Expense[];
  settings: ShopSettings;
  currentUserName: string;
  onAddExpense: (payload: Omit<Expense, 'id' | 'createdAt'>) => void;
  onUpdateExpense: (id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => void;
  onDeleteExpense: (id: string) => void;
  onBack: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type PeriodFilter = 'all' | 'today' | 'month';

export function ExpensesView({
  expenses,
  settings,
  currentUserName,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onBack,
  onNotify,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Zote');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mobile' | 'bank'>('cash');
  const [date, setDate] = useState(toDateInputValue());
  const [recordedBy, setRecordedBy] = useState(currentUserName);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_EXPENSE_CATEGORIES);
    expenses.forEach((e) => set.add(e.category));
    return ['Zote', ...Array.from(set)];
  }, [expenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'Zote' && e.category !== categoryFilter) return false;
        if (periodFilter === 'today' && !isSameDay(e.date)) return false;
        if (periodFilter === 'month' && !isThisMonth(e.date)) return false;
        if (q) {
          return (
            e.description.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            (e.reference || '').toLowerCase().includes(q) ||
            e.recordedBy.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [expenses, search, categoryFilter, periodFilter]);

  const totals = useMemo(() => {
    const today = expenses.filter((e) => isSameDay(e.date)).reduce((s, e) => s + e.amount, 0);
    const month = expenses.filter((e) => isThisMonth(e.date)).reduce((s, e) => s + e.amount, 0);
    const filteredSum = filtered.reduce((s, e) => s + e.amount, 0);
    const all = expenses.reduce((s, e) => s + e.amount, 0);
    return { today, month, filteredSum, all };
  }, [expenses, filtered]);

  const openAdd = () => {
    setEditing(null);
    setDescription('');
    setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
    setAmount('');
    setPaymentMethod('cash');
    setDate(toDateInputValue());
    setRecordedBy(currentUserName);
    setReference('');
    setNote('');
    setFormOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setDescription(exp.description);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setPaymentMethod(exp.paymentMethod);
    setDate(exp.date);
    setRecordedBy(exp.recordedBy);
    setReference(exp.reference || '');
    setNote(exp.note || '');
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!description.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      onNotify('Tafadhali weka maelezo na kiasi sahihi cha matumizi.', 'error');
      return;
    }

    const payload = {
      description: description.trim(),
      category,
      amount: numAmount,
      paymentMethod,
      date: date || toDateInputValue(),
      recordedBy: recordedBy.trim() || settings.ownerName,
      reference: reference.trim() || undefined,
      note: note.trim() || undefined,
    };

    if (editing) {
      onUpdateExpense(editing.id, payload);
      onNotify('Matumizi yamesasishwa.', 'success');
    } else {
      onAddExpense(payload);
      onNotify('Matumizi mapya yamerekodiwa.', 'success');
    }
    setFormOpen(false);
  };

  const methodLabel = (m: 'cash' | 'mobile' | 'bank') =>
    m === 'cash' ? 'Taslimu' : m === 'mobile' ? 'Simu' : 'Benki';

  const handleExport = () => {
    downloadCsv(
      'ripoti-ya-matumizi.csv',
      ['Tarehe', 'Maelezo', 'Kategoria', 'Kiasi', 'Njia ya Malipo', 'Aliyerekodi', 'Kumbukumbu'],
      filtered.map((e) => [
        e.date,
        e.description,
        e.category,
        e.amount,
        methodLabel(e.paymentMethod),
        e.recordedBy,
        e.reference || '',
      ]),
    );
    onNotify('Faili la CSV la matumizi limepakuliwa.', 'info');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Matumizi ya Biashara
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Ingiza gharama zote za uendeshaji ili kujua faida halisi ya biashara yako.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Pakua CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Ingiza Matumizi
          </button>
        </div>
      </div>

      {/* Totals strip */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE5]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Matumizi ya Leo</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] mt-1">
            {formatCurrency(totals.today, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Matumizi ya Mwezi Huu</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#112233] mt-1">
            {formatCurrency(totals.month, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Jumla Kwenye Orodha Hii</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#194A78] mt-1">
            {formatCurrency(totals.filteredSum, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">{filtered.length} rekodi</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tafuta maelezo, kategoria au namba ya risiti..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Chuja kategoria ya matumizi"
            className="px-3 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'Zote' ? 'Aina Zote' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg w-fit">
          {(
            [
              ['all', 'Yote'],
              ['today', 'Leo'],
              ['month', 'Mwezi Huu'],
            ] as [PeriodFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriodFilter(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                periodFilter === id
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
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-lg font-bold text-[#112233]">
              Hakuna rekodi za matumizi
            </p>
            <p className="text-sm text-[#4C6272] mt-1">
              Bonyeza &ldquo;Ingiza Matumizi&rdquo; kuanza kurekodi gharama zako.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D4E0D7] bg-[#F5F9F6] text-[#4C6272] text-xs font-semibold">
                  <th className="text-left px-4 py-3">Tarehe</th>
                  <th className="text-left px-4 py-3">Maelezo</th>
                  <th className="text-left px-4 py-3">Aina</th>
                  <th className="text-left px-4 py-3">Malipo</th>
                  <th className="text-left px-4 py-3">Aliyerekodi</th>
                  <th className="text-right px-4 py-3">Kiasi</th>
                  <th className="text-right px-4 py-3">Vitendo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE9]">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F8FBF9]">
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#4C6272] whitespace-nowrap">
                      {formatDateSw(exp.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#112233]">{exp.description}</div>
                      {(exp.reference || exp.note) && (
                        <div className="text-xs text-[#4C6272] mt-0.5">
                          {exp.reference && <span className="font-mono">{exp.reference}</span>}
                          {exp.reference && exp.note && ' · '}
                          {exp.note}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#4C6272] whitespace-nowrap">{exp.category}</td>
                    <td className="px-4 py-3 text-[#4C6272] whitespace-nowrap">
                      {methodLabel(exp.paymentMethod)}
                    </td>
                    <td className="px-4 py-3 text-[#4C6272] whitespace-nowrap">{exp.recordedBy}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#B91C1C] whitespace-nowrap">
                      {formatCurrency(exp.amount, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {confirmDeleteId === exp.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteExpense(exp.id);
                              setConfirmDeleteId(null);
                              onNotify('Rekodi ya matumizi imefutwa.', 'info');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            Futa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[#4C6272] cursor-pointer"
                          >
                            Hapana
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(exp)}
                            className="p-1.5 text-[#194A78] hover:bg-[#E8F1F9] rounded-md cursor-pointer"
                            title="Hariri"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(exp.id)}
                            className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                            title="Futa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-lg overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <h2 className="font-display text-lg font-bold text-[#112233]">
                {editing ? 'Hariri Matumizi' : 'Ingiza Matumizi Mapya'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#4C6272] hover:text-[#112233] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Maelezo ya Matumizi *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mfano: Bili ya umeme LUKU"
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Aina / Kategoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg bg-white outline-none"
                  >
                    {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kiasi ({settings.currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Njia ya Malipo
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as 'cash' | 'mobile' | 'bank')
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg bg-white outline-none"
                  >
                    <option value="cash">Taslimu</option>
                    <option value="mobile">Simu (M-Pesa/Tigo/Airtel)</option>
                    <option value="bank">Benki / Kadi</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Tarehe</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Aliyerekodi
                  </label>
                  <input
                    type="text"
                    value={recordedBy}
                    onChange={(e) => setRecordedBy(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Namba ya Risiti (Hiari)
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Mfano: LUKU-102"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Maelezo ya Ziada (Hiari)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECE5]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#2364A0] hover:bg-[#194A78] rounded-lg cursor-pointer"
                >
                  {editing ? 'Hifadhi Mabadiliko' : 'Hifadhi Matumizi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
