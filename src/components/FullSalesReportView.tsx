import { Download, Printer, Receipt, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PaymentMethod, Sale, ShopSettings } from '../types/pos';
import {
  downloadCsv,
  formatCurrency,
  formatDateTimeSw,
  isInDaysRange,
  isSameDay,
  isThisMonth,
  shortPaymentMethodLabel,
} from '../utils/format';

interface FullSalesReportViewProps {
  sales: Sale[];
  settings: ShopSettings;
  canVoidSales: boolean;
  onShowReceipt: (sale: Sale) => void;
  onVoidSale: (saleId: string, reason?: string) => void;
  onBack: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';

export function FullSalesReportView({
  sales,
  settings,
  canVoidSales,
  onShowReceipt,
  onVoidSale,
  onBack,
  onNotify,
}: FullSalesReportViewProps) {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'voided'>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (paymentFilter !== 'all' && s.paymentMethod !== paymentFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (datePreset === 'today' && !isSameDay(s.date)) return false;
      if (datePreset === 'week' && !isInDaysRange(s.date, 7)) return false;
      if (datePreset === 'month' && !isThisMonth(s.date)) return false;
      if (datePreset === 'custom') {
        const dayStr = s.date.slice(0, 10);
        if (startDate && dayStr < startDate) return false;
        if (endDate && dayStr > endDate) return false;
      }
      if (q) {
        const itemsMatch = s.items.some((i) => i.name.toLowerCase().includes(q));
        return (
          s.receiptNo.toLowerCase().includes(q) ||
          (s.customerName || '').toLowerCase().includes(q) ||
          (s.cashierName || '').toLowerCase().includes(q) ||
          (s.paymentRef || '').toLowerCase().includes(q) ||
          itemsMatch
        );
      }
      return true;
    });
  }, [sales, search, paymentFilter, statusFilter, datePreset, startDate, endDate]);

  const totals = useMemo(() => {
    const active = filtered.filter((s) => s.status === 'completed');
    return {
      count: active.length,
      revenue: active.reduce((sum, s) => sum + s.total, 0),
      discount: active.reduce((sum, s) => sum + s.discount, 0),
      profit: active.reduce((sum, s) => sum + s.profit, 0),
    };
  }, [filtered]);

  const handleExportCsv = () => {
    downloadCsv(
      'ripoti-kamili-ya-mauzo.csv',
      [
        'Risiti',
        'Tarehe',
        'Mteja',
        'Mhudumu',
        'Bidhaa',
        'Njia ya Malipo',
        'Punguzo',
        'Jumla',
        'Faida',
        'Hali',
      ],
      filtered.map((s) => [
        s.receiptNo,
        formatDateTimeSw(s.date),
        s.customerName || 'Mteja wa Kawaida',
        s.cashierName,
        s.items.map((i) => `${i.name} (${i.quantity})`).join('; '),
        shortPaymentMethodLabel(s.paymentMethod),
        s.discount,
        s.total,
        s.profit,
        s.status === 'completed' ? 'Imekamilika' : 'Imebatilishwa',
      ]),
    );
    onNotify('Faili la CSV la ripoti kamili limepakuliwa.', 'info');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Ripoti Kamili ya Mauzo
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Historia kamili ya miamala yote, kuchuja kwa tarehe, kuchapisha risiti na kubatilisha.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Pakua CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Chapisha Orodha
          </button>
        </div>
      </div>

      {/* Filtered Totals */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE5]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Risiti Zilizokamilika</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#112233] mt-1">
            {totals.count}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Jumla ya Mauzo</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#194A78] mt-1">
            {formatCurrency(totals.revenue, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Punguzo Lililotolewa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#4C6272] mt-1">
            {formatCurrency(totals.discount, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Faida ya Mauzo</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#166534] mt-1">
            {formatCurrency(totals.profit, settings.currencySymbol)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print bg-white border border-[#D4E0D7] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4C6272] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tafuta namba ya risiti, jina la bidhaa, mteja au kumbukumbu..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg focus:bg-white focus:border-[#2364A0] outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}
              aria-label="Chuja njia ya malipo"
              className="px-3 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg outline-none"
            >
              <option value="all">Malipo: Yote</option>
              <option value="cash">Taslimu</option>
              <option value="mobile">Simu</option>
              <option value="bank">Benki / Kadi</option>
              <option value="credit">Mkopo</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Chuja hali ya risiti"
              className="px-3 py-2 text-sm bg-[#F8FAF8] border border-[#CBD8CE] rounded-lg outline-none"
            >
              <option value="all">Hali: Zote</option>
              <option value="completed">Zilizokamilika</option>
              <option value="voided">Zilizobatilishwa</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg">
            {(
              [
                ['all', 'Yote'],
                ['today', 'Leo'],
                ['week', 'Siku 7'],
                ['month', 'Mwezi Huu'],
                ['custom', 'Chagua Tarehe'],
              ] as [DatePreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDatePreset(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  datePreset === id
                    ? 'bg-white text-[#112233] shadow-sm font-semibold'
                    : 'text-[#4C6272] hover:text-[#112233]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {datePreset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 border border-[#CBD8CE] rounded-lg outline-none"
              />
              <span className="text-[#4C6272]">mpaka</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 border border-[#CBD8CE] rounded-lg outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-lg font-bold text-[#112233]">
              Hakuna miamala ya mauzo iliyopatikana
            </p>
            <p className="text-sm text-[#4C6272] mt-1">
              Jaribu kubadilisha vigezo vya kuchuja au rekodi mauzo mapya.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D4E0D7] bg-[#F5F9F6] text-[#4C6272] text-xs font-semibold">
                  <th className="text-left px-4 py-3">Risiti</th>
                  <th className="text-left px-4 py-3">Tarehe na Saa</th>
                  <th className="text-left px-4 py-3">Mteja</th>
                  <th className="text-left px-4 py-3">Mhudumu</th>
                  <th className="text-left px-4 py-3">Bidhaa</th>
                  <th className="text-left px-4 py-3">Malipo</th>
                  <th className="text-right px-4 py-3">Jumla</th>
                  <th className="text-right px-4 py-3">Faida</th>
                  <th className="text-left px-4 py-3">Hali</th>
                  <th className="no-print text-right px-4 py-3">Vitendo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE9]">
                {filtered.map((s) => {
                  const isVoided = s.status === 'voided';
                  return (
                    <tr
                      key={s.id}
                      className={`hover:bg-[#F8FBF9] ${isVoided ? 'opacity-60' : ''}`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#194A78] whitespace-nowrap">
                        {s.receiptNo}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#4C6272] whitespace-nowrap">
                        {formatDateTimeSw(s.date)}
                      </td>
                      <td className="px-4 py-3 text-[#112233] whitespace-nowrap">
                        {s.customerName || 'Mteja wa Kawaida'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4C6272] whitespace-nowrap">
                        {s.cashierName}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4C6272] max-w-[220px] truncate">
                        {s.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4C6272] whitespace-nowrap">
                        {shortPaymentMethodLabel(s.paymentMethod)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          isVoided ? 'line-through text-[#4C6272]' : 'text-[#112233]'
                        }`}
                      >
                        {formatCurrency(s.total, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#166534] whitespace-nowrap">
                        {isVoided ? '—' : formatCurrency(s.profit, settings.currencySymbol)}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${
                          isVoided ? 'text-[#B91C1C]' : 'text-[#166534]'
                        }`}
                      >
                        {isVoided ? 'Imebatilishwa' : 'Imekamilika'}
                      </td>
                      <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                        {confirmVoidId === s.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-[#B91C1C]">Batilisha?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onVoidSale(s.id);
                                setConfirmVoidId(null);
                                onNotify(
                                  `Risiti ${s.receiptNo} imebatilishwa na stoo imerudishwa.`,
                                  'info',
                                );
                              }}
                              className="px-2 py-1 text-xs font-semibold bg-[#B91C1C] text-white rounded cursor-pointer"
                            >
                              Ndio
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmVoidId(null)}
                              className="text-xs text-[#4C6272] cursor-pointer"
                            >
                              Hapana
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onShowReceipt(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#194A78] hover:bg-[#E8F1F9] rounded-md cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              Risiti
                            </button>
                            {!isVoided && canVoidSales && (
                              <button
                                type="button"
                                onClick={() => setConfirmVoidId(s.id)}
                                title="Batilisha mauzo na rudisha stoo"
                                className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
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
    </div>
  );
}
