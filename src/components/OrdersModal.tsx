import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ChefHat, ChevronRight, RotateCcw, X } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { formatISTShortDate, formatISTTime, getISTDateKey } from '../lib/analytics';
import { signForCategory } from '../lib/menuData';
import { formatINR, ORDER_STATUS_SEQUENCE, summarizeOrderItems } from '../lib/orders';
import { customerStatus } from '../lib/orderTracking';
import { useDialog } from '../lib/useDialog';
import { usePresence } from '../lib/usePresence';
import type { Order } from '../types';
import { NeonSign } from './NeonSign';

interface OrdersModalProps {
  open: boolean;
  onClose: () => void;
  onOpenCart: () => void;
}

function whenPlaced(order: Order): string {
  const time = formatISTTime(order.createdAtMs);
  return order.dateKeyIST === getISTDateKey()
    ? `Today, ${time}`
    : `${formatISTShortDate(order.dateKeyIST)}, ${time}`;
}

export function OrdersModal({ open, onClose, onOpenCart }: OrdersModalProps) {
  const { myOrders, activeTrackedOrder, setActiveTrackedOrderId, clearToast } = useShakti();
  const { mounted, closing } = usePresence(open);
  const dialogRef = useDialog(open, onClose);

  // The window already says what the message says, and the message would cover its buttons on a phone
  useEffect(() => {
    if (open) clearToast();
  }, [open, clearToast]);

  // Going from the list to an order removes the button that was pressed, so put focus back in the window
  const shownId = activeTrackedOrder?.id ?? null;
  useEffect(() => {
    if (open) dialogRef.current?.focus({ preventScroll: true });
  }, [open, shownId, dialogRef]);

  if (!mounted) return null;

  const active = myOrders.filter((o) => o.status !== 'Completed');
  const past = myOrders.filter((o) => o.status === 'Completed');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 focus:outline-none"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={activeTrackedOrder ? `Order ${activeTrackedOrder.orderCode}` : 'Your orders'}
      data-closing={closing}
    >
      <div
        className="dialog-backdrop fixed inset-0 bg-charcoal-950/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="dialog-panel relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col bg-cream-50 rounded-xl shadow-2xl overflow-hidden">
        <div className="shrink-0 pl-3 pr-2 h-14 bg-wall-700 text-white flex items-center justify-between gap-2">
          {activeTrackedOrder ? (
            <button
              type="button"
              onClick={() => setActiveTrackedOrderId(null)}
              className="press inline-flex items-center gap-2 px-3 min-h-11 rounded-lg text-sm font-medium hover:bg-wall-600 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              All your orders
            </button>
          ) : (
            <h2 className="font-display text-2xl leading-none pt-1 pl-3">Your orders</h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close your orders"
            className="w-11 h-11 flex items-center justify-center rounded-lg text-wall-100 hover:text-white hover:bg-wall-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeTrackedOrder ? (
          <OrderDetail order={activeTrackedOrder} onClose={onClose} onOpenCart={onOpenCart} />
        ) : myOrders.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-lg font-semibold">No orders from this browser yet</p>
            <p className="text-sm text-charcoal-600 mt-1">Once you place one, you can follow it here.</p>
            <button type="button" onClick={onClose} className="btn-dark px-6 mt-6">
              Back to the menu
            </button>
          </div>
        ) : (
          <div className="overflow-y-auto pb-4">
            <OrderRows title="On the way" orders={active} onPick={setActiveTrackedOrderId} />
            <OrderRows title="Earlier" orders={past} onPick={setActiveTrackedOrderId} />
          </div>
        )}
      </div>
    </div>
  );
}

