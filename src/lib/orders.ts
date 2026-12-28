import type { OrderItem, OrderStatus } from '../types';

export const GST_RATE = 0.05;

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'New',
  'Accepted',
  'Preparing',
  'Ready',
  'Completed',
];

export const NEXT_ORDER_STATUS: Record<OrderStatus, OrderStatus | null> = {
  New: 'Accepted',
  Accepted: 'Preparing',
  Preparing: 'Ready',
  Ready: 'Completed',
  Completed: null,
};

export const ORDER_ACTION_LABEL: Record<OrderStatus, string> = {
  New: 'Accept Order',
  Accepted: 'Start Preparing',
  Preparing: 'Mark Ready',
  Ready: 'Complete Order',
  Completed: 'Completed',
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_ORDER_STATUS[from] === to;
}

export function calculateCartTotals(items: Array<{ price: number; quantity: number }>): {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  itemCount: number;
} {
  let subtotal = 0;
  let itemCount = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const unitPrice = Math.max(0, Number(item.price) || 0);
    subtotal += unitPrice * qty;
    itemCount += qty;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  const taxAmount = Math.round(subtotal * GST_RATE * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
  return { subtotal, taxAmount, totalAmount, itemCount };
}

export function generateOrderCode(randomFn: () => number = Math.random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(randomFn() * alphabet.length)];
  }
  return `SHK-${suffix}`;
}

export function summarizeOrderItems(items: OrderItem[]): string {
  return items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
