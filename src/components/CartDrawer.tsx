import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, Utensils, X } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { calculateCartTotals, formatINR } from '../lib/orders';
import { useDialog } from '../lib/useDialog';
import { usePresence } from '../lib/usePresence';
import { orderSubmissionSchema } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderPlaced: () => void;
  onChangeTable: () => void;
}

export function CartDrawer({ open, onClose, onOrderPlaced, onChangeTable }: CartDrawerProps) {
  const {
    cart,
    tables,
    selectedTableCode,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
    clearToast,
    isCloudSeeded,
    demoPreviewMode,
  } = useShakti();

  const [customerName, setCustomerName] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { mounted, closing } = usePresence(open);
  const dialogRef = useDialog(open, onClose);

  // "Added to order" has done its job once the cart is open, and would cover the submit button
  useEffect(() => {
    if (open) clearToast();
  }, [open, clearToast]);

  if (!mounted) return null;

  const matchedTable = tables.find((t) => t.code === selectedTableCode);
  const tableLabel = matchedTable ? matchedTable.label : 'Takeaway';
  const totals = calculateCartTotals(
    cart.map((c) => ({ price: c.menuItem.price, quantity: c.quantity })),
  );

  const soldOut = cart.filter((c) => c.menuItem.availability !== 'available');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (soldOut.length > 0) {
      setFormError(`Remove ${soldOut.map((c) => c.menuItem.name).join(', ')} to place your order.`);
      return;
    }

    const parsed = orderSubmissionSchema.safeParse({
      tableId: matchedTable ? matchedTable.id : 'TAKEAWAY',
      tableLabel: matchedTable ? matchedTable.label : 'Takeaway Counter',
      customerName,
      specialInstructions,
      items: cart.map((c) => ({
        itemId: c.menuItem.id,
        name: c.menuItem.name,
        price: c.menuItem.price,
        quantity: c.quantity,
        categoryName: c.menuItem.categoryName,
      })),
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check your order details.');
      return;
    }

    setSubmitting(true);
    try {
      await placeOrder({ customerName, specialInstructions });
      setCustomerName('');
      setSpecialInstructions('');
      onClose();
      onOrderPlaced();
    } catch {
      // The underlying error is technical; it is already logged to the console
      setFormError('Your order could not be sent. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Your order"
      data-closing={closing}
    >
      <div
        className="dialog-backdrop fixed inset-0 bg-charcoal-950/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="drawer-panel relative z-10 w-full max-w-md bg-cream-50 h-full flex flex-col shadow-2xl">
        <div className="px-6 py-5 border-b border-cream-300 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-charcoal-900 leading-none pt-1">
              Your order
            </h2>
            <div className="flex items-center gap-2 text-xs text-charcoal-500 mt-1">
              <span>{tableLabel}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onChangeTable();
                }}
                className="text-saffron-600 hover:underline font-medium cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order drawer"
            className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-charcoal-600 hover:bg-cream-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-cream-200 text-charcoal-500 flex items-center justify-center mb-4">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-charcoal-900 mb-1">Nothing here yet</h3>
            <p className="text-sm text-charcoal-500 mb-6 max-w-xs">
              Add something from the menu to start your order.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-dark px-6"
            >
              Back to the menu
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-cream-200">
              {cart.map(({ menuItem, quantity }) => (
                <div key={menuItem.id} className="py-4 flex gap-3.5 items-start">
                  {menuItem.imageUrl && (
                    <SafeImage
                      src={menuItem.imageUrl}
                      sizes="64px"
                      alt=""
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-charcoal-900 leading-snug">
                        {menuItem.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(menuItem.id)}
                        aria-label={`Remove ${menuItem.name}`}
                        className="text-charcoal-400 hover:text-red-600 p-3 -mt-3 -mr-3 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-charcoal-500 mt-0.5 tabular-nums">
                      {formatINR(menuItem.price)} each
                    </p>
                    {menuItem.availability !== 'available' && (
                      <p className="text-xs font-semibold text-red-700 mt-0.5">Not available now</p>
                    )}
                    <div className="flex items-center justify-between mt-2.5">
                      <div className="inline-flex items-center border border-cream-300 rounded-md bg-white">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(menuItem.id, -1)}
                          aria-label={`Decrease quantity of ${menuItem.name}`}
                          className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center text-charcoal-700 hover:bg-cream-100 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span key={quantity} className="bump w-8 text-center text-sm tabular-nums font-medium">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(menuItem.id, 1)}
                          aria-label={`Increase quantity of ${menuItem.name}`}
                          className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center text-charcoal-700 hover:bg-cream-100 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm tabular-nums font-semibold text-charcoal-900">
                        {formatINR(menuItem.price * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-5 space-y-4">
                <div>
                  <label
                    htmlFor="cart-customer-name"
                    className="block text-xs font-medium text-charcoal-700 mb-1.5"
                  >
                    Your name (optional)
                  </label>
                  <input
                    id="cart-customer-name"
                    type="text"
                    maxLength={40}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Aarav"
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-cream-300 bg-white text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:border-saffron-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cart-special-notes"
                    className="block text-xs font-medium text-charcoal-700 mb-1.5"
                  >
                    Note for the kitchen (optional)
                  </label>
                  <textarea
                    id="cart-special-notes"
                    rows={3}
                    maxLength={240}
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Less spicy, no onions"
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-cream-300 bg-white text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:border-saffron-500 resize-none"
                  />
                  <p className="text-[11px] text-charcoal-400 mt-1 text-right tabular-nums">
                    {specialInstructions.length}/240
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 bg-white border-t border-cream-300 space-y-3">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-charcoal-600">
                  <span>Subtotal ({totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'})</span>
                  <span className="tabular-nums">{formatINR(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-charcoal-600">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">{formatINR(totals.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold text-charcoal-900 pt-2 border-t border-cream-200">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(totals.totalAmount)}</span>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-flame w-full min-h-12 disabled:opacity-60"
              >
                <Utensils className="w-4 h-4" />
                {submitting ? 'Sending to the kitchen' : `Place order, ${formatINR(totals.totalAmount)}`}
              </button>
              <p className="text-[11px] text-center text-charcoal-500">
                {isCloudSeeded && !demoPreviewMode
                  ? 'Pay at the counter.'
                  : 'Preview only. This order won’t reach the shop.'}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