function OrderRows({
  title,
  orders,
  onPick,
}: {
  title: string;
  orders: Order[];
  onPick: (id: string) => void;
}) {
  if (orders.length === 0) return null;
  return (
    <section>
      <h3 className="px-6 pt-5 pb-1 text-sm font-semibold text-charcoal-600">{title}</h3>
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            <button
              type="button"
              onClick={() => onPick(order.id)}
              className="w-full px-6 py-3 flex items-center gap-4 text-left hover:bg-cream-200 transition-colors cursor-pointer"
            >
              <span className="flex-1 min-w-0">
                <span
                  className={`block font-semibold ${
                    order.status === 'Completed' ? 'text-charcoal-900' : 'text-saffron-600'
                  }`}
                >
                  {customerStatus(order)}
                </span>
                <span className="block text-sm text-charcoal-700 truncate">
                  {summarizeOrderItems(order.items)}
                </span>
                <span className="block text-xs text-charcoal-500 mt-0.5">
                  {whenPlaced(order)} · {order.orderCode}
                </span>
              </span>
              <span className="font-semibold tabular-nums shrink-0">{formatINR(order.totalAmount)}</span>
              <ChevronRight className="w-4 h-4 text-charcoal-400 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrderDetail({
  order,
  onClose,
  onOpenCart,
}: {
  order: Order;
  onClose: () => void;
  onOpenCart: () => void;
}) {
  const { setActiveView, isStaff, demoPreviewMode, staffScreenOpen, trackingOffline, reorder } = useShakti();
  const [reorderNote, setReorderNote] = useState<string | null>(null);

  const step = ORDER_STATUS_SEQUENCE.indexOf(order.status);
  const done = order.status === 'Completed';
  const cooking = order.status === 'Accepted' || order.status === 'Preparing';

  const handleReorder = () => {
    const { added, missing } = reorder(order);
    if (missing.length > 0) {
      setReorderNote(
        `${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not available now.${
          added > 0 ? ' Everything else is in your cart.' : ''
        }`,
      );
      return;
    }
    onClose();
    onOpenCart();
  };

  return (
    <div className="overflow-y-auto">
      {/* The shop's own sign tells the state: dark when sent, flickering while cooking, lit when ready */}
      <div className="wall text-white px-6 pt-2 pb-6 flex items-center gap-5">
        <NeonSign
          name={signForCategory(order.items[0]?.categoryName ?? '')}
          lit={cooking || order.status === 'Ready'}
          className={`w-24 sm:w-28 shrink-0 ${cooking ? 'neon-pulse' : ''}`}
        />
        <div className="min-w-0">
          <p role="status" className="font-display text-3xl sm:text-4xl leading-none">
            {customerStatus(order)}
          </p>
          <p className="text-sm text-wall-100 mt-2">
            {order.orderCode} · {order.tableLabel}
          </p>
          <p className="text-sm text-wall-100">{whenPlaced(order)}</p>
        </div>
      </div>

      <div className="px-6 py-5 space-y-5">
        {!done && (
          <div>
            <ol className="space-y-1.5">
              {ORDER_STATUS_SEQUENCE.map((status, i) => (
                <li
                  key={status}
                  aria-current={i === step ? 'step' : undefined}
                  className={`flex items-center gap-3 ${
                    i === step ? 'font-semibold text-charcoal-900' : 'text-sm text-charcoal-500'
                  }`}
                >
                  <span className="w-4 flex justify-center shrink-0">
                    {i < step ? (
                      <Check className="w-4 h-4 text-saffron-600" />
                    ) : (
                      <span
                        className={`rounded-full ${i === step ? 'w-3 h-3 bg-flame' : 'w-1.5 h-1.5 bg-cream-400'}`}
                      />
                    )}
                  </span>
                  {customerStatus({ ...order, status })}
                  {i === step && (
                    <span className="ml-auto text-xs font-normal text-charcoal-500">
                      since {formatISTTime(order.updatedAtMs)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <p className="text-sm text-charcoal-600 mt-4">
              {!order.isDemo
                ? trackingOffline
                  ? 'Can’t reach the kitchen right now. This starts again when you’re back online.'
                  : 'This page updates by itself.'
                : staffScreenOpen
                  ? 'Preview: the kitchen screen is open, so it decides when this moves on.'
                  : 'Preview: no real kitchen is cooking this, so the steps move on by themselves.'}
            </p>
          </div>
        )}

        <div className={done ? '' : 'border-t border-cream-300 pt-5'}>
          <ul className="space-y-2 text-sm">
            {order.items.map((item) => (
              <li key={item.itemId} className="flex justify-between gap-4">
                <span>
                  <span className="tabular-nums font-semibold">{item.quantity}x</span> {item.name}
                </span>
                <span className="tabular-nums text-charcoal-600 shrink-0">
                  {formatINR(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          {order.specialInstructions && (
            <p className="mt-3 text-sm text-charcoal-700">Note: {order.specialInstructions}</p>
          )}
          <div className="flex justify-between font-semibold pt-3 mt-3 border-t border-cream-300">
            <span>Total with GST</span>
            <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
          </div>
        </div>

        {reorderNote && (
          <p role="alert" className="text-sm bg-saffron-100 rounded-lg px-4 py-3">
            {reorderNote}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {done && (
            <button type="button" onClick={handleReorder} className="btn-flame flex-1 px-5">
              <RotateCcw className="w-4 h-4" />
              Order this again
            </button>
          )}
          {(isStaff || demoPreviewMode) && !done && (
            <button
              type="button"
              onClick={() => {
                onClose();
                setActiveView('kitchen');
              }}
              className="btn-dark flex-1 px-5"
            >
              <ChefHat className="w-4 h-4" />
              Open the kitchen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
