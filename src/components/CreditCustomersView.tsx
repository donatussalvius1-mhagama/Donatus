import {
  Banknote,
  Copy,
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { AddDebtPaymentPayload, AddManualCustomerPayload } from '../hooks/usePosStore';
import { Customer, ShopSettings } from '../types/pos';
import {
  copyTextToClipboard,
  downloadCsv,
  formatCurrency,
  formatDateSw,
  formatDateTimeSw,
  isOverdue,
  toDateInputValue,
} from '../utils/format';

interface CreditCustomersViewProps {
  customers: Customer[];
  settings: ShopSettings;
  onAddManualCustomer: (payload: AddManualCustomerPayload) => void;
  onAddDebtPayment: (payload: AddDebtPaymentPayload) => void;
  onDeleteCustomer: (id: string) => void;
  onBack: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type DebtFilter = 'all' | 'owing' | 'overdue' | 'settled';

export function CreditCustomersView({
  customers,
  settings,
  onAddManualCustomer,
  onAddDebtPayment,
  onDeleteCustomer,
  onBack,
  onNotify,
}: CreditCustomersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DebtFilter>('all');

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newDebt, setNewDebt] = useState('');
  const [newDueDate, setNewDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toDateInputValue(d);
  });
  const [newNotes, setNewNotes] = useState('');

  const [payTarget, setPayTarget] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'mobile' | 'bank'>('cash');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const [statementCustomer, setStatementCustomer] = useState<Customer | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        const overdue = c.balance > 0 && isOverdue(c.lastDueDate);
        if (filter === 'owing' && c.balance <= 0) return false;
        if (filter === 'overdue' && !overdue) return false;
        if (filter === 'settled' && c.balance > 0) return false;
        if (q) {
          return (
            c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            (c.address || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.balance - a.balance);
  }, [customers, search, filter]);

  const summary = useMemo(() => {
    const totalBalance = customers.reduce((s, c) => s + c.balance, 0);
    const totalPaid = customers.reduce((s, c) => s + c.totalPaid, 0);
    const owingCount = customers.filter((c) => c.balance > 0).length;
    const overdueCount = customers.filter((c) => c.balance > 0 && isOverdue(c.lastDueDate)).length;
    return { totalBalance, totalPaid, owingCount, overdueCount };
  }, [customers]);

  const handleCreateCustomer = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onNotify('Tafadhali weka jina la mteja.', 'error');
      return;
    }
    onAddManualCustomer({
      name: newName,
      phone: newPhone,
      address: newAddress,
      openingDebt: Number(newDebt) || 0,
      dueDate: Number(newDebt) > 0 ? newDueDate : undefined,
      notes: newNotes,
    });
    onNotify(`Mteja "${newName.trim()}" ameongezwa.`, 'success');
    setAddOpen(false);
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setNewDebt('');
    setNewNotes('');
  };

  const openPaymentModal = (customer: Customer) => {
    setPayTarget(customer);
    setPayAmount(String(customer.balance));
    setPayMethod('cash');
    setPayRef('');
    setPayNote('');
  };

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onNotify('Ingiza kiasi sahihi cha malipo.', 'error');
      return;
    }
    onAddDebtPayment({
      customerId: payTarget.id,
      amount: amt,
      method: payMethod,
      reference: payRef,
      note: payNote,
    });
    onNotify(
      `Malipo ya ${formatCurrency(Math.min(amt, payTarget.balance), settings.currencySymbol)} kutoka kwa ${payTarget.name} yamerekodiwa.`,
      'success',
    );
    setPayTarget(null);
  };

  const handleCopyReminder = async (c: Customer) => {
    const msg = [
      `Habari ${c.name},`,
      `Huu ni ukumbusho kutoka ${settings.shopName} kuhusu deni lako linalobaki la ${formatCurrency(c.balance, settings.currencySymbol)}.`,
      c.lastDueDate ? `Tarehe ya mwisho ya malipo: ${formatDateSw(c.lastDueDate)}.` : '',
      settings.phone ? `Kwa maelezo zaidi wasiliana nasi kupitia ${settings.phone}.` : '',
      'Asante kwa ushirikiano wako.',
    ]
      .filter(Boolean)
      .join(' ');
    const ok = await copyTextToClipboard(msg);
    onNotify(
      ok ? 'Ujumbe wa ukumbusho umenakiliwa!' : 'Imeshindikana kunakili ujumbe.',
      ok ? 'success' : 'error',
    );
  };

  const handleExportCsv = () => {
    downloadCsv(
      'wateja-waliokopa.csv',
      ['Jina la Mteja', 'Simu', 'Anwani', 'Jumla ya Mkopo', 'Amelipa', 'Baki', 'Tarehe ya Mwisho', 'Hali'],
      filtered.map((c) => {
        const status =
          c.balance === 0
            ? 'Amemaliza'
            : isOverdue(c.lastDueDate)
              ? 'Imechelewa'
              : c.totalPaid > 0
                ? 'Amelipa Nusu'
                : 'Haijalipwa';
        return [
          c.name,
          c.phone,
          c.address || '',
          c.totalDebt,
          c.totalPaid,
          c.balance,
          c.lastDueDate || '',
          status,
        ];
      }),
    );
    onNotify('Faili la CSV la madeni limepakuliwa.', 'info');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Wateja Waliokopa
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Fuatilia orodha ya wadaiwa, pokea malipo ya madeni na tuma taarifa kwa urahisi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Pakua CSV
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Ongeza Mteja / Deni
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE5]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Jumla Inayodaiwa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B45309] mt-1">
            {formatCurrency(summary.totalBalance, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Jumla Iliyokwishalipwa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#166534] mt-1">
            {formatCurrency(summary.totalPaid, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Wateja Wenye Deni</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#112233] mt-1">
            {summary.owingCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Madeni Yaliyochelewa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] mt-1">
            {summary.overdueCount}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta jina la mteja, namba ya simu au anwani..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg w-fit">
          {(
            [
              ['all', `Wote (${customers.length})`],
              ['owing', `Wenye Deni (${summary.owingCount})`],
              ['overdue', `Yaliyochelewa (${summary.overdueCount})`],
              ['settled', 'Waliomaliza'],
            ] as [DebtFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                filter === id
                  ? 'bg-white text-[#112233] shadow-sm font-semibold'
                  : 'text-[#4C6272] hover:text-[#112233]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-lg font-bold text-[#112233]">
              Hakuna wateja waliopatikana
            </p>
            <p className="text-sm text-[#4C6272] mt-1">
              Wateja wa mkopo huongezeka kiotomatiki unapofanya mauzo ya mkopo au unaweza kuongeza
              hapa.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D4E0D7] bg-[#F5F9F6] text-[#4C6272] text-xs font-semibold">
                  <th className="text-left px-4 py-3">Mteja</th>
                  <th className="text-right px-4 py-3">Jumla ya Mkopo</th>
                  <th className="text-right px-4 py-3">Amelipa</th>
                  <th className="text-right px-4 py-3">Baki ya Deni</th>
                  <th className="text-left px-4 py-3">Tarehe ya Mwisho</th>
                  <th className="text-left px-4 py-3">Hali</th>
                  <th className="text-right px-4 py-3">Vitendo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE9]">
                {filtered.map((c) => {
                  const overdue = c.balance > 0 && isOverdue(c.lastDueDate);
                  const statusLabel =
                    c.balance === 0
                      ? 'Amemaliza'
                      : overdue
                        ? 'Imechelewa'
                        : c.totalPaid > 0
                          ? 'Amelipa Nusu'
                          : 'Haijalipwa';
                  const statusColor =
                    c.balance === 0
                      ? 'text-[#166534] font-semibold'
                      : overdue
                        ? 'text-[#B91C1C] font-semibold'
                        : 'text-[#B45309] font-semibold';

                  return (
                    <tr key={c.id} className="hover:bg-[#F8FBF9]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#112233]">{c.name}</div>
                        <div className="text-xs text-[#4C6272] mt-0.5 font-mono">
                          {c.phone || 'Hakuna simu'}
                          {c.address ? ` · ${c.address}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#4C6272] whitespace-nowrap">
                        {formatCurrency(c.totalDebt, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#166534] whitespace-nowrap">
                        {formatCurrency(c.totalPaid, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#112233] whitespace-nowrap">
                        {formatCurrency(c.balance, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#4C6272] whitespace-nowrap">
                        {c.balance > 0 && c.lastDueDate ? formatDateSw(c.lastDueDate) : '—'}
                      </td>
                      <td className={`px-4 py-3 text-xs whitespace-nowrap ${statusColor}`}>
                        {statusLabel}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {confirmDeleteId === c.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomer(c.id);
                                setConfirmDeleteId(null);
                                onNotify(`Mteja "${c.name}" amefutwa.`, 'info');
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
                            {c.balance > 0 && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#E6F4EA] rounded-md cursor-pointer"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                Lipa
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setStatementCustomer(c)}
                              title="Historia / Taarifa ya deni"
                              className="p-1.5 text-[#194A78] hover:bg-[#E8F1F9] rounded-md cursor-pointer"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            {c.balance > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCopyReminder(c)}
                                title="Nakili ujumbe wa ukumbusho"
                                className="p-1.5 text-[#B45309] hover:bg-[#FEF3C7] rounded-md cursor-pointer"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(c.id)}
                              title="Futa mteja"
                              className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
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

      {/* Add Manual Customer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-md overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <h2 className="font-display text-lg font-bold text-[#112233]">
                Ongeza Mteja / Deni la Awali
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 text-[#4C6272] hover:text-[#112233] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Jina Kamili la Mteja *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Namba ya Simu
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="07XX XXX XXX"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Anwani</label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Mtaa / Wilaya"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Deni la Awali ({settings.currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newDebt}
                    onChange={(e) => setNewDebt(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Tarehe ya Kulipa
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Maelezo (Hiari)
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECE5]">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 text-sm text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#2364A0] hover:bg-[#194A78] rounded-lg cursor-pointer"
                >
                  Hifadhi Mteja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <h2 className="font-display text-lg font-bold text-[#112233]">Pokea Malipo ya Deni</h2>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="p-1.5 text-[#4C6272] hover:text-[#112233] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              <div className="bg-[#FFFBEB] border border-[#F5D08A] rounded-lg p-3.5 text-sm">
                <p className="font-semibold text-[#112233]">{payTarget.name}</p>
                <p className="text-xs text-[#92400E] mt-0.5 font-mono tabular-nums font-semibold">
                  Deni linalobaki: {formatCurrency(payTarget.balance, settings.currencySymbol)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Kiasi Kilicholipwa ({settings.currencySymbol}) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={payTarget.balance}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Njia ya Malipo
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as 'cash' | 'mobile' | 'bank')}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg bg-white outline-none"
                  >
                    <option value="cash">Taslimu</option>
                    <option value="mobile">Simu</option>
                    <option value="bank">Benki</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kumbukumbu (Hiari)
                  </label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="MPESA-..."
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Maelezo (Hiari)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECE5]">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2 text-sm text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg cursor-pointer"
                >
                  Rekodi Malipo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Statement Modal */}
      {statementCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-xl w-full max-w-xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#112233]">
                  Taarifa ya Deni · {statementCustomer.name}
                </h2>
                <p className="text-xs text-[#4C6272] font-mono">
                  {statementCustomer.phone || 'Hakuna namba ya simu'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatementCustomer(null)}
                className="p-1.5 text-[#4C6272] hover:text-[#112233] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3 bg-[#F2F7F3] rounded-lg p-3.5 text-center">
                <div>
                  <p className="text-xs text-[#4C6272]">Mkopo Wote</p>
                  <p className="font-mono tabular-nums text-sm font-bold text-[#112233]">
                    {formatCurrency(statementCustomer.totalDebt, settings.currencySymbol)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#4C6272]">Amelipa</p>
                  <p className="font-mono tabular-nums text-sm font-bold text-[#166534]">
                    {formatCurrency(statementCustomer.totalPaid, settings.currencySymbol)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#4C6272]">Baki</p>
                  <p className="font-mono tabular-nums text-sm font-bold text-[#B45309]">
                    {formatCurrency(statementCustomer.balance, settings.currencySymbol)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#4C6272] mb-2">
                  Historia ya Mikopo ({statementCustomer.entries.length})
                </h3>
                {statementCustomer.entries.length === 0 ? (
                  <p className="text-xs text-[#4C6272]">Hakuna rekodi za mkopo.</p>
                ) : (
                  <ul className="divide-y divide-[#E7EFE9] border border-[#E3ECE5] rounded-lg">
                    {statementCustomer.entries.map((entry) => (
                      <li key={entry.id} className="px-3.5 py-2.5 flex justify-between text-xs gap-3">
                        <div>
                          <div className="font-medium text-[#112233]">{entry.description}</div>
                          <div className="text-[#4C6272] font-mono">
                            {formatDateTimeSw(entry.date)}
                          </div>
                        </div>
                        <span
                          className={`font-mono tabular-nums font-semibold whitespace-nowrap ${
                            entry.amount < 0 ? 'text-[#166534]' : 'text-[#112233]'
                          }`}
                        >
                          {formatCurrency(entry.amount, settings.currencySymbol)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#4C6272] mb-2">
                  Historia ya Malipo ({statementCustomer.payments.length})
                </h3>
                {statementCustomer.payments.length === 0 ? (
                  <p className="text-xs text-[#4C6272]">Hajafanya malipo bado.</p>
                ) : (
                  <ul className="divide-y divide-[#E7EFE9] border border-[#E3ECE5] rounded-lg">
                    {statementCustomer.payments.map((pay) => (
                      <li key={pay.id} className="px-3.5 py-2.5 flex justify-between text-xs gap-3">
                        <div>
                          <div className="font-medium text-[#112233]">
                            Malipo ({pay.method === 'cash' ? 'Taslimu' : pay.method === 'mobile' ? 'Simu' : 'Benki'})
                          </div>
                          <div className="text-[#4C6272] font-mono">
                            {formatDateTimeSw(pay.date)}
                            {pay.reference ? ` · ${pay.reference}` : ''}
                            {pay.note ? ` · ${pay.note}` : ''}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-[#166534] whitespace-nowrap">
                          -{formatCurrency(pay.amount, settings.currencySymbol)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 px-6 py-3.5 border-t border-[#E3ECE5] bg-[#F5F9F6]">
              <button
                type="button"
                onClick={() => handleCopyReminder(statementCustomer)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Nakili Ukumbusho
              </button>
              <button
                type="button"
                onClick={() => setStatementCustomer(null)}
                className="px-4 py-2 rounded-lg bg-[#2364A0] text-white text-xs font-semibold cursor-pointer"
              >
                Funga
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
