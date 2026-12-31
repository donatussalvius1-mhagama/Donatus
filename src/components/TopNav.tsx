import { ShoppingCart } from 'lucide-react';
import { ActiveView, UserAccount } from '../types/pos';
import { BrandEmblem } from './BrandEmblem';

interface TopNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  shopName: string;
  currentUser: UserAccount;
}

export function TopNav({ activeView, onNavigate, shopName, currentUser }: TopNavProps) {
  const isAdmin = currentUser.role === 'admin';
  const navItems: { view: ActiveView; label: string; allowed: boolean }[] = [
    { view: 'home', label: 'Huduma Kuu', allowed: true },
    { view: 'products', label: 'Bidhaa', allowed: isAdmin || currentUser.permissions.canViewProducts },
    { view: 'expenses', label: 'Matumizi', allowed: isAdmin || currentUser.permissions.canViewExpenses },
    {
      view: 'credit_customers',
      label: 'Mikopo',
      allowed: isAdmin || currentUser.permissions.canViewCredits,
    },
    {
      view: 'reports_summary',
      label: 'Ripoti',
      allowed: isAdmin || currentUser.permissions.canViewReports,
    },
  ];

  const canSell = isAdmin || currentUser.permissions.canSell;

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-[#D4E0D7]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandEmblem className="w-9 h-9" />
          <span className="font-display text-base font-extrabold tracking-tight text-[#194A78]">
            {shopName}
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4C6272]">
          {navItems
            .filter((item) => item.allowed)
            .map((item) => {
              const isActive =
                activeView === item.view ||
                (item.view === 'reports_summary' && activeView === 'sales_report');
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#194A78] font-semibold border-[#2364A0]'
                      : 'border-transparent hover:text-[#112233] hover:border-[#CBD8CE]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
        </nav>

        <div className="flex items-center shrink-0">
          {canSell && (
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Fanya Mauzo</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
