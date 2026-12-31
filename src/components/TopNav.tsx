import { ActiveView, UserAccount } from '../types/pos';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND_LOGO_URL } from './BrandEmblem';

interface TopNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  shopName: string;
  currentUser: UserAccount;
}

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'home', label: 'Huduma Kuu' },
  { id: 'products', label: 'Bidhaa' },
  { id: 'expenses', label: 'Matumizi' },
  { id: 'credit_customers', label: 'Mikopo' },
  { id: 'reports_summary', label: 'Ripoti' },
];

export function TopNav({ activeView, onNavigate, shopName, currentUser }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const shortBrand = shopName.length > 22 ? 'DUKA SALVIUS' : shopName;

  const canAccess = (id: ActiveView) => {
    if (currentUser.role === 'admin' || id === 'home') return true;
    if (id === 'products') return currentUser.permissions.canViewProducts;
    if (id === 'expenses') return currentUser.permissions.canViewExpenses;
    if (id === 'credit_customers') return currentUser.permissions.canViewCredits;
    if (id === 'reports_summary' || id === 'sales_report') return currentUser.permissions.canViewReports;
    if (id === 'pos') return currentUser.permissions.canSell;
    return true;
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => canAccess(item.id));

  const isNavActive = (id: ActiveView) => {
    if (id === 'reports_summary' && activeView === 'sales_report') return true;
    return activeView === id;
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#D4E0D7]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand lockup with uploaded DUKA SALVIUS logo */}
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            setMobileOpen(false);
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-[#194A78] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2364A0] transition-colors"
        >
          <img
            src={BRAND_LOGO_URL}
            alt="DUKA SALVIUS"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-md object-contain bg-white shrink-0"
          />
          <span>{shortBrand}</span>
        </button>

        {/* Zone 2: clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4C6272]">
          {visibleNavItems.map((item) => {
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'text-[#194A78] font-semibold' : 'hover:text-[#112233]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#2364A0]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {canAccess('pos') && (
            <button
              type="button"
              onClick={() => {
                onNavigate('pos');
                setMobileOpen(false);
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2364A0] hover:bg-[#194A78] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fanya Mauzo
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-[#112233] hover:bg-[#EBF2EC] cursor-pointer"
            aria-label={mobileOpen ? 'Funga menyu' : 'Fungua menyu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav className="md:hidden border-t border-[#D4E0D7] bg-white px-4 py-3 flex flex-col gap-1">
          {visibleNavItems.map((item) => {
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#E8F1F9] text-[#194A78] font-semibold'
                    : 'text-[#4C6272] hover:bg-[#F2F7F3] hover:text-[#112233]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {canAccess('sales_report') && (
            <button
              type="button"
              onClick={() => {
                onNavigate('sales_report');
                setMobileOpen(false);
              }}
              className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                activeView === 'sales_report'
                  ? 'bg-[#E8F1F9] text-[#194A78] font-semibold'
                  : 'text-[#4C6272] hover:bg-[#F2F7F3] hover:text-[#112233]'
              }`}
            >
              Ripoti Kamili ya Mauzo
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
