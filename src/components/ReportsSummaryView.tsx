import { ArrowRight, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActiveView, PaymentMethod, PosDatabase } from '../types/pos';
import {
  formatCurrency,
  formatDateSw,
  formatNumber,
  isInDaysRange,
  isOverdue,
  isSameDay,
  isThisMonth,
  isThisYear,
  paymentMethodLabel,
} from '../utils/format';

interface ReportsSummaryViewProps {
  db: PosDatabase;
  onNavigate: (view: ActiveView) => void;
  onBack: () => void;
}

type RangeKey = 'today' | 'week' | 'month' | 'year' | 'all';

export function ReportsSummaryView({ db, onNavigate, onBack }: ReportsSummaryViewProps) {
  const { sales, expenses, products, customers, settings } = db;
  const [range, setRange] = useState<RangeKey>('month');
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  const matchRange = (isoOrDate: string) => {
    if (range === 'today') return isSameDay(isoOrDate);
    if (range === 'week') return isInDaysRange(isoOrDate, 7);
    if (range === 'month') return isThisMonth(isoOrDate);
    if (range === 'year') return isThisYear(isoOrDate);
    return true;
  };

  const completedSales = useMemo(
    () => sales.filter((s) => s.status === 'completed' && matchRange(s.date)),
    [sales, range],
  );

  const periodExpenses = useMemo(
    () => expenses.filter((e) => matchRange(e.date)),
    [expenses, range],
  );

  const metrics = useMemo(() => {
    const revenue = completedSales.reduce((s, x) => s + x.total, 0);
    const cogs = completedSales.reduce((s, x) => s + x.totalCost, 0);
    const grossProfit = completedSales.reduce((s, x) => s + x.profit, 0);
    const totalExpenses = periodExpenses.reduce((s, x) => s + x.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    const cashFromSales = completedSales.reduce(
      (s, x) => s + (x.paymentMethod === 'credit' ? x.total - x.balanceDue : x.total),
      0,
    );
    const debtCollected = customers.reduce(
      (sum, c) =>
        sum +
        c.payments.filter((p) => matchRange(p.date)).reduce((ps, p) => ps + p.amount, 0),
      0,
    );
    const totalCreditOwed = customers.reduce((s, c) => s + c.balance, 0);
    return {
      revenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      cashCollected: cashFromSales + debtCollected,
      debtCollected,
      totalCreditOwed,
    };
  }, [completedSales, periodExpenses, customers, range]);

  // Last 7 days chart data
  const chartDays = useMemo(() => {
    const days: { key: string; label: string; sales: number; profit: number; expenses: number }[] =
      [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const daySales = sales.filter((s) => s.status === 'completed' && isSameDay(s.date, d));
      const dayExp = expenses.filter((e) => isSameDay(e.date, d));
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      days.push({
        key: d.toISOString().slice(0, 10),
        label,
        sales: daySales.reduce((s, x) => s + x.total, 0),
        profit: daySales.reduce((s, x) => s + x.profit, 0),
        expenses: dayExp.reduce((s, x) => s + x.amount, 0),
      });
    }
    return days;
  }, [sales, expenses]);

  const maxChartValue = Math.max(
    1,
    ...chartDays.map((d) => Math.max(d.sales, d.expenses, d.profit)),
  );

  // Payment breakdown
  const paymentBreakdown = useMemo(() => {
    const methods: PaymentMethod[] = ['cash', 'mobile', 'bank', 'credit'];
    const total = Math.max(1, metrics.revenue);
    return methods.map((m) => {
      const sum = completedSales
        .filter((s) => s.paymentMethod === m)
        .reduce((acc, s) => acc + s.total, 0);
      return {
        method: m,
        label: paymentMethodLabel(m),
        amount: sum,
        percent: Math.round((sum / total) * 100),
      };
    });
  }, [completedSales, metrics.revenue]);

  // Top selling products
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; unit: string; qty: number; revenue: number; profit: number }>();
    for (const sale of completedSales) {
      for (const item of sale.items) {
        const cur = map.get(item.productId) || {
          name: item.name,
          unit: item.unit,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        cur.qty += item.quantity;
        cur.revenue += item.lineTotal;
        cur.profit += (item.unitPrice - item.costPrice) * item.quantity;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [completedSales]);

  // Expense breakdown by category
  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of periodExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    const total = Math.max(1, metrics.totalExpenses);
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        percent: Math.round((amount / total) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, metrics.totalExpenses]);

  const lowStock = products.filter((p) => p.stock <= p.lowStockThreshold).slice(0, 5);
  const overdueCustomers = customers
    .filter((c) => c.balance > 0 && isOverdue(c.lastDueDate))
    .slice(0, 5);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112233] tracking-tight">
            Ripoti kwa Jumla
          </h1>
          <p className="text-sm text-[#4C6272] mt-1">
            Taarifa zote za biashara kwa pamoja — mauzo, gharama, faida halisi na madeni.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            Ripoti Kamili ya Mauzo
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Chapisha Ripoti
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="no-print flex flex-wrap items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg w-fit">
        {(
          [
            ['today', 'Leo'],
            ['week', 'Siku 7'],
            ['month', 'Mwezi Huu'],
            ['year', 'Mwaka Huu'],
            ['all', 'Wakati Wote'],
          ] as [RangeKey, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setRange(id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
              range === id
                ? 'bg-white text-[#112233] shadow-sm font-semibold'
                : 'text-[#4C6272] hover:text-[#112233]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Primary KPI Grid */}
      <div className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 divide-[#E3ECE5]">
        <div className="p-5 sm:border-r sm:border-b border-[#E3ECE5]">
          <p className="text-xs font-medium text-[#4C6272]">Jumla ya Mauzo</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#194A78] mt-1">
            {formatCurrency(metrics.revenue, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
            {completedSales.length} miamala iliyokamilika
          </p>
        </div>

        <div className="p-5 lg:border-r sm:border-b border-[#E3ECE5]">
          <p className="text-xs font-medium text-[#4C6272]">Gharama ya Bidhaa (Mtaji)</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#112233] mt-1">
            {formatCurrency(metrics.cogs, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5">Kwa bei ya kununua</p>
        </div>

        <div className="p-5 sm:border-r lg:border-r-0 sm:border-b border-[#E3ECE5]">
          <p className="text-xs font-medium text-[#4C6272]">Faida Ghafi (Mauzo - Mtaji)</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#166534] mt-1">
            {formatCurrency(metrics.grossProfit, settings.currencySymbol)}
          </p>
        </div>

        <div className="p-5 lg:border-r border-[#E3ECE5]">
          <p className="text-xs font-medium text-[#4C6272]">Jumla ya Matumizi</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] mt-1">
            {formatCurrency(metrics.totalExpenses, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
            {periodExpenses.length} rekodi za gharama
          </p>
        </div>

        <div className="p-5 sm:border-r border-[#E3ECE5]">
          <p className="text-xs font-medium text-[#4C6272]">Faida Halisi (Baada ya Matumizi)</p>
          <p
            className={`font-mono tabular-nums text-2xl font-bold mt-1 ${
              metrics.netProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCurrency(metrics.netProfit, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5">Faida Ghafi − Matumizi</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#4C6272]">Madeni Yanayodaiwa (Sasa)</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#B45309] mt-1">
            {formatCurrency(metrics.totalCreditOwed, settings.currencySymbol)}
          </p>
          <p className="text-xs text-[#4C6272] mt-0.5 tabular-nums">
            Malipo ya madeni yaliyokusanywa:{' '}
            {formatCurrency(metrics.debtCollected, settings.currencySymbol)}
          </p>
        </div>
      </div>

      {/* 7-day SVG Bar Chart & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-[#D4E0D7] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#112233]">
                Mwenendo wa Siku 7 Zilizopita
              </h2>
              <p className="text-xs text-[#4C6272]">Linganisha mauzo, faida na matumizi kila siku</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4C6272]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2364A0]" /> Mauzo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#166534]" /> Faida
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]" /> Matumizi
              </span>
            </div>
          </div>

          <div className="relative h-60 w-full">
            <svg viewBox="0 0 700 220" className="w-full h-full" preserveAspectRatio="none">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 185 - t * 155;
                return (
                  <line
                    key={t}
                    x1="12"
                    x2="688"
                    y1={y}
                    y2={y}
                    stroke="#E7EFE9"
                    strokeWidth="1"
                  />
                );
              })}

              {chartDays.map((day, idx) => {
                const groupX = 24 + idx * 96;
                const salesH = (day.sales / maxChartValue) * 150;
                const profitH = (day.profit / maxChartValue) * 150;
                const expH = (day.expenses / maxChartValue) * 150;
                const isHovered = hoveredBar === idx;

                return (
                  <g
                    key={day.key}
                    onMouseEnter={() => setHoveredBar(idx)}
                    onMouseLeave={() => setHoveredBar(null)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <rect
                        x={groupX - 6}
                        y="20"
                        width="72"
                        height="170"
                        rx="6"
                        fill="#F2F7F3"
                      />
                    )}
                    <rect
                      x={groupX}
                      y={185 - salesH}
                      width="18"
                      height={Math.max(2, salesH)}
                      rx="3"
                      fill="#2364A0"
                    />
                    <rect
                      x={groupX + 21}
                      y={185 - profitH}
                      width="18"
                      height={Math.max(2, profitH)}
                      rx="3"
                      fill="#166534"
                    />
                    <rect
                      x={groupX + 42}
                      y={185 - expH}
                      width="18"
                      height={Math.max(2, expH)}
                      rx="3"
                      fill="#B91C1C"
                    />
                    <text
                      x={groupX + 30}
                      y="208"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#4C6272"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {day.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {hoveredBar !== null && chartDays[hoveredBar] && (
            <div className="bg-[#F2F7F3] border border-[#D4E0D7] rounded-lg px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 font-mono tabular-nums">
              <span className="font-semibold text-[#112233]">
                Tarehe {formatDateSw(chartDays[hoveredBar].key)}
              </span>
              <span className="text-[#194A78]">
                Mauzo: {formatCurrency(chartDays[hoveredBar].sales, settings.currencySymbol)}
              </span>
              <span className="text-[#166534]">
                Faida: {formatCurrency(chartDays[hoveredBar].profit, settings.currencySymbol)}
              </span>
              <span className="text-[#B91C1C]">
                Matumizi: {formatCurrency(chartDays[hoveredBar].expenses, settings.currencySymbol)}
              </span>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white border border-[#D4E0D7] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#112233]">Malipo kwa Njia</h2>
            <p className="text-xs text-[#4C6272]">Mgawanyo wa mauzo ya kipindi hiki</p>
          </div>

          <div className="space-y-4">
            {paymentBreakdown.map((item) => {
              const barColor =
                item.method === 'cash'
                  ? 'bg-[#166534]'
                  : item.method === 'mobile'
                    ? 'bg-[#2364A0]'
                    : item.method === 'bank'
                      ? 'bg-[#0F4C81]'
                      : 'bg-[#B45309]';
              return (
                <div key={item.method} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#112233]">{item.label}</span>
                    <span className="font-mono tabular-nums text-[#4C6272]">
                      {formatCurrency(item.amount, settings.currencySymbol)} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#EBF2EC] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, item.percent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Top Selling Products & Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3ECE5]">
            <h2 className="font-display text-base font-bold text-[#112233]">
              Bidhaa Zinazouzwa Zaidi
            </h2>
          </div>
          {topProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4C6272]">
              Hakuna mauzo katika kipindi hiki.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E3ECE5] bg-[#F5F9F6] text-[#4C6272] text-xs font-semibold">
                  <th className="text-left px-4 py-2.5">Bidhaa</th>
                  <th className="text-right px-4 py-2.5">Idadi</th>
                  <th className="text-right px-4 py-2.5">Mauzo</th>
                  <th className="text-right px-4 py-2.5">Faida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE9]">
                {topProducts.map((tp, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-2.5 font-medium text-[#112233]">{tp.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#4C6272]">
                      {formatNumber(tp.qty)} {tp.unit}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-[#112233]">
                      {formatCurrency(tp.revenue, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#166534]">
                      {formatCurrency(tp.profit, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="bg-white border border-[#D4E0D7] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3ECE5]">
            <h2 className="font-display text-base font-bold text-[#112233]">
              Matumizi kwa Kategoria
            </h2>
          </div>
          {expenseCategories.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4C6272]">
              Hakuna matumizi katika kipindi hiki.
            </div>
          ) : (
            <div className="p-5 space-y-3.5">
              {expenseCategories.map((ec) => (
                <div key={ec.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#112233]">{ec.category}</span>
                    <span className="font-mono tabular-nums text-[#4C6272]">
                      {formatCurrency(ec.amount, settings.currencySymbol)} ({ec.percent}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#F3E8E8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B91C1C] rounded-full"
                      style={{ width: `${Math.min(100, ec.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Actionable Alerts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#D4E0D7] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#112233]">
              Bidhaa Zinazohitaji Kuongezwa Stoo
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="no-print text-xs font-semibold text-[#194A78] hover:underline cursor-pointer"
            >
              Fungua Stoo
            </button>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-sm text-[#166534]">Bidhaa zote zina stoo ya kutosha.</p>
          ) : (
            <ul className="divide-y divide-[#E7EFE9]">
              {lowStock.map((p) => (
                <li key={p.id} className="py-2 flex items-center justify-between text-sm">
                  <span className="text-[#112233]">{p.name}</span>
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold ${
                      p.stock === 0 ? 'text-[#B91C1C]' : 'text-[#B45309]'
                    }`}
                  >
                    {p.stock === 0 ? 'Imeisha (0)' : `Zimebaki ${p.stock} ${p.unit}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-[#D4E0D7] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#112233]">
              Madeni Yaliyopitiliza Muda
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('credit_customers')}
              className="no-print text-xs font-semibold text-[#194A78] hover:underline cursor-pointer"
            >
              Fungua Mikopo
            </button>
          </div>
          {overdueCustomers.length === 0 ? (
            <p className="text-sm text-[#166534]">Hakuna madeni yaliyochelewa kwa sasa.</p>
          ) : (
            <ul className="divide-y divide-[#E7EFE9]">
              {overdueCustomers.map((c) => (
                <li key={c.id} className="py-2 flex items-center justify-between text-sm gap-2">
                  <div>
                    <div className="text-[#112233] font-medium">{c.name}</div>
                    <div className="text-xs text-[#4C6272] font-mono">
                      Mwisho: {c.lastDueDate ? formatDateSw(c.lastDueDate) : '—'}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#B91C1C]">
                    {formatCurrency(c.balance, settings.currencySymbol)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
