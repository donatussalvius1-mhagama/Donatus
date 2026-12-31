import { ArrowLeft, Copy, Printer, X } from 'lucide-react';
import { Sale, ShopSettings } from '../types/pos';
import { BRAND_LOGO_URL } from './BrandEmblem';
import {
  copyTextToClipboard,
  formatCurrency,
  formatDateSw,
  formatDateTimeSw,
  formatNumber,
  paymentMethodLabel,
} from '../utils/format';

interface ReceiptModalProps {
  sale: Sale;
  settings: ShopSettings;
  onClose: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ReceiptModal({ sale, settings, onClose, onNotify }: ReceiptModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const handleCopyWhatsApp = async () => {
    const lines = [
      `*${settings.shopName}*`,
      settings.address,
      settings.phone ? `Simu: ${settings.phone}` : '',
      '------------------------',
      `Risiti: ${sale.receiptNo}`,
      `Tarehe: ${formatDateTimeSw(sale.date)}`,
      sale.customerName ? `Mteja: ${sale.customerName}` : '',
      '------------------------',
      ...sale.items.map(
        (item) =>
          `${item.name} (${formatNumber(item.quantity)} ${item.unit} x ${formatNumber(item.unitPrice)}) = ${formatCurrency(item.lineTotal, settings.currencySymbol)}`,
      ),
      '------------------------',
      `Jumla ndogo: ${formatCurrency(sale.subtotal, settings.currencySymbol)}`,
      sale.discount > 0 ? `Punguzo: -${formatCurrency(sale.discount, settings.currencySymbol)}` : '',
      sale.taxAmount > 0 ? `Kodi (${sale.taxRate}%): ${formatCurrency(sale.taxAmount, settings.currencySymbol)}` : '',
      `*JUMLA KUU: ${formatCurrency(sale.total, settings.currencySymbol)}*`,
      `Malipo: ${paymentMethodLabel(sale.paymentMethod)}`,
      sale.paymentMethod === 'cash'
        ? `Alilipa: ${formatCurrency(sale.amountPaid, settings.currencySymbol)} | Chenji: ${formatCurrency(sale.changeDue, settings.currencySymbol)}`
        : '',
      sale.balanceDue > 0
        ? `Deni linalobaki: ${formatCurrency(sale.balanceDue, settings.currencySymbol)}${sale.dueDate ? ` (Mwisho: ${formatDateSw(sale.dueDate)})` : ''}`
        : '',
      '------------------------',
      settings.receiptFooter,
    ].filter(Boolean);

    const ok = await copyTextToClipboard(lines.join('\n'));
    onNotify(
      ok
        ? 'Stakabadhi imenakiliwa! Unaweza kuituma WhatsApp au SMS.'
        : 'Imeshindikana kunakili stakabadhi.',
      ok ? 'success' : 'error',
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="print-surface bg-white rounded-xl border border-[#D4E0D7] shadow-2xl w-full max-w-md overflow-hidden my-auto">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-[#E3ECE5] bg-[#F5F9F6]">
          <h2 className="font-display text-base font-bold text-[#112233]">
            Stakabadhi · {sale.receiptNo}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4C6272] hover:text-[#112233] cursor-pointer"
            aria-label="Funga stakabadhi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 text-[#111827] space-y-4">
          <div className="text-center border-b border-dashed border-[#9CA3AF] pb-4">
            <img
              src={BRAND_LOGO_URL}
              alt="DUKA SALVIUS"
              referrerPolicy="no-referrer"
              className="w-20 h-20 mx-auto object-contain mb-1.5"
            />
            <h3 className="font-display text-lg font-extrabold tracking-tight">
              {settings.shopName}
            </h3>
            {settings.address && <p className="text-xs text-[#374151] mt-0.5">{settings.address}</p>}
            {settings.phone && (
              <p className="text-xs text-[#374151] font-mono">Simu: {settings.phone}</p>
            )}
          </div>

          <div className="text-xs space-y-1 border-b border-dashed border-[#9CA3AF] pb-3 font-mono">
            <div className="flex justify-between">
              <span className="text-[#4B5563]">Namba ya Risiti:</span>
              <span className="font-semibold">{sale.receiptNo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4B5563]">Tarehe:</span>
              <span>{formatDateTimeSw(sale.date)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4B5563]">Mhudumu:</span>
              <span>{sale.cashierName}</span>
            </div>
            {sale.customerName && (
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Mteja:</span>
                <span>{sale.customerName}</span>
              </div>
            )}
            {sale.status === 'voided' && (
              <div className="text-center font-bold text-[#B91C1C] pt-1">
                *** RISITI HII IMEBATILISHWA ***
              </div>
            )}
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#D1D5DB] text-[#4B5563]">
                <th className="text-left pb-1.5 font-semibold">Bidhaa</th>
                <th className="text-right pb-1.5 font-semibold">Idadi</th>
                <th className="text-right pb-1.5 font-semibold">Jumla</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {sale.items.map((item, idx) => (
                <tr key={`${item.productId}-${idx}`}>
                  <td className="py-1.5 pr-2">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                      @ {formatCurrency(item.unitPrice, settings.currencySymbol)}
                    </div>
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatNumber(item.quantity)} {item.unit}
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                    {formatCurrency(item.lineTotal, settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-[#9CA3AF] pt-3 space-y-1 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#4B5563]">Jumla Ndogo</span>
              <span>{formatCurrency(sale.subtotal, settings.currencySymbol)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-[#166534]">
                <span>Punguzo</span>
                <span>-{formatCurrency(sale.discount, settings.currencySymbol)}</span>
              </div>
            )}
            {sale.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Kodi ({sale.taxRate}%)</span>
                <span>{formatCurrency(sale.taxAmount, settings.currencySymbol)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#D1D5DB]">
              <span>JUMLA KUU</span>
              <span>{formatCurrency(sale.total, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-[#4B5563]">Njia ya Malipo</span>
              <span className="font-sans font-medium">
                {paymentMethodLabel(sale.paymentMethod)}
              </span>
            </div>
            {sale.paymentRef && (
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Kumbukumbu</span>
                <span>{sale.paymentRef}</span>
              </div>
            )}
            {sale.paymentMethod === 'cash' && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">Kiasi Kilicholipwa</span>
                  <span>{formatCurrency(sale.amountPaid, settings.currencySymbol)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Chenji</span>
                  <span>{formatCurrency(sale.changeDue, settings.currencySymbol)}</span>
                </div>
              </>
            )}
            {sale.balanceDue > 0 && (
              <div className="flex justify-between text-[#B45309] font-semibold">
                <span>Deni Linalobaki</span>
                <span>{formatCurrency(sale.balanceDue, settings.currencySymbol)}</span>
              </div>
            )}
            {sale.dueDate && sale.balanceDue > 0 && (
              <div className="flex justify-between text-[#4B5563]">
                <span>Mwisho wa Kulipa</span>
                <span>{formatDateSw(sale.dueDate)}</span>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-[#4B5563] border-t border-dashed border-[#9CA3AF] pt-3">
            {settings.receiptFooter}
          </p>
        </div>

        {/* Actions */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[#E3ECE5] bg-[#F5F9F6]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#B8CFE6] hover:border-[#2364A0] text-[#194A78] text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Rudi
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD8CE] hover:border-[#2364A0] text-[#112233] text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Nakili (WhatsApp)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Chapisha Risiti
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
