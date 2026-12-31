import { ArrowLeft, Download, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { PosDatabase, ShopSettings, UserAccount } from '../types/pos';
import { downloadJson } from '../utils/format';
import { StaffManagerSection } from './StaffManagerSection';

interface SettingsModalProps {
  db: PosDatabase;
  currentUser: UserAccount;
  onUserListChanged: (updatedCurrentUser?: UserAccount) => void;
  onUpdateSettings: (updates: Partial<ShopSettings>) => void;
  onImportDatabase: (raw: PosDatabase) => void;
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
  const [form, setForm] = useState<ShopSettings>({ ...db.settings });
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      shopName: form.shopName.trim() || 'DUKA SALVIUS',
      ownerName: form.ownerName.trim() || 'Donatus Salvius',
      tagline: form.tagline.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      taxEnabled: form.taxEnabled,
      taxRate: Math.max(0, Math.min(50, Number(form.taxRate) || 0)),
      receiptFooter: form.receiptFooter.trim(),
      currencySymbol: form.currencySymbol.trim() || 'TSh',
    });
    onNotify('Mipangilio ya biashara imehifadhiwa.', 'success');
    onClose();
  };

  const handleExportBackup = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`salvius-pos-backup-${stamp}.json`, db);
    onNotify('Nakala ya data (JSON) imepakuliwa kwa usalama.', 'success');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as PosDatabase;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) {
          onNotify('Faili la nakala si sahihi.', 'error');
          return;
        }
        onImportDatabase(parsed);
        onNotify('Data zote zimerejeshwa kwa mafanikio.', 'success');
        onClose();
      } catch {
        onNotify('Imeshindikana kusoma faili la JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-[#D4E0D7] shadow-2xl w-full max-w-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3ECE5] bg-[#F5F9F6]">
          <h2 className="font-display text-lg font-bold text-[#112233]">
            Mipangilio ya Mfumo
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4C6272] hover:text-[#112233] cursor-pointer"
            aria-label="Funga mipangilio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="px-6 pt-4 pb-2 border-b border-[#E3ECE5] bg-white">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF2EC] rounded-lg w-fit">
            {(
              [
                ['business', 'Taarifa za Biashara'],
                ['staff', 'Wafanyakazi & Nenosiri'],
                ['data', 'Nakala & Data'],
              ] as [SettingsTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tab === id
                    ? 'bg-white text-[#112233] shadow-sm font-semibold'
                    : 'text-[#4C6272] hover:text-[#112233]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {tab === 'business' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Biashara / Mfumo
                  </label>
                  <input
                    type="text"
                    value={form.shopName}
                    onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Jina la Mmiliki / Msimamizi
                  </label>
                  <input
                    type="text"
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Namba ya Simu ya Duka
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Anwani / Eneo
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kauli Mbiu (Tagline)
                  </label>
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Alama ya Sarafu
                  </label>
                  <input
                    type="text"
                    value={form.currencySymbol}
                    onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Kiwango cha Kodi / VAT (%)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={form.taxRate}
                      onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                      className="w-24 px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD8CE] rounded-lg outline-none"
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-[#4C6272] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.taxEnabled}
                        onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
                        className="accent-[#2364A0]"
                      />
                      Washa VAT kwa chaguo-msingi
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4C6272] mb-1">
                    Ujumbe wa Chini ya Risiti
                  </label>
                  <input
                    type="text"
                    value={form.receiptFooter}
                    onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E3ECE5]">
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#2364A0] hover:bg-[#194A78] rounded-lg cursor-pointer"
                >
                  Hifadhi Mipangilio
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
              <div>
                <h3 className="font-display text-sm font-bold text-[#112233]">
                  Hifadhi na Rejesha Data (Kwenye Kifaa Hiki)
                </h3>
                <p className="text-xs text-[#4C6272] mt-1 leading-relaxed">
                  Data zako zote za bidhaa, mauzo, matumizi na wateja zinahifadhiwa moja kwa moja
                  kwenye kivinjari hiki. Pakua nakala ya JSON mara kwa mara ili usipoteze
                  kumbukumbu zako.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E8F1F9] hover:bg-[#D5E6F6] text-[#194A78] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Pakua Nakala (JSON)
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Rejesha kutoka Faili
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />

                {confirmReset ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#F5D08A] text-xs">
                    <span>Rudisha data za mfano?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetSample();
                        setConfirmReset(false);
                        onNotify('Data za mfano zimerejeshwa.', 'info');
                        onClose();
                      }}
                      className="font-semibold text-[#B45309] cursor-pointer"
                    >
                      Ndio
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="text-[#4C6272] cursor-pointer"
                    >
                      Hapana
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#B45309] text-[#4C6272] hover:text-[#B45309] text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Rudisha Data za Mfano
                  </button>
                )}

                {confirmClear ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-xs">
                    <span className="text-[#991B1B]">Futa data zote?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                        onNotify('Data zote zimefutwa. Sasa unaweza kuanza upya.', 'info');
                        onClose();
                      }}
                      className="font-semibold text-[#991B1B] cursor-pointer"
                    >
                      Ndio, Futa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-[#4C6272] cursor-pointer"
                    >
                      Ghairi
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#F3C6C6] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Anza Upya (Futa Zote)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E3ECE5] bg-[#F5F9F6] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#B8CFE6] hover:border-[#2364A0] text-[#194A78] text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Rudi
          </button>
          <span className="text-[11px] text-[#4C6272]">Mipangilio ya {db.settings.shopName}</span>
        </div>
      </div>
    </div>
  );
}
