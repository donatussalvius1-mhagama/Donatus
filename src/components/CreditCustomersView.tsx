import {
  ArrowDownToLine,
  Banknote,
  Copy,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Customer, ShopSettings } from '../types/pos';
import {
  copyText,
  downloadCsv,
  formatCurrency,
  formatDateSw,
  formatDateTimeSw,
  paymentMethodShort,
  todayIsoDate,
} from '../utils/format';

interface CreditCustomersViewProps {
  customers: Customer[];
  settings: ShopSettings;
  onAddManualCustomer: (payload: {
    name: string;
    phone: string;
    address?: string;
    openingDebt?: number;
    dueDate?: string;
    description?: string;
    notes?: string;
  }) => Customer;
  onAddDebtPayment: (
    customerId: string,
    payload: { amount: number; method: 'cash' | 'mobile' | 'bank'; reference?: string; note?: string },
  ) => void;
  onDeleteCustomer: (id: string) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CreditCustomersView({
  customers,
  settings,
  onAddManualCustomer,
  onAddDebtPayment,
  onDeleteCustomer,
  onNotify,
}: CreditCustomersViewProps) {
  const sym = settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'owing' | 'cleared'>('all');

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [openingDebt, setOpeningDebt] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');

  const [payTarget, setPayTarget] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'mobile' | 'bank'>('cash');
  const [payRef, setPayRef] = useState('');

  const [statementTarget, setStatementTarget] = useState<Customer | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (statusFilter === 'owing' && c.balance <= 0) return false;
        if (statusFilter === 'cleared' && c.balance > 0) return false;
        if (
          q &&
          !c.name.toLowerCase().includes(q) &&
          !c.phone.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.balance - a.balance);
  }, [customers, search, statusFilter]);

  const totalDebt = customers.reduce((s, c) => s + c.totalDebt, 0);
  const totalPaid = customers.reduce((s, c) => s + c.totalPaid, 0);
  const totalBalance = customers.reduce((s, c) => s + c.balance, 0);

  const handleAddCustomer = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Weka jina la mteja.', 'error');
      return;
    }
    onAddManualCustomer({
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim() || undefined,
      openingDebt: Number(openingDebt) || 0,
      dueDate: dueDate || undefined,
      description: description.trim() || undefined,
    });
    setAddOpen(false);
    setName('');
    setPhone('');
    setAddress('');
    setOpeningDebt('');
    setDueDate('');
    setDescription('');
    onNotify('Mteja mpya ameongezwa kwenye orodha ya mikopo.', 'success');
  };

  const handlePayDebt = (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Math.max(0, Number(payAmount) || 0);
    if (amt <= 0) {
      onNotify('Weka kiasi sahihi cha malipo.', 'error');
      return;
    }
    onAddDebtPayment(payTarget.id, {
      amount: amt,
      method: payMethod,
      reference: payRef.trim() || undefined,
    });
    onNotify(`Malipo ya ${formatCurrency(amt, sym)} kwa ${payTarget.name} yamehifadhiwa.`, 'success');
    setPayTarget(null);
    setPayAmount('');
    setPayRef('');
  };

  const handleCopyReminder = async (customer: Customer) => {
    const msg = [
      `Habari ${customer.name},`,
      `Hii ni kumbusho la malipo kutoka ${settings.shopName}.`,
      `Salio la deni lako ni ${formatCurrency(customer.balance, sym)}.`,
      customer.lastDueDate ? `Tarehe ya ahadi: ${formatDateSw(customer.lastDueDate)}.` : '',
      settings.phone ? `Kwa maelezo zaidi piga: ${settings.phone}.` : '',
      'Asante sana!',
    ]
      .filter(Boolean)
      .join(' ');
    const ok = await copyText(msg);
    onNotify(
      ok ? 'Ujumbe wa ukumbusho umenakiliwa kwa WhatsApp/SMS.' : 'Imeshindikana kunakili ujumbe.',
      ok ? 'success' : 'error',
    );
  };

  const handleExport = () => {
    downloadCsv(
      `mikopo-salvius-${todayIsoDate()}.csv`,
      ['Jina', 'Simu', 'Jumla ya Deni', 'Amelipa', 'Salio', 'Tarehe ya Mwisho'],
      filtered.map((c) => [
        c.name,
        c.phone,
        c.totalDebt,
        c.totalPaid,
        c.balance,
        c.lastDueDate || '',
      ]),
    );
    onNotify('Orodha ya mikopo (CSV) imepakuliwa.', 'success');
  };

  const liveStatement = statementTarget
    ? customers.find((c) => c.id === statementTarget.id) || statementTarget
    : null;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#112233]">
            Wateja Waliokopa
          </h1>
          <p className="text-sm text-[#4C6272] mt-0.5">
            Fuatilia madeni ya wateja, rekodi malipo na tuma ukumbusho.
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
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Ongeza Mteja / Deni
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla ya Mikopo Yote</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#112233] mt-1">
            {formatCurrency(totalDebt, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla Iliyolipwa</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#166534] mt-1">
            {formatCurrency(totalPaid, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Salio Linalodaiwa</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#B45309] mt-1">
            {formatCurrency(totalBalance, sym)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta jina au namba ya simu..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2F7F3] rounded-lg shrink-0">
          {(
            [
              ['all', 'Wote'],
              ['owing', 'Wenye Deni'],
              ['cleared', 'Wamemaliza'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                statusFilter === val
                  ? 'bg-white text-[#194A78] shadow-xs'
                  : 'text-[#4C6272] hover:text-[#112233]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F9F6] border-b border-[#D4E0D7] text-[11px] font-bold text-[#4C6272]">
                <th className="py-3 px-4">Mteja</th>
                <th className="py-3 px-4 text-right">Deni Lote</th>
                <th className="py-3 px-4 text-right">Amelipa</th>
                <th className="py-3 px-4 text-right">Salio</th>
                <th className="py-3 px-4">Tarehe ya Ahadi</th>
                <th className="py-3 px-4 text-right">Hatua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EEE8] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[#4C6272]">
                    Hakuna wateja wa mkopo waliopatikana.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F9FCFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#112233]">{c.name}</p>
                      <p className="text-xs text-[#4C6272]">
                        {c.phone || 'Hakuna simu'}
                        {c.address ? ` · ${c.address}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                      {formatCurrency(c.totalDebt, sym)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#166534]">
                      {formatCurrency(c.totalPaid, sym)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-bold">
                      <span className={c.balance > 0 ? 'text-[#B45309]' : 'text-[#166534]'}>
                        {formatCurrency(c.balance, sym)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4C6272]">
                      {c.lastDueDate ? formatDateSw(c.lastDueDate) : '-'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {c.balance > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(c);
                              setPayAmount(String(c.balance));
                              setPayMethod('cash');
                              setPayRef('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#E3F5E8] hover:bg-[#166534] text-[#14532D] hover:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            Lipa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setStatementTarget(c)}
                          title="Taarifa ya Deni"
                          className="p-1.5 rounded-md text-[#194A78] hover:bg-[#E8F1F9] cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        {c.balance > 0 && (
                          <button
                            type="button"
                            onClick={() => handleCopyReminder(c)}
                            title="Nakili Ukumbusho"
                            className="p-1.5 rounded-md text-[#4C6272] hover:bg-[#F2F7F3] cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        )}
                        {confirmDeleteId === c.id ? (
                          <div className="inline-flex items-center gap-1 pl-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomer(c.id);
                                setConfirmDeleteId(null);
                                onNotify(`Mteja "${c.name}" amefutwa.`, 'info');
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
                            onClick={() => setConfirmDeleteId(c.id)}
                            title="Futa"
                            className="p-1.5 rounded-md text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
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

      {/* Add customer modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#112233]">
                Ongeza Mteja wa Mkopo
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 text-[#4C6272] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Jina Kamili *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">Simu</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Anuani / Mtaa
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Deni la Awali ({sym})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={openingDebt}
                    onChange={(e) => setOpeningDebt(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Tarehe ya Ahadi
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">Maelezo</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mfano: Bidhaa za mwezi"
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6EEE8]">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer"
                >
                  Hifadhi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay debt modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#112233]">
                Pokea Malipo: {payTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="p-1 text-[#4C6272] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePayDebt} className="p-5 space-y-3.5">
              <p className="text-xs text-[#4C6272]">
                Salio linalodaiwa:{' '}
                <strong className="font-mono text-[#B45309]">
                  {formatCurrency(payTarget.balance, sym)}
                </strong>
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Kiasi Anacholipa ({sym}) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                  Njia ya Malipo
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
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
                  className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6EEE8]">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#4C6272] cursor-pointer"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold cursor-pointer"
                >
                  Hifadhi Malipo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Statement modal */}
      {liveStatement && (
        <div className="fixed inset-0 z-50 bg-[#112233]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-xl w-full max-w-xl max-h-[88vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#112233]">
                Taarifa ya Deni · {liveStatement.name}
              </h2>
              <button
                type="button"
                onClick={() => setStatementTarget(null)}
                className="p-1 text-[#4C6272] cursor-pointer"
                aria-label="Funga"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-3 gap-3 bg-[#F5F9F6] border border-[#D4E0D7] rounded-xl p-3.5">
                <div>
                  <p className="text-[#4C6272]">Deni Lote</p>
                  <p className="font-mono font-bold text-sm mt-0.5">
                    {formatCurrency(liveStatement.totalDebt, sym)}
                  </p>
                </div>
                <div>
                  <p className="text-[#4C6272]">Amelipa</p>
                  <p className="font-mono font-bold text-sm text-[#166534] mt-0.5">
                    {formatCurrency(liveStatement.totalPaid, sym)}
                  </p>
                </div>
                <div>
                  <p className="text-[#4C6272]">Salio</p>
                  <p className="font-mono font-bold text-sm text-[#B45309] mt-0.5">
                    {formatCurrency(liveStatement.balance, sym)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-display font-bold text-sm mb-2">Historia ya Mikopo</h3>
                {liveStatement.entries.length === 0 ? (
                  <p className="text-[#4C6272]">Hakuna rekodi za mkopo.</p>
                ) : (
                  <div className="divide-y divide-[#E6EEE8] border border-[#D4E0D7] rounded-lg">
                    {liveStatement.entries.map((entry) => (
                      <div key={entry.id} className="p-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#112233]">{entry.description}</p>
                          <p className="text-[11px] text-[#4C6272]">
                            {formatDateTimeSw(entry.date)}
                            {entry.receiptNo ? ` · ${entry.receiptNo}` : ''}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-[#B45309] shrink-0">
                          {formatCurrency(entry.amount, sym)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-display font-bold text-sm mb-2">Historia ya Malipo</h3>
                {liveStatement.payments.length === 0 ? (
                  <p className="text-[#4C6272]">Bado hajafanya malipo.</p>
                ) : (
                  <div className="divide-y divide-[#E6EEE8] border border-[#D4E0D7] rounded-lg">
                    {liveStatement.payments.map((pay) => (
                      <div key={pay.id} className="p-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#112233]">
                            {paymentMethodShort(pay.method)}
                            {pay.reference ? ` · ${pay.reference}` : ''}
                          </p>
                          <p className="text-[11px] text-[#4C6272]">{formatDateTimeSw(pay.date)}</p>
                        </div>
                        <span className="font-mono font-bold text-[#166534] shrink-0">
                          {formatCurrency(pay.amount, sym)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
