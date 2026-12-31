import { ArrowLeft, Copy, Printer, X } from 'lucide-react';
import { Sale, ShopSettings } from '../types/pos';
import { copyText, formatCurrency, formatDateTimeSw, paymentMethodLabel } from '../utils/format';
import { BRAND_LOGO_URL } from './BrandEmblem';

interface ReceiptModalProps {
  sale: Sale;
  settings: ShopSettings;
  onClose: () => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ReceiptModal({ sale, settings, onClose, onNotify }: ReceiptModalProps) {
  const sym = settings.currencySymbol;

  const handleCopyWhatsApp = async () => {
    const lines = [
      `*${settings.shopName}*`,
      `Risiti: ${sale.receiptNo}`,
      `Tarehe: ${formatDateTimeSw(sale.date)}`,
      `Mhudumu: ${sale.cashierName}`,
      `------------------`,
      ...sale.items.map(
        (i) => `${i.name} (${i.quantity} ${i.unit}) - ${formatCurrency(i.lineTotal, sym)}`,
      ),
      `------------------`,
      `Jumla: ${formatCurrency(sale.total, sym)}`,
      `Malipo: ${paymentMethodLabel(sale.paymentMethod)}`,
      sale.balanceDue > 0 ? `Salio la Deni: ${formatCurrency(sale.balanceDue, sym)}` : '',
      settings.receiptFooter,
    ].filter(Boolean);

    const ok = await copyText(lines.join('\n'));
    onNotify(
      ok ? 'Risiti imenakiliwa! Unaweza kuibandika WhatsApp.' : 'Imeshindikana kunakili risiti.',
      ok ? 'success' : 'error',
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#112233]/55 flex items-center justify-center p-4">
      <div className="bg-white border border-[#CBD8CE] rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div className="no-print px-5 py-3.5 border-b border-[#D4E0D7] flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#112233]">
            Risiti ya Mauzo · {sale.receiptNo}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#4C6272] hover:text-[#112233] cursor-pointer"
            aria-label="Funga"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="print-only-area p-6 text-xs text-[#112233] space-y-4">
          <div className="text-center space-y-1 border-b border-dashed border-[#CBD8CE] pb-4">
            <img
              src={BRAND_LOGO_URL}
              alt={settings.shopName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 mx-auto object-contain"
            />
            <p className="font-display text-base font-extrabold text-[#194A78]">
              {settings.shopName}
            </p>
            {settings.address && <p className="text-[#4C6272]">{settings.address}</p>}
            {settings.phone && <p className="text-[#4C6272]">Simu: {settings.phone}</p>}
          </div>

          <div className="space-y-1 border-b border-dashed border-[#CBD8CE] pb-3">
            <div className="flex justify-between">
              <span className="text-[#4C6272]">Namba ya Risiti:</span>
              <span className="font-mono font-bold">{sale.receiptNo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4C6272]">Tarehe:</span>
              <span>{formatDateTimeSw(sale.date)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4C6272]">Mhudumu:</span>
              <span>{sale.cashierName}</span>
            </div>
            {sale.customerName && (
              <div className="flex justify-between">
                <span className="text-[#4C6272]">Mteja:</span>
                <span className="font-semibold">{sale.customerName}</span>
              </div>
            )}
            {sale.status === 'voided' && (
              <p className="text-[#B91C1C] font-bold pt-1">
                RISITI HII IMEBATILISHWA ({sale.voidReason})
              </p>
            )}
          </div>

          <table className="w-full text-left border-b border-dashed border-[#CBD8CE] pb-3">
            <thead>
              <tr className="text-[11px] text-[#4C6272]">
                <th className="pb-1.5">Bidhaa</th>
                <th className="pb-1.5 text-center">Idadi</th>
                <th className="pb-1.5 text-right">Kiasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F4F1]">
              {sale.items.map((item) => (
                <tr key={item.productId}>
                  <td className="py-1.5 pr-2">
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-[10px] text-[#4C6272] font-mono">
                      @{formatCurrency(item.unitPrice, sym)}
                    </p>
                  </td>
                  <td className="py-1.5 text-center font-mono">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-1.5 text-right font-mono font-semibold">
                    {formatCurrency(item.lineTotal, sym)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1.5 border-b border-dashed border-[#CBD8CE] pb-3">
            <div className="flex justify-between">
              <span className="text-[#4C6272]">Jumla ndogo</span>
              <span className="font-mono">{formatCurrency(sale.subtotal, sym)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#4C6272]">Punguzo</span>
                <span className="font-mono">-{formatCurrency(sale.discount, sym)}</span>
              </div>
            )}
            {sale.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#4C6272]">VAT ({sale.taxRate}%)</span>
                <span className="font-mono">{formatCurrency(sale.taxAmount, sym)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold pt-1">
              <span>JUMLA</span>
              <span className="font-mono text-[#194A78]">{formatCurrency(sale.total, sym)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-[#4C6272]">Njia ya Malipo</span>
              <span className="font-semibold">{paymentMethodLabel(sale.paymentMethod)}</span>
            </div>
            {sale.paymentRef && (
              <div className="flex justify-between">
                <span className="text-[#4C6272]">Kumbukumbu</span>
                <span className="font-mono">{sale.paymentRef}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#4C6272]">Kiasi Kilicholipwa</span>
              <span className="font-mono">{formatCurrency(sale.amountPaid, sym)}</span>
            </div>
            {sale.changeDue > 0 && (
              <div className="flex justify-between text-[#166534] font-semibold">
                <span>Chenji</span>
                <span className="font-mono">{formatCurrency(sale.changeDue, sym)}</span>
              </div>
            )}
            {sale.balanceDue > 0 && (
              <div className="flex justify-between text-[#B45309] font-bold">
                <span>Salio la Deni</span>
                <span className="font-mono">{formatCurrency(sale.balanceDue, sym)}</span>
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-[#4C6272]">{settings.receiptFooter}</p>
        </div>

        <div className="no-print px-5 py-3.5 border-t border-[#D4E0D7] bg-[#F5F9F6] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD8CE] text-xs font-semibold text-[#112233] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Rudi
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD8CE] text-xs font-semibold text-[#194A78] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Nakili
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Chapisha
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
