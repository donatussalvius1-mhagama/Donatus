import { ArrowDownToLine, Ban, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sale, ShopSettings } from '../types/pos';
import {
  downloadCsv,
  formatCurrency,
  formatDateTimeSw,
  isWithinRange,
  paymentMethodShort,
  todayIsoDate,
} from '../utils/format';

interface FullSalesReportViewProps {
  sales: Sale[];
  settings: ShopSettings;
  canVoidSales: boolean;
  onShowReceipt: (sale: Sale) => void;
  onVoidSale: (saleId: string, reason?: string) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function FullSalesReportView({
  sales,
  settings,
  canVoidSales,
  onShowReceipt,
  onVoidSale,
  onNotify,
}: FullSalesReportViewProps) {
  const sym = settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'voided'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (paymentFilter !== 'all' && s.paymentMethod !== paymentFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!isWithinRange(s.date, startDate, endDate)) return false;
      if (
        q &&
        !s.receiptNo.toLowerCase().includes(q) &&
        !s.cashierName.toLowerCase().includes(q) &&
        !(s.customerName || '').toLowerCase().includes(q) &&
        !s.items.some((it) => it.name.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [sales, search, paymentFilter, statusFilter, startDate, endDate]);

  const completedFiltered = filtered.filter((s) => s.status === 'completed');
  const totalRevenue = completedFiltered.reduce((sum, s) => sum + s.total, 0);
  const totalProfit = completedFiltered.reduce((sum, s) => sum + s.profit, 0);

  const handleConfirmVoid = (saleId: string) => {
    onVoidSale(saleId, voidReason.trim() || 'Imebatilishwa na Msimamizi');
    setVoidTargetId(null);
    setVoidReason('');
    onNotify('Mauzo yamebatilishwa na stoo imerejeshwa.', 'info');
  };

  const handleExport = () => {
    downloadCsv(
      `ripoti-mauzo-${todayIsoDate()}.csv`,
      ['Risiti', 'Tarehe', 'Mhudumu', 'Mteja', 'Malipo', 'Hali', 'Jumla', 'Faida'],
      filtered.map((s) => [
        s.receiptNo,
        formatDateTimeSw(s.date),
        s.cashierName,
        s.customerName || '',
        paymentMethodShort(s.paymentMethod),
        s.status === 'completed' ? 'Imekamilika' : 'Imebatilishwa',
        s.total,
        s.profit,
      ]),
    );
    onNotify('Ripoti kamili ya mauzo (CSV) imepakuliwa.', 'success');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#112233]">
            Ripoti Kamili ya Mauzo
          </h1>
          <p className="text-sm text-[#4C6272] mt-0.5">
            Angalia risiti zote, chapisha tena au batilisha mauzo yenye makosa.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-[#F5F9F6] border border-[#CBD8CE] text-xs font-semibold text-[#112233] cursor-pointer whitespace-nowrap"
        >
          <ArrowDownToLine className="w-3.5 h-3.5" />
          Pakua CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Risiti Zilizokamilika</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#112233] mt-1">
            {completedFiltered.length}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla ya Mauzo</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#194A78] mt-1">
            {formatCurrency(totalRevenue, sym)}
          </p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4">
          <p className="text-xs text-[#4C6272]">Jumla ya Faida</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#166534] mt-1">
            {formatCurrency(totalProfit, sym)}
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
            placeholder="Tafuta risiti, bidhaa, mteja au mhudumu..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#CBD8CE] rounded-lg outline-none"
          >
            <option value="all">Malipo yote</option>
            <option value="cash">Taslimu</option>
            <option value="mobile">Simu</option>
            <option value="bank">Benki</option>
            <option value="credit">Mkopo</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 text-xs bg-white border border-[#CBD8CE] rounded-lg outline-none"
          >
            <option value="all">Hali zote</option>
            <option value="completed">Imekamilika</option>
            <option value="voided">Imebatilishwa</option>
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
                <th className="py-3 px-4">Risiti</th>
                <th className="py-3 px-4">Tarehe</th>
                <th className="py-3 px-4">Mhudumu</th>
                <th className="py-3 px-4">Malipo</th>
                <th className="py-3 px-4 text-right">Jumla</th>
                <th className="py-3 px-4 text-right">Faida</th>
                <th className="py-3 px-4">Hali</th>
                <th className="py-3 px-4 text-right">Hatua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EEE8] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-[#4C6272]">
                    Hakuna risiti zilizopatikana kwa vigezo ulivyochagua.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F9FCFA]">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#194A78] whitespace-nowrap">
                      {s.receiptNo}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {formatDateTimeSw(s.date)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#112233]">{s.cashierName}</td>
                    <td className="py-3 px-4 text-xs text-[#4C6272]">
                      {paymentMethodShort(s.paymentMethod)}
                      {s.customerName ? ` · ${s.customerName}` : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-bold">
                      {formatCurrency(s.total, sym)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#166534]">
                      {formatCurrency(s.profit, sym)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          s.status === 'completed' ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }
                      >
                        {s.status === 'completed' ? 'Imekamilika' : 'Imebatilishwa'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onShowReceipt(s)}
                          title="Fungua Risiti"
                          className="p-1.5 rounded-md text-[#194A78] hover:bg-[#E8F1F9] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canVoidSales && s.status === 'completed' && (
                          voidTargetId === s.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={voidReason}
                                onChange={(e) => setVoidReason(e.target.value)}
                                placeholder="Sababu..."
                                className="w-28 px-2 py-1 text-[11px] border border-[#CBD8CE] rounded outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleConfirmVoid(s.id)}
                                className="px-2 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white rounded cursor-pointer"
                              >
                                Ndio
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setVoidTargetId(null);
                                  setVoidReason('');
                                }}
                                className="text-[11px] text-[#4C6272] cursor-pointer"
                              >
                                Ghairi
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setVoidTargetId(s.id)}
                              title="Batilisha Mauzo"
                              className="p-1.5 rounded-md text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )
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
    </div>
  );
}
