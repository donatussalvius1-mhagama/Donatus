import { FileSpreadsheet, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActiveView, PaymentMethod, PosDatabase } from '../types/pos';
import {
  formatCurrency,
  isoDateFromOffset,
  paymentMethodShort,
  toLocalDateKey,
} from '../utils/format';

interface ReportsSummaryViewProps {
  db: PosDatabase;
  onNavigate: (view: ActiveView) => void;
}

export function ReportsSummaryView({ db, onNavigate }: ReportsSummaryViewProps) {
  const sym = db.settings.currencySymbol;
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90 | 0>(30);

  const cutoff = useMemo(() => {
    if (rangeDays === 0) return '';
    return isoDateFromOffset(-(rangeDays - 1));
  }, [rangeDays]);

  const completedSales = useMemo(
    () =>
      db.sales.filter(
        (s) => s.status === 'completed' && (!cutoff || toLocalDateKey(s.date) >= cutoff),
      ),
    [db.sales, cutoff],
  );

  const filteredExpenses = useMemo(
    () => db.expenses.filter((e) => !cutoff || toLocalDateKey(e.date) >= cutoff),
    [db.expenses, cutoff],
  );

  const totalSales = completedSales.reduce((s, x) => s + x.total, 0);
  const grossProfit = completedSales.reduce((s, x) => s + x.profit, 0);
  const totalExpenses = filteredExpenses.reduce((s, x) => s + x.amount, 0);
  const netProfit = grossProfit - totalExpenses;

  const sevenDayBars = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => isoDateFromOffset(i - 6));
    const totals = days.map((day) => {
      const value = db.sales
        .filter((s) => s.status === 'completed' && toLocalDateKey(s.date) === day)
        .reduce((sum, s) => sum + s.total, 0);
      return { day, label: day.slice(5), value };
    });
    const maxVal = Math.max(1, ...totals.map((t) => t.value));
    return { totals, maxVal };
  }, [db.sales]);

  const paymentBreakdown = useMemo(() => {
    const methods: PaymentMethod[] = ['cash', 'mobile', 'bank', 'credit'];
    return methods.map((m) => {
      const list = completedSales.filter((s) => s.paymentMethod === m);
      return {
        method: m,
        count: list.length,
        total: list.reduce((sum, s) => sum + s.total, 0),
      };
    });
  }, [completedSales]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    completedSales.forEach((s) => {
      s.items.forEach((it) => {
        const cur = map.get(it.productId) || { name: it.name, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.lineTotal;
        map.set(it.productId, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [completedSales]);

  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    filteredExpenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#112233]">Ripoti kwa Jumla</h1>
          <p className="text-sm text-[#4C6272] mt-0.5">
            Muhtasari wa mauzo, faida, matumizi na bidhaa zinazoongoza.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#D4E0D7] rounded-lg">
            {(
              [
                [7, 'Siku 7'],
                [30, 'Siku 30'],
                [90, 'Siku 90'],
                [0, 'Yote'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRangeDays(val)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  rangeDays === val
                    ? 'bg-[#2364A0] text-white'
                    : 'text-[#4C6272] hover:text-[#112233]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] text-xs font-semibold text-[#194A78] cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ripoti Kamili
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Chapisha
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#4C6272]">Jumla ya Mauzo</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#194A78] mt-1">
            {formatCurrency(totalSales, sym)}
          </p>
          <p className="text-[11px] text-[#4C6272] mt-1">Risiti {completedSales.length}</p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#4C6272]">Faida Ghafi</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#166534] mt-1">
            {formatCurrency(grossProfit, sym)}
          </p>
          <p className="text-[11px] text-[#4C6272] mt-1">Kabla ya matumizi</p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#4C6272]">Matumizi</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#B45309] mt-1">
            {formatCurrency(totalExpenses, sym)}
          </p>
          <p className="text-[11px] text-[#4C6272] mt-1">Rekodi {filteredExpenses.length}</p>
        </div>
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
          <p className="text-xs text-[#4C6272]">Faida Halisi</p>
          <p
            className={`font-mono tabular-nums text-lg sm:text-xl font-bold mt-1 ${
              netProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCurrency(netProfit, sym)}
          </p>
          <p className="text-[11px] text-[#4C6272] mt-1">Faida ghafi - Matumizi</p>
        </div>
      </div>

      {/* 7-day SVG bar chart + payment breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#D4E0D7] rounded-xl p-5">
          <h2 className="font-display text-sm font-bold text-[#112233] mb-4">
            Mauzo ya Siku 7 za Mwisho
          </h2>
          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 560 210" className="w-full min-w-[400px] h-52" role="img" aria-label="Chati ya mauzo ya siku saba">
              {sevenDayBars.totals.map((bar, idx) => {
                const barW = 46;
                const gap = 30;
                const x = 24 + idx * (barW + gap);
                const h = Math.max(4, Math.round((bar.value / sevenDayBars.maxVal) * 140));
                const y = 170 - h;
                return (
                  <g key={bar.day}>
                    <rect x={x} y={y} width={barW} height={h} rx={6} fill="#2364A0" />
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#112233"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {bar.value > 0 ? `${Math.round(bar.value / 1000)}k` : '0'}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={192}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#4C6272"
                    >
                      {bar.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#D4E0D7] rounded-xl p-5">
          <h2 className="font-display text-sm font-bold text-[#112233] mb-4">
            Mgawanyo wa Malipo
          </h2>
          <div className="space-y-3">
            {paymentBreakdown.map((item) => {
              const pct = totalSales > 0 ? Math.round((item.total / totalSales) * 100) : 0;
              return (
                <div key={item.method} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#112233]">
                      {paymentMethodShort(item.method)} ({item.count})
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#194A78]">
                      {formatCurrency(item.total, sym)} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-[#E8F1F9] rounded-full overflow-hidden">
                    <div className="h-full bg-[#2364A0] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top products + Expense categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#D4E0D7] rounded-xl p-5">
          <h2 className="font-display text-sm font-bold text-[#112233] mb-3">
            Bidhaa Zinazoongoza kwa Mauzo
          </h2>
          {topProducts.length === 0 ? (
            <p className="text-xs text-[#4C6272]">Hakuna data za mauzo kwa kipindi hiki.</p>
          ) : (
            <div className="divide-y divide-[#E6EEE8]">
              {topProducts.map((tp, idx) => (
                <div key={tp.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[#4C6272] mr-2">{idx + 1}.</span>
                    <span className="font-semibold text-[#112233]">{tp.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono tabular-nums font-bold text-[#194A78]">
                      {formatCurrency(tp.revenue, sym)}
                    </span>
                    <span className="text-[#4C6272] ml-2">({tp.qty})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#D4E0D7] rounded-xl p-5">
          <h2 className="font-display text-sm font-bold text-[#112233] mb-3">
            Matumizi kwa Kundi
          </h2>
          {expenseCategories.length === 0 ? (
            <p className="text-xs text-[#4C6272]">Hakuna matumizi kwa kipindi hiki.</p>
          ) : (
            <div className="divide-y divide-[#E6EEE8]">
              {expenseCategories.map(([cat, amount]) => (
                <div key={cat} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-[#112233]">{cat}</span>
                  <span className="font-mono tabular-nums font-bold text-[#B45309]">
                    {formatCurrency(amount, sym)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
