import { QRCodeSVG } from 'qrcode.react';
import { QrCode, X } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { BASE } from '../lib/base';
import { useDialog } from '../lib/useDialog';
import { usePresence } from '../lib/usePresence';

interface QrTablePickerModalProps {
  open: boolean;
  onClose: () => void;
}

export function QrTablePickerModal({ open, onClose }: QrTablePickerModalProps) {
  const { tables, selectedTableCode, setSelectedTableCode, showToast } = useShakti();

  const { mounted, closing } = usePresence(open);
  const dialogRef = useDialog(open, onClose);

  if (!mounted) return null;

  const activeTables = tables.filter((t) => t.isActive);

  const handleSelect = (code: string, label: string) => {
    setSelectedTableCode(code);
    showToast(`Ordering set to ${label}.`, 'success');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Choose your table"
      data-closing={closing}
    >
      <div
        className="dialog-backdrop fixed inset-0 bg-charcoal-950/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="dialog-panel relative z-10 w-full max-w-2xl max-h-[88dvh] flex flex-col bg-cream-50 border border-cream-300 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-300 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-saffron-600" />
            <div>
              <h2 className="font-display text-2xl leading-none pt-1 text-charcoal-900">
                Choose your table
              </h2>
              <p className="text-xs text-charcoal-500">
                Scanning a table’s code does this for you
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close table selector"
            className="p-3 -mr-3 rounded-lg text-charcoal-600 hover:bg-cream-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-4">
          {activeTables.map((table) => {
            const url = `${window.location.origin}${BASE}?table=${table.code}`;
            const isSelected = selectedTableCode === table.code;
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => handleSelect(table.code, table.label)}
                className={`p-3 rounded-lg border text-center transition-colors cursor-pointer flex flex-col items-center ${
                  isSelected
                    ? 'bg-saffron-50 border-saffron-500'
                    : 'bg-white border-cream-300 hover:border-charcoal-500'
                }`}
              >
                <div className="p-2 bg-white rounded border border-cream-200 mb-2.5">
                  <QRCodeSVG value={url} size={76} level="M" fgColor="#1a1918" />
                </div>
                <span className="text-sm font-semibold text-charcoal-900">{table.label}</span>
                <span className="text-[11px] text-charcoal-500 mt-0.5">
                  {table.seats} seats
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-cream-300 bg-white flex items-center justify-between gap-4">
          <p className="text-xs text-charcoal-500">
            Not eating in?
          </p>
          <button
            type="button"
            onClick={() => handleSelect('TAKEAWAY', 'Takeaway Counter')}
            className="btn-dark px-5 shrink-0"
          >
            Order takeaway
          </button>
        </div>
      </div>
    </div>
  );
}
