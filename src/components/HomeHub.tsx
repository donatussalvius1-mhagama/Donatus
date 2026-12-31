import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BarChart3,
  Boxes,
  ClipboardList,
  Download,
  Lock,
  Settings,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { ActiveView, PosDatabase, UserAccount } from '../types/pos';
import { roleLabelSw } from '../utils/auth';
import { formatCurrency, formatDateSw, isSameDay, isThisMonth } from '../utils/format';
import { BrandEmblem } from './BrandEmblem';

interface HomeHubProps {
  db: PosDatabase;
  currentUser: UserAccount;
  onNavigate: (view: ActiveView) => void;
  onOpenSettings: () => void;
  onQuickBackup: () => void;
  onLockSystem: () => void;
}

export function HomeHub({
  db,
  currentUser,
  onNavigate,
  onOpenSettings,
  onQuickBackup,
  onLockSystem,
}: HomeHubProps) {
  const { settings, products, sales, expenses, customers } = db;
  const isAdmin = currentUser.role === 'admin';
  const activeSales = sales.filter((s) => s.status === 'completed');

  const todaySales = activeSales.filter((s) => isSameDay(s.date));
  const todayRevenue = todaySales.reduce((sum, s) => sum + s.total, 0);
  const todayProfit = todaySales.reduce((sum, s) => sum + s.profit, 0);
  const todayExpenses = expenses
    .filter((e) => isSameDay(e.date))
    .reduce((sum, e) => sum + e.amount, 0);
  const monthExpenses = expenses
    .filter((e) => isThisMonth(e.date))
    .reduce((sum, e) => sum + e.amount, 0);

  const totalDebt = customers.reduce((sum, c) => sum + c.balance, 0);
  const debtorsCount = customers.filter((c) => c.balance > 0).length;

  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
  const outOfStockProducts = products.filter((p) => p.stock === 0);
  const stockValue = products.reduce((sum, p) => sum + p.stock * p.costPrice, 0);
  const totalRevenueAll = activeSales.reduce((sum, s) => sum + s.total, 0);

  const modules: {
    id: ActiveView;
    title: string;
    subtitle: string;
    meta: string;
    icon: typeof Boxes;
    iconColor: string;
    iconBg: string;
  }[] = [
    {
      id: 'products',
      title: 'Ingiza Bidhaa',
      subtitle: 'Ongeza bidhaa mpya na simamia stoo',
      meta: `${products.length} bidhaa · ${formatCurrency(stockValue, settings.currencySymbol)}`,
      icon: Boxes,
      iconColor: 'text-[#1D5F9A]',
      iconBg: 'bg-[#E8F1F9]',
    },
    {
      id: 'pos',
      title: 'Fanya Mauzo',
      subtitle: 'Rekodi mauzo ya taslimu, simu au mkopo',
      meta: `${todaySales.length} miamala leo · ${formatCurrency(todayRevenue, settings.currencySymbol)}`,
      icon: ShoppingCart,
      iconColor: 'text-[#166534]',
      iconBg: 'bg-[#E6F4EA]',
    },
    {
      id: 'reports_summary',
      title: 'Ripoti kwa Jumla',
      subtitle: 'Taarifa zote kwa pamoja na mwenendo wa faida',
      meta: `Faida leo: ${formatCurrency(todayProfit - todayExpenses, settings.currencySymbol)}`,
      icon: BarChart3,
      iconColor: 'text-[#1D5F9A]',
      iconBg: 'bg-[#E8F1F9]',
    },
    {
      id: 'expenses',
      title: 'Matumizi',
      subtitle: 'Ingiza na fuatilia matumizi ya biashara',
      meta: `Mwezi huu: ${formatCurrency(monthExpenses, settings.currencySymbol)}`,
      icon: Wallet,
      iconColor: 'text-[#0F4C81]',
      iconBg: 'bg-[#E6EEF6]',
    },
    {
      id: 'credit_customers',
      title: 'Wateja Waliokopa',
      subtitle: 'Orodha ya wateja waliokopa na malipo yao',
      meta: `${debtorsCount} wadaiwa · ${formatCurrency(totalDebt, settings.currencySymbol)}`,
      icon: Banknote,
      iconColor: 'text-[#B45309]',
      iconBg: 'bg-[#FEF3C7]',
    },
    {
      id: 'sales_report',
      title: 'Ripoti Kamili ya Mauzo',
      subtitle: 'Orodha ya miamala yote, risiti na CSV',
      meta: `${activeSales.length} risiti · ${formatCurrency(totalRevenueAll, settings.currencySymbol)}`,
      icon: ClipboardList,
      iconColor: 'text-[#1E3A5F]',
      iconBg: 'bg-[#EAF0F6]',
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Steel-blue Welcome Banner echoing the original screenshot */}
      <section className="bg-gradient-to-br from-[#2C6FAC] via-[#2364A0] to-[#1A4E7E] text-white border-b border-[#16426B]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-5 sm:gap-6">
              <div className="shrink-0">
                <BrandEmblem className="w-20 h-20 sm:w-24 sm:h-24" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-[#DCEAF7] tracking-wide">
                  Mfumo wa Mauzo · {roleLabelSw(currentUser.role)} · {formatDateSw(new Date().toISOString())}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1 text-balance">
                  Karibu {currentUser.name}
                </h1>
                <p className="text-sm sm:text-base text-[#E6F1FB] mt-1.5 max-w-2xl leading-relaxed">
                  {settings.tagline} Karibu {settings.shopName}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onLockSystem}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-sm font-medium border border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Toka / Funga
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={onQuickBackup}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-sm font-medium border border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Hifadhi Nakala
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#194A78] hover:bg-[#F2F7F3] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                    Mipangilio
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Clean 4-column Today KPI strip */}
        <section
          aria-label="Muhtasari wa leo"
          className="bg-white border border-[#D4E0D7] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE5]"
        >
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-[#4C6272]">Mauzo ya Leo</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#112233] mt-1.5">
              {formatCurrency(todayRevenue, settings.currencySymbol)}
            </p>
            <p className="text-xs text-[#4C6272] mt-1 tabular-nums">
              {todaySales.length} {todaySales.length === 1 ? 'muamala' : 'miamala'} imekamilika
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-[#4C6272]">Faida ya Mauzo Leo</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#166534] mt-1.5">
              {formatCurrency(todayProfit, settings.currencySymbol)}
            </p>
            <p className="text-xs text-[#4C6272] mt-1 tabular-nums">
              Faida halisi: {formatCurrency(todayProfit - todayExpenses, settings.currencySymbol)}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-[#4C6272]">Matumizi ya Leo</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] mt-1.5">
              {formatCurrency(todayExpenses, settings.currencySymbol)}
            </p>
            <p className="text-xs text-[#4C6272] mt-1 tabular-nums">
              Mwezi huu: {formatCurrency(monthExpenses, settings.currencySymbol)}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-[#4C6272]">Jumla ya Madeni</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#B45309] mt-1.5">
              {formatCurrency(totalDebt, settings.currencySymbol)}
            </p>
            <p className="text-xs text-[#4C6272] mt-1 tabular-nums">
              Wateja {debtorsCount} wenye deni
            </p>
          </div>
        </section>

        {/* Stock alert banner */}
        {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#E3F5E8] border border-[#B6E0C3] rounded-xl px-5 py-3.5">
            <div className="flex items-start sm:items-center gap-3 text-sm text-[#14532D]">
              <AlertTriangle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                Tahadhari ya stoo:{' '}
                {outOfStockProducts.length > 0 && (
                  <strong className="font-semibold">
                    {outOfStockProducts.length} zimeisha kabisa
                  </strong>
                )}
                {outOfStockProducts.length > 0 && lowStockProducts.length > 0 && ' · '}
                {lowStockProducts.length > 0 && (
                  <strong className="font-semibold">
                    {lowStockProducts.length} zinakaribia kuisha
                  </strong>
                )}
                . Tafadhali ongeza mzigo mapema.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-sm font-semibold text-[#166534] hover:text-[#14532D] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kagua Stoo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Huduma Kuu section mirroring the 6 cards from the screenshot */}
        <section aria-labelledby="huduma-kuu-heading" className="space-y-6">
          <div className="text-center max-w-xl mx-auto">
            <h2
              id="huduma-kuu-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#194A78] tracking-tight"
            >
              Huduma Kuu
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#166534] mt-1">
              Fungua sehemu unayotaka kufanya kazi
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {modules
              .filter((mod) => {
                if (isAdmin) return true;
                if (mod.id === 'products') return currentUser.permissions.canViewProducts;
                if (mod.id === 'pos') return currentUser.permissions.canSell;
                if (mod.id === 'expenses') return currentUser.permissions.canViewExpenses;
                if (mod.id === 'credit_customers') return currentUser.permissions.canViewCredits;
                if (mod.id === 'reports_summary' || mod.id === 'sales_report')
                  return currentUser.permissions.canViewReports;
                return true;
              })
              .map((mod) => {
              const Icon = mod.icon;
              return (
                <article
                  key={mod.id}
                  onClick={() => onNavigate(mod.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigate(mod.id);
                    }
                  }}
                  className="group bg-white border border-[#CBD8CE] hover:border-[#2364A0] rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${mod.iconBg} ${mod.iconColor}`}
                    >
                      <Icon className="w-6 h-6" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-[#112233] group-hover:text-[#194A78] transition-colors">
                        {mod.title}
                      </h3>
                      <p className="text-sm text-[#4C6272] mt-1 leading-snug">{mod.subtitle}</p>
                      <p className="text-xs font-mono tabular-nums text-[#4C6272] mt-2.5">
                        {mod.meta}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(mod.id);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#EBF2FA] group-hover:bg-[#2364A0] text-[#194A78] group-hover:text-white border border-[#C6DAEE] group-hover:border-[#2364A0] text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Fungua hapa</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
