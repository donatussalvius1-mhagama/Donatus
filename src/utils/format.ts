import { PaymentMethod } from '../types/pos';

export const DEFAULT_PRODUCT_CATEGORIES = [
  'Vyakula',
  'Vinywaji',
  'Usafi & Sabuni',
  'Nafaka & Unga',
  'Vipodozi',
  'Vifaa vya Nyumbani',
  'Duka la Jumla',
  'Nyingine',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Manunuzi ya Stoo',
  'Kodi ya Pango',
  'Umeme & Maji',
  'Usafiri & Mizigo',
  'Mishahara / Posho',
  'Mawasiliano & Mtandao',
  'Matengenezo',
  'Nyingine',
];

export const PRODUCT_UNITS = ['Pcs', 'Kg', 'Lita', 'Pakiti', 'Katoni', 'Mfuko', 'Chupa', 'Sanduku'];

export function formatCurrency(amount: number, symbol = 'TSh'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${symbol} ${safe.toLocaleString('en-US')}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-US');
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoDateFromOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toLocalDateKey(isoOrDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateSw(isoOrDate: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? new Date(`${isoOrDate}T12:00:00`)
    : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('sw-TZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeSw(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('sw-TZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Taslimu (Cash)';
    case 'mobile':
      return 'Simu (M-Pesa/Tigo/Airtel)';
    case 'bank':
      return 'Benki / Kadi';
    case 'credit':
      return 'Mkopo';
  }
}

export function paymentMethodShort(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Taslimu';
    case 'mobile':
      return 'Simu';
    case 'bank':
      return 'Benki';
    case 'credit':
      return 'Mkopo';
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatReceiptNumber(seq: number): string {
  return `DS-${String(seq).padStart(5, '0')}`;
}

export function isWithinRange(dateValue: string, startDate: string, endDate: string): boolean {
  const key = toLocalDateKey(dateValue);
  if (startDate && key < startDate) return false;
  if (endDate && key > endDate) return false;
  return true;
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  downloadFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | undefined | null)[][],
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  downloadFile(filename, `\uFEFF${lines.join('\n')}`, 'text/csv;charset=utf-8');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
