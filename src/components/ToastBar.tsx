import { useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { usePresence } from '../lib/usePresence';

export function ToastBar() {
  const { toast: current, clearToast } = useShakti();
  const { mounted, closing } = usePresence(current !== null);
  // The words stay while the message slides away
  const [toast, setLastToast] = useState(current);
  if (current && current !== toast) setLastToast(current);
  if (!mounted || !toast) return null;

  const toneClass =
    toast.tone === 'success'
      ? 'bg-charcoal-900 text-cream-50 border-charcoal-700'
      : toast.tone === 'error'
        ? 'bg-red-950 text-red-50 border-red-800'
        : 'bg-charcoal-800 text-cream-50 border-charcoal-700';

  return (
    <div
      role="status"
      aria-live="polite"
      data-closing={closing}
      className="no-print fixed bottom-20 md:bottom-5 inset-x-4 z-50 flex justify-center pointer-events-none"
    >
      <div
        className={`toast-panel flex items-center gap-3 px-4 py-2.5 rounded-full border text-sm shadow-lg ${toneClass}`}
      >
        {toast.tone === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-flame shrink-0" />
        ) : (
          <Info className="w-4 h-4 text-cream-300 shrink-0" />
        )}
        <span className="font-medium">{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="text-cream-400 hover:text-white p-2 -m-1.5 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
