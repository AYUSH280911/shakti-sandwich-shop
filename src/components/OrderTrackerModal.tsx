import { useEffect, useState } from 'react';
import { ChefHat, Check, Clock, X } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { formatISTTime } from '../lib/analytics';
import { formatINR, ORDER_STATUS_SEQUENCE } from '../lib/orders';
import { useDialog } from '../lib/useDialog';
import { usePresence } from '../lib/usePresence';

interface OrderTrackerModalProps {
  open: boolean;
  onClose: () => void;
}

export function OrderTrackerModal({ open, onClose }: OrderTrackerModalProps) {
  const { activeTrackedOrder: trackedOrder, setActiveView, setActiveTrackedOrderId, clearToast, isStaff, demoPreviewMode } =
    useShakti();

  const showing = open && trackedOrder !== null;
  const { mounted, closing } = usePresence(showing);
  const dialogRef = useDialog(showing, onClose);

  // "Clear" removes the order, but it has to stay readable while the window fades out
  const [activeTrackedOrder, setLastOrder] = useState(trackedOrder);
  if (trackedOrder && trackedOrder !== activeTrackedOrder) setLastOrder(trackedOrder);

  // The tracker already confirms the order; the message would cover its buttons on a phone
  useEffect(() => {
    if (open) clearToast();
  }, [open, clearToast]);

  if (!mounted || !activeTrackedOrder) return null;

  const currentIdx = ORDER_STATUS_SEQUENCE.indexOf(activeTrackedOrder.status);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Live order status"
      data-closing={closing}
    >
      <div
        className="dialog-backdrop fixed inset-0 bg-charcoal-950/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="dialog-panel relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col bg-cream-50 border border-cream-300 rounded-xl shadow-2xl overflow-hidden">
        <div className="shrink-0 px-6 py-5 bg-wall-700 text-white flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-wall-100">
              {activeTrackedOrder.isDemo ? 'Preview order' : 'Order placed'}
            </p>
            <h2 className="text-2xl font-semibold tabular-nums mt-0.5">
              {activeTrackedOrder.orderCode}
            </h2>
            <p className="text-xs text-wall-100 mt-1">
              {activeTrackedOrder.tableLabel} · {formatISTTime(activeTrackedOrder.createdAtMs)} IST
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracker"
            className="p-3 -mt-2 -mr-3 rounded-lg text-wall-100 hover:text-white hover:bg-wall-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Status timeline */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-charcoal-600">In the kitchen</span>
              <span className="text-xs font-semibold text-saffron-600">
                {activeTrackedOrder.status}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {ORDER_STATUS_SEQUENCE.map((step, idx) => {
                const reached = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                return (
                  <div key={step} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-full h-1.5 rounded-full transition-colors duration-500 ${
                        reached ? 'bg-saffron-500' : 'bg-cream-300'
                      }`}
                    />
                    <div className="flex items-center gap-1 text-[11px] font-medium">
                      {reached && !isCurrent && <Check className="w-3 h-3 text-saffron-600" />}
                      <span className={reached ? 'text-charcoal-900' : 'text-charcoal-400'}>
                        {step}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-charcoal-500 mt-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {activeTrackedOrder.status === 'Completed'
                ? 'Your order has been served.'
                : activeTrackedOrder.status === 'Ready'
                  ? 'Your order is ready.'
                  : 'This updates by itself as the kitchen works on your order.'}
            </p>
          </div>

          {/* Items */}
          <div className="border-t border-cream-200 pt-4">
            <h3 className="text-xs font-semibold text-charcoal-700 mb-2.5">Your order</h3>
            <ul className="space-y-2 text-sm">
              {activeTrackedOrder.items.map((item) => (
                <li key={item.itemId} className="flex justify-between gap-4">
                  <span className="text-charcoal-800">
                    <span className="tabular-nums font-medium">{item.quantity}x</span>{' '}
                    {item.name}
                  </span>
                  <span className="tabular-nums text-charcoal-600 shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            {activeTrackedOrder.specialInstructions && (
              <p className="mt-3 text-xs text-charcoal-600 bg-cream-200/70 rounded-lg px-3 py-2">
                Note: {activeTrackedOrder.specialInstructions}
              </p>
            )}
            <div className="flex justify-between text-sm font-semibold text-charcoal-900 pt-3 mt-3 border-t border-cream-200">
              <span>Total (incl. 5% GST)</span>
              <span className="tabular-nums">
                {formatINR(activeTrackedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {(isStaff || demoPreviewMode) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveView('kitchen');
                }}
                className="btn-dark flex-1 px-4"
              >
                <ChefHat className="w-4 h-4" />
                Open kitchen view
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTrackedOrderId(null);
                onClose();
              }}
              className="px-5 min-h-11 rounded-full border-2 border-cream-300 text-charcoal-700 text-sm font-medium hover:bg-cream-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Stop tracking
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
