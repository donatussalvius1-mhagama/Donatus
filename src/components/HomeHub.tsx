import {
  AlertTriangle,
  BarChart3,
  Boxes,
  DatabaseBackup,
  FileSpreadsheet,
  Lock,
  ReceiptText,
  Settings,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { ActiveView, PosDatabase, UserAccount } from '../types/pos';
import { roleLabelSw } from '../utils/auth';
import { formatCurrency, todayIsoDate, toLocalDateKey } from '../utils/format';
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
  const isAdmin = currentUser.role === 'admin';
  const today = todayIsoDate();
  const sym = db.settings.currencySymbol;

  const todaySales = db.sales.filter(
    (s) => s.status === 'completed' && toLocalDateKey(s.date) === today,
  );
  const todaySalesTotal = todaySales.reduce((sum, s) => sum + s.total, 0);
  const todayProfit = todaySales.reduce((sum, s) => sum + s.profit, 0);

  const todayExpensesTotal = db.expenses
    .filter((e) => toLocalDateKey(e.date) === today)
    .reduce((sum, e) => sum + e.amount, 0);

  const totalCredits = db.customers.reduce((sum, c) => sum + c.balance, 0);

  const lowStockProducts = db.products.filter((p) => p.stock <= p.lowStockThreshold);
  const outOfStockCount = db.products.filter((p) => p.stock === 0).length;

  const modules: {
    view: ActiveView;
    title: string;
    subtitle: string;
    icon: typeof Boxes;
    iconColor: string;
    allowed: boolean;
  }[] = [
    {
      view: 'products',
      title: 'Ingiza Bidhaa',
      subtitle: 'Ongeza bidhaa mpya, hariri bei na simamia stoo',
      icon: Boxes,
      iconColor: 'text-[#0284C7]',
      allowed: isAdmin || currentUser.permissions.canViewProducts,
    },
    {
      view: 'pos',
      title: 'Fanya Mauzo',
      subtitle: 'Rekodi mauzo, toa risiti na hesabu chenji haraka',
      icon: ShoppingCart,
      iconColor: 'text-[#0284C7]',
      allowed: isAdmin || currentUser.permissions.canSell,
    },
    {
      view: 'reports_summary',
      title: 'Ripoti kwa Jumla',
      subtitle: 'Taarifa zote za mauzo, faida na matumizi pamoja',
      icon: BarChart3,
      iconColor: 'text-[#0284C7]',
      allowed: isAdmin || currentUser.permissions.canViewReports,
    },
    {
      view: 'expenses',
      title: 'Matumizi',
      subtitle: 'Ingiza na fuatilia matumizi ya kila siku ya duka',
      icon: ReceiptText,
      iconColor: 'text-[#1D4ED8]',
      allowed: isAdmin || currentUser.permissions.canViewExpenses,
    },
    {
      view: 'credit_customers',
      title: 'Wateja Waliokopa',
      subtitle: 'Orodha ya wadaiwa, malipo ya madeni na taarifa',
      icon: Wallet,
      iconColor: 'text-[#CA8A04]',
      allowed: isAdmin || currentUser.permissions.canViewCredits,
    },
    {
      view: 'sales_report',
      title: 'Ripoti Kamili ya Mauzo',
      subtitle: 'Historia ya risiti zote, uchujaji na ubatilishaji',
      icon: FileSpreadsheet,
      iconColor: 'text-[#166534]',
      allowed: isAdmin || currentUser.permissions.canViewReports,
    },
  ];

  const visibleModules = modules.filter((m) => m.allowed);

  return (
    <div className="space-y-6 pb-12">
      {/* Steel-blue welcome banner inspired by user's reference screenshot */}
      <section className="bg-gradient-to-r from-[#2364A0] to-[#194A78] text-white">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <BrandEmblem className="w-16 h-16 sm:w-20 sm:h-20" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#D6E6F5]">
                  MFUMO WA MAUZO · {roleLabelSw(currentUser.role)}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5 text-balance">
                  Karibu {currentUser.name}
                </h1>
                <p className="text-xs sm:text-sm text-[#E4EFFA] mt-1 max-w-2xl">
                  {db.settings.tagline}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={onQuickBackup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <DatabaseBackup className="w-3.5 h-3.5" />
                    <span>Hifadhi Nakala</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Mipangilio</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onLockSystem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-[#194A78] hover:bg-[#EAF2F9] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Toka / Funga</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* 4-column Today KPI strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-[#4C6272]">Mauzo ya Leo</p>
            <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#112233] mt-1">
              {formatCurrency(todaySalesTotal, sym)}
            </p>
            <p className="text-[11px] text-[#4C6272] mt-1">
              Risiti {todaySales.length} zimekamilika
            </p>
          </div>

          <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-[#4C6272]">Faida ya Leo</p>
            <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#166534] mt-1">
              {formatCurrency(todayProfit, sym)}
            </p>
            <p className="text-[11px] text-[#4C6272] mt-1">Kabla ya matumizi</p>
          </div>

          <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-[#4C6272]">Matumizi ya Leo</p>
            <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#B45309] mt-1">
              {formatCurrency(todayExpensesTotal, sym)}
            </p>
            <p className="text-[11px] text-[#4C6272] mt-1">
              Faida halisi: {formatCurrency(todayProfit - todayExpensesTotal, sym)}
            </p>
          </div>

          <div className="bg-white border border-[#D4E0D7] rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-[#4C6272]">Jumla ya Mikopo</p>
            <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#194A78] mt-1">
              {formatCurrency(totalCredits, sym)}
            </p>
            <p className="text-[11px] text-[#4C6272] mt-1">
              Wateja {db.customers.filter((c) => c.balance > 0).length} wenye deni
            </p>
          </div>
        </section>

        {/* Light green stock alert box (explicit user preference) */}
        {lowStockProducts.length > 0 && (
          <section className="bg-[#E3F5E8] border border-[#B6E0C3] text-[#14532D] rounded-xl px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <p className="font-display font-bold text-[#14532D]">
                  Tahadhari ya Stoo: Bidhaa {lowStockProducts.length} zimepungua
                  {outOfStockCount > 0 ? ` (${outOfStockCount} zimeisha kabisa)` : ''}
                </p>
                <p className="text-[#166534] mt-0.5">
                  {lowStockProducts
                    .slice(0, 4)
                    .map((p) => `${p.name} (${p.stock} ${p.unit})`)
                    .join(' · ')}
                  {lowStockProducts.length > 4 ? ` · +${lowStockProducts.length - 4} nyingine` : ''}
                </p>
              </div>
            </div>
            {(isAdmin || currentUser.permissions.canViewProducts) && (
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Kagua Stoo
              </button>
            )}
          </section>
        )}

        {/* Main 6-card Huduma Kuu grid */}
        <section className="space-y-4">
          <div className="text-center pt-1">
            <h2 className="font-display text-2xl font-extrabold text-[#194A78]">Huduma Kuu</h2>
            <p className="text-sm font-semibold text-[#166534] mt-1">
              Fungua sehemu unayotaka kufanya kazi
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {visibleModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.view}
                  className="bg-white border border-[#CBD8CE] hover:border-[#2364A0] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-lg bg-[#F2F7F3] border border-[#DCE6DE] flex items-center justify-center shrink-0">
                      <Icon className={`w-6 h-6 ${mod.iconColor}`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-[#112233]">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-[#4C6272] mt-1 leading-relaxed">{mod.subtitle}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(mod.view)}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#E8F1F9] hover:bg-[#2364A0] text-[#194A78] hover:text-white border border-[#B8CFE6] hover:border-[#2364A0] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Fungua hapa
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
