import { ArrowLeft } from 'lucide-react';
import { useCallback, useState } from 'react';
import { CreditCustomersView } from './components/CreditCustomersView';
import { ExpensesView } from './components/ExpensesView';
import { FullSalesReportView } from './components/FullSalesReportView';
import { HomeHub } from './components/HomeHub';
import { LockScreen } from './components/LockScreen';
import { ProductsView } from './components/ProductsView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsSummaryView } from './components/ReportsSummaryView';
import { SalesPosView } from './components/SalesPosView';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/Toast';
import { TopNav } from './components/TopNav';
import { usePosStore } from './hooks/usePosStore';
import { ActiveView, Sale, ToastMessage, UserAccount } from './types/pos';
import {
  clearSessionUser,
  getSessionUser,
  setSessionUser,
} from './utils/auth';
import { downloadJson, generateId } from './utils/format';

export default function App() {
  const {
    db,
    addProduct,
    updateProduct,
    deleteProduct,
    restockProduct,
    completeSale,
    voidSale,
    addExpense,
    updateExpense,
    deleteExpense,
    addManualCustomer,
    addDebtPayment,
    deleteCustomer,
    updateSettings,
    importDatabase,
    resetToSampleData,
    clearAllData,
  } = usePosStore();

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [viewHistory, setViewHistory] = useState<ActiveView[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    getSessionUser(db.settings.ownerName),
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('tst');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const canAccessView = useCallback(
    (view: ActiveView, user: UserAccount): boolean => {
      if (user.role === 'admin' || view === 'home') return true;
      if (view === 'products') return user.permissions.canViewProducts;
      if (view === 'pos') return user.permissions.canSell;
      if (view === 'expenses') return user.permissions.canViewExpenses;
      if (view === 'credit_customers') return user.permissions.canViewCredits;
      if (view === 'reports_summary' || view === 'sales_report')
        return user.permissions.canViewReports;
      return false;
    },
    [],
  );

  const handleQuickBackup = useCallback(() => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`salvius-pos-backup-${stamp}.json`, db);
    notify('Nakala ya data (JSON) imepakuliwa kwa usalama.', 'success');
  }, [db, currentUser, notify]);

  const navigate = useCallback(
    (view: ActiveView) => {
      if (currentUser && !canAccessView(view, currentUser)) {
        notify('Huna ruhusa ya kufungua sehemu hii. Wasiliana na Msimamizi.', 'error');
        return;
      }
      if (view === 'home') {
        setViewHistory([]);
      } else if (view !== activeView) {
        setViewHistory((prev) => [...prev.slice(-9), activeView]);
      }
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser, canAccessView, notify, activeView],
  );

  const goBack = useCallback(() => {
    setViewHistory((prev) => {
      if (prev.length === 0) {
        setActiveView('home');
        return [];
      }
      const nextStack = [...prev];
      const previousView = nextStack.pop()!;
      if (currentUser && canAccessView(previousView, currentUser)) {
        setActiveView(previousView);
      } else {
        setActiveView('home');
      }
      return nextStack;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentUser, canAccessView]);

  const handleAuthenticated = useCallback((user: UserAccount) => {
    setSessionUser(user.id);
    setCurrentUser(user);
    setViewHistory([]);
    setActiveView('home');
  }, []);

  const handleLockSystem = useCallback(() => {
    clearSessionUser();
    setCurrentUser(null);
    setSettingsOpen(false);
    setActiveReceipt(null);
    setViewHistory([]);
    setActiveView('home');
  }, []);

  const handleUserListChanged = useCallback((updatedCurrent?: UserAccount) => {
    if (updatedCurrent) {
      setCurrentUser(updatedCurrent);
    }
  }, []);

  if (!currentUser) {
    return (
      <LockScreen
        shopName={db.settings.shopName}
        ownerName={db.settings.ownerName}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const effectiveView: ActiveView = canAccessView(activeView, currentUser) ? activeView : 'home';

  const VIEW_LABELS: Record<ActiveView, string> = {
    home: 'Huduma Kuu',
    products: 'Ingiza Bidhaa',
    pos: 'Fanya Mauzo',
    reports_summary: 'Ripoti kwa Jumla',
    expenses: 'Matumizi',
    credit_customers: 'Wateja Waliokopa',
    sales_report: 'Ripoti Kamili ya Mauzo',
  };

  const prevView = viewHistory.length > 0 ? viewHistory[viewHistory.length - 1] : 'home';

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7F3] text-[#112233]">
      <TopNav
        activeView={effectiveView}
        onNavigate={navigate}
        shopName={db.settings.shopName}
        currentUser={currentUser}
      />

      {effectiveView !== 'home' && (
        <div className="no-print sticky top-16 z-20 bg-[#F2F7F3]/95 backdrop-blur-sm border-b border-[#D4E0D7]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-white hover:bg-[#2364A0] text-[#194A78] hover:text-white border border-[#B8CFE6] hover:border-[#2364A0] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Rudi</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 text-xs text-[#4C6272] truncate">
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="hover:text-[#194A78] cursor-pointer whitespace-nowrap"
                >
                  Huduma Kuu
                </button>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[#112233] truncate">
                  {VIEW_LABELS[effectiveView]}
                </span>
              </div>
            </div>

            {prevView !== 'home' && (
              <button
                type="button"
                onClick={() => navigate('home')}
                className="text-xs font-semibold text-[#194A78] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Rudi Huduma Kuu
              </button>
            )}
          </div>
        </div>
      )}

      <main className="flex-1">
        {effectiveView === 'home' && (
          <HomeHub
            db={db}
            currentUser={currentUser}
            onNavigate={navigate}
            onOpenSettings={() => isAdmin && setSettingsOpen(true)}
            onQuickBackup={handleQuickBackup}
            onLockSystem={handleLockSystem}
          />
        )}

        {effectiveView === 'products' && (
          <ProductsView
            products={db.products}
            settings={db.settings}
            onAddProduct={addProduct}
            onUpdateProduct={updateProduct}
            onDeleteProduct={deleteProduct}
            onRestockProduct={restockProduct}
            onBack={goBack}
            onNotify={notify}
          />
        )}

        {effectiveView === 'pos' && (
          <SalesPosView
            products={db.products}
            customers={db.customers}
            settings={db.settings}
            cashierName={currentUser.name}
            onCompleteSale={completeSale}
            onShowReceipt={(sale) => setActiveReceipt(sale)}
            onBack={goBack}
            onNotify={notify}
          />
        )}

        {effectiveView === 'reports_summary' && (
          <ReportsSummaryView
            db={db}
            onNavigate={navigate}
            onBack={goBack}
          />
        )}

        {effectiveView === 'expenses' && (
          <ExpensesView
            expenses={db.expenses}
            settings={db.settings}
            currentUserName={currentUser.name}
            onAddExpense={addExpense}
            onUpdateExpense={updateExpense}
            onDeleteExpense={deleteExpense}
            onBack={goBack}
            onNotify={notify}
          />
        )}

        {effectiveView === 'credit_customers' && (
          <CreditCustomersView
            customers={db.customers}
            settings={db.settings}
            onAddManualCustomer={addManualCustomer}
            onAddDebtPayment={addDebtPayment}
            onDeleteCustomer={deleteCustomer}
            onBack={goBack}
            onNotify={notify}
          />
        )}

        {effectiveView === 'sales_report' && (
          <FullSalesReportView
            sales={db.sales}
            settings={db.settings}
            canVoidSales={isAdmin || currentUser.permissions.canVoidSales}
            onShowReceipt={(sale) => setActiveReceipt(sale)}
            onVoidSale={voidSale}
            onBack={goBack}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#D4E0D7] bg-white/80 py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4C6272]">
          <span>
            © {new Date().getFullYear()} {db.settings.shopName} · Ameingia: {currentUser.name}
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLockSystem}
              className="hover:text-[#194A78] cursor-pointer"
            >
              Toka / Badili Mtumiaji
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="hover:text-[#194A78] cursor-pointer"
                >
                  Mipangilio & Wafanyakazi
                </button>
                <button
                  type="button"
                  onClick={handleQuickBackup}
                  className="hover:text-[#194A78] cursor-pointer"
                >
                  Hifadhi Nakala
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {activeReceipt && (
        <ReceiptModal
          sale={activeReceipt}
          settings={db.settings}
          onClose={() => setActiveReceipt(null)}
          onNotify={notify}
        />
      )}

      {settingsOpen && isAdmin && (
        <SettingsModal
          db={db}
          currentUser={currentUser}
          onUserListChanged={handleUserListChanged}
          onUpdateSettings={updateSettings}
          onImportDatabase={importDatabase}
          onResetSample={resetToSampleData}
          onClearAll={clearAllData}
          onClose={() => setSettingsOpen(false)}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
