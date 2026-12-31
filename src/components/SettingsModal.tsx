import { ArrowLeft, DatabaseBackup, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import { PosDatabase, ShopSettings, UserAccount } from '../types/pos';
import { downloadJson } from '../utils/format';
import { StaffManagerSection } from './StaffManagerSection';

interface SettingsModalProps {
  db: PosDatabase;
  currentUser: UserAccount;
  onUserListChanged: (updatedCurrentUser?: UserAccount) => void;
  onUpdateSettings: (updates: Partial<ShopSettings>) => void;
  onImportDatabase: (next: PosDatabase) => void;
  onResetSample: () => void;
  onClearAll: () => void;
  onClose: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type SettingsTab = 'business' | 'staff' | 'data';

export function SettingsModal({
  db,
  currentUser,
  onUserListChanged,
  onUpdateSettings,
  onImportDatabase,
  onResetSample,
  onClearAll,
  onClose,
  onNotify,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('business');
  const [draft, setDraft] = useState<ShopSettings>({ ...db.settings });
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings(draft);
    onNotify('Taarifa za biashara zimehifadhiwa.', 'success');
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`salvius-pos-backup-${stamp}.json`, db);
    onNotify('Nakala ya data (JSON) imepakuliwa.', 'success');
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PosDatabase;
      if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) {
        onNotify('Faili la nakala si sahihi.', 'error');
        return;
      }
      onImportDatabase(parsed);
      onNotify('Data zote zimerejeshwa kwa mafanikio.', 'success');
    } catch {
      onNotify('Imeshindikana kusoma faili la JSON.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#112233]/55 flex items-center justify-center p-4">
      <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D4E0D7] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#112233]">
              Mipangilio ya Mfumo
            </h2>
            <p className="text-xs text-[#4C6272]">
              Simamia taarifa za duka, wafanyakazi na nakala za usalama.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4C6272] hover:text-[#112233] cursor-pointer"
            aria-label="Funga"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-[#D4E0D7] flex items-center gap-2 overflow-x-auto bg-[#F5F9F6]">
          {(
            [
              ['business', 'Taarifa za Biashara'],
              ['staff', 'Wafanyakazi & Nenosiri'],
              ['data', 'Nakala & Data'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'border-[#2364A0] text-[#194A78]'
                  : 'border-transparent text-[#4C6272] hover:text-[#112233]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'business' && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Duka
                  </label>
                  <input
                    type="text"
                    value={draft.shopName}
                    onChange={(e) => setDraft((d) => ({ ...d, shopName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Mmiliki
                  </label>
                  <input
                    type="text"
                    value={draft.ownerName}
                    onChange={(e) => setDraft((d) => ({ ...d, ownerName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kauli Mbiu
                  </label>
                  <input
                    type="text"
                    value={draft.tagline}
                    onChange={(e) => setDraft((d) => ({ ...d, tagline: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Namba ya Simu
                  </label>
                  <input
                    type="text"
                    value={draft.phone}
                    onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Anuani / Mahali
                  </label>
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Alama ya Fedha
                  </label>
                  <input
                    type="text"
                    value={draft.currencySymbol}
                    onChange={(e) => setDraft((d) => ({ ...d, currencySymbol: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kiwango cha VAT (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={draft.taxRate}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, taxRate: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#112233] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.taxEnabled}
                      onChange={(e) => setDraft((d) => ({ ...d, taxEnabled: e.target.checked }))}
                      className="accent-[#2364A0]"
                    />
                    Washa VAT kwa chaguo-msingi kwenye ukurasa wa mauzo
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Ujumbe wa Chini ya Risiti
                  </label>
                  <input
                    type="text"
                    value={draft.receiptFooter}
                    onChange={(e) => setDraft((d) => ({ ...d, receiptFooter: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E6EEE8]">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer"
                >
                  Hifadhi Taarifa
                </button>
              </div>
            </form>
          )}

          {tab === 'staff' && (
            <StaffManagerSection
              currentUser={currentUser}
              onUserListChanged={onUserListChanged}
              onNotify={onNotify}
            />
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#112233]">
                    Pakua Nakala ya Usalama (Backup)
                  </p>
                  <p className="text-xs text-[#4C6272] mt-0.5">
                    Hifadhi bidhaa, mauzo, matumizi na wateja wote kama faili la JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <DatabaseBackup className="w-4 h-4" />
                  Pakua JSON
                </button>
              </div>

              <div className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#112233]">
                    Rejesha Kutoka Nakala (Restore)
                  </p>
                  <p className="text-xs text-[#4C6272] mt-0.5">
                    Pakia faili la JSON ulilowahi kuhifadhi awali.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD8CE] text-[#194A78] text-xs font-bold whitespace-nowrap cursor-pointer hover:bg-[#E8F1F9]">
                  <Upload className="w-4 h-4" />
                  Chagua Faili
                  <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
                </label>
              </div>

              <div className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#112233]">
                    Rejesha Data za Mfano
                  </p>
                  <p className="text-xs text-[#4C6272] mt-0.5">
                    Weka upya bidhaa na mauzo ya kianzio kwa majaribio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetSample();
                    onNotify('Data za mfano zimerejeshwa.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD8CE] text-[#112233] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rejesha Mfano
                </button>
              </div>

              <div className="bg-[#FEF2F2] border border-[#FCA5A5] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#991B1B]">
                    Futa Data Zote za Biashara
                  </p>
                  <p className="text-xs text-[#991B1B]/80 mt-0.5">
                    Huondoa bidhaa, mauzo, matumizi na mikopo yote (akaunti zinasalia).
                  </p>
                </div>
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                        onNotify('Data zote zimefutwa.', 'info');
                      }}
                      className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                    >
                      Ndio, Futa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-xs font-semibold text-[#4C6272] cursor-pointer"
                    >
                      Ghairi
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#FCA5A5] text-[#991B1B] text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Futa Zote
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#D4E0D7] bg-[#F5F9F6] flex justify-start">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-[#2364A0] text-[#194A78] hover:text-white border border-[#B8CFE6] hover:border-[#2364A0] text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Rudi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
