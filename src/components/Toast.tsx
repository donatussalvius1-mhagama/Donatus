import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../types/pos';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'error'
            ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
            : toast.tone === 'info'
              ? 'bg-[#E8F1F9] border-[#B8CFE6] text-[#194A78]'
              : 'bg-[#E3F5E8] border-[#B6E0C3] text-[#14532D]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-md text-xs font-medium ${toneClasses}`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-relaxed">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Funga ujumbe"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
