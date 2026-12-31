import { ArrowDownToLine, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Expense, ShopSettings } from '../types/pos';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  downloadCsv,
  formatCurrency,
  formatDateSw,
  isWithinRange,
  paymentMethodShort,
  todayIsoDate,
} from '../utils/format';

interface ExpensesViewProps {
  expenses: Expense[];
  settings: ShopSettings;
  currentUserName: string;
  onAddExpense: (payload: Omit<Expense, 'id' | 'createdAt'>) => Expense;
  onUpdateExpense: (id: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => void;
  onDeleteExpense: (id: string) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ExpensesView({
  expenses,
  settings,
  currentUserName,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onNotify,
}: ExpensesViewProps) {
  const sym = settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mobile' | 'bank'>('cash');
  const [date, setDate] = useState(todayIsoDate());
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
        if (!isWithinRange(e.date, startDate, endDate)) return false;
        if (
          q &&
          !e.description.toLowerCase().includes(q) &&
          !e.recordedBy.toLowerCase().includes(q) &&
          !(e.reference || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, search, categoryFilter, startDate, endDate]);

  const totalFiltered = filtered.reduce((sum, e) => sum + e.amount, 0);
  const todayTotal = expenses
    .filter((e) => e.date === todayIsoDate())
    .reduce((sum, e) => sum + e.amount, 0);

  const openAdd = () => {
    setEditing(null);
    setDescription('');
    setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
    setAmount('');
    setPaymentMethod('cash');
    setDate(todayIsoDate());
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
    setReference(exp.reference || '');
    setNote(exp.note || '');
    setFormOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.max(0, Number(amount) || 0);
    if (!description.trim() || numericAmount <= 0) {
      onNotify('Weka maelezo na kiasi sahihi cha matumizi.', 'error');
      return;
    }

    const payload = {
      description: description.trim(),
      category,
      amount: numericAmount,
      paymentMethod,
      date: date || todayIsoDate(),
      recordedBy: editing ? editing.recordedBy : currentUserName,
      reference: reference.trim() || undefined,
      note: note.trim() || undefined,
    };

    if (editing) {
      onUpdateExpense(editing.id, payload);
      onNotify('Matumizi yamesasishwa.', 'success');
    } else {
      onAddExpense(payload);
      onNotify('Matumizi yamehifadhiwa.', 'success');
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    downloadCsv(
      `matumizi-salvius-${todayIsoDate()}.csv`,
      ['Tarehe', 'Maelezo', 'Kundi', 'Malipo', 'Kiasi', 'Aliyerekodi', 'Kumbukumbu'],
      filtered.map((e) => [
        e.date,
        e.description,
        e.category,
        paymentMethodShort(e.paymentMethod),
        e.amount,
        e.recordedBy,
        e.reference || '',
      ]),
    );
    onNotify('Ripoti ya matumizi (CSV) imepakuliwa.', 'success');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#112233]">Matumizi ya Duka</h1>
          <p className="text-sm text-[#4C6272] mt-0.5">
            Rekodi na fuatilia gharama zote za uendeshaji wa biashara.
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
            Ingiza Matumizi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Matumizi ya Leo</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#B45309] mt-1">
            {formatCurrency(todayTotal, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla (Yaliyochujwa)</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#112233] mt-1">
            {formatCurrency(totalFiltered, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Idadi ya Rekodi</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#194A78] mt-1">
            {filtered.length}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta maelezo, kumbukumbu au aliyerekodi..."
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
            {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-2 text-xs border border-[#CBD8CE] rounded-lg outline-none"
            aria-label="Kuanzia tarehe"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-2 text-xs border border-[#CBD8CE] rounded-lg outline-none"
            aria-label="Hadi tarehe"
          />
        </div>
      </div>

      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F9F6] border-b border-[#D4E0D7] text-[11px] font-bold text-[#4C6272]">
                <th className="py-3 px-4">Tarehe</th>
                <th className="py-3 px-4">Maelezo</th>
                <th className="py-3 px-4">Kundi</th>
                <th className="py-3 px-4">Malipo</th>
                <th className="py-3 px-4">Aliyerekodi</th>
                <th className="py-3 px-4 text-right">Kiasi</th>
                <th className="py-3 px-4 text-right">Hatua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EEE8] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#4C6272]">
                    Hakuna matumizi yaliyorekodiwa kwa kipindi hiki.
                  </td>
                </tr>
              ) : (
                filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F9FCFA]">
                    <td className="py-3 px-4 text-xs whitespace-nowrap">{formatDateSw(exp.date)}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#112233]">{exp.description}</p>
                      {exp.reference && (
                        <p className="text-[11px] font-mono text-[#4C6272]">{exp.reference}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4C6272]">{exp.category}</td>
                    <td className="py-3 px-4 text-xs text-[#4C6272]">
                      {paymentMethodShort(exp.paymentMethod)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4C6272]">{exp.recordedBy}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-bold text-[#B45309]">
                      {formatCurrency(exp.amount, sym)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          className="p-1.5 rounded-md text-[#194A78] hover:bg-[#E8F1F9] cursor-pointer"
                          title="Hariri"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === exp.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteExpense(exp.id);
                                setConfirmDeleteId(null);
                                onNotify('Matumizi yamefutwa.', 'info');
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
                            onClick={() => setConfirmDeleteId(exp.id)}
                            className="p-1.5 rounded-md text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                            title="Futa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#112233]">
                {editing ? 'Hariri Matumizi' : 'Ingiza Matumizi Mapya'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-[#4C6272] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Maelezo ya Matumizi *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mfano: Malipo ya LUKU"
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Kundi</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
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
                    Kiasi ({sym}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Njia ya Malipo
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
                  >
                    <option value="cash">Taslimu</option>
                    <option value="mobile">Simu</option>
                    <option value="bank">Benki</option>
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Namba ya Risiti / Kumbukumbu (Hiari)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6EEE8]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer"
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
