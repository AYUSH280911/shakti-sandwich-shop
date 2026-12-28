import type { Order, OrderStatus } from '../types';
import { NEXT_ORDER_STATUS } from './orders';

/** Sample orders share this id prefix. Every other local order was placed in this browser. */
export const SAMPLE_ORDER_PREFIX = 'demo-ord-';

export const isSampleOrder = (order: Order): boolean => order.id.startsWith(SAMPLE_ORDER_PREFIX);

/** How long a preview order stays at each step when nobody has a staff screen open. */
export const PREVIEW_STEP_MS: Record<OrderStatus, number> = {
  New: 8_000,
  Accepted: 12_000,
  Preparing: 25_000,
  Ready: 60_000,
  Completed: Infinity,
};

/** Written by the kitchen and owner screens, so the customer's tab knows a person is in charge. */
export interface StaffScreenMark {
  open: boolean;
  at: number;
}

// Browsers slow a hidden tab's timers to about one a minute, so allow a little more than that
const STAFF_SCREEN_FRESH_MS = 75_000;

export function isStaffScreenOpen(mark: StaffScreenMark | null, now: number): boolean {
  return Boolean(mark?.open && now - mark.at < STAFF_SCREEN_FRESH_MS);
}

/**
 * A preview order has no real kitchen behind it, so it moves on by the clock. It is worked out
 * from saved times, not counted, so every tab agrees and it catches up after the page was closed.
 * Returns the same object when nothing is due.
 */
export function advancePreviewOrder(order: Order, now: number, staffLeftAt = 0): Order {
  let { status } = order;
  let since = Math.max(order.updatedAtMs, staffLeftAt);
  for (;;) {
    const next = NEXT_ORDER_STATUS[status];
    if (!next || now - since < PREVIEW_STEP_MS[status]) break;
    since += PREVIEW_STEP_MS[status];
    status = next;
  }
  return status === order.status ? order : { ...order, status, updatedAtMs: since };
}

/** What each step means to the person waiting for the food. */
export function customerStatus(order: Pick<Order, 'status' | 'tableId' | 'tableLabel'>): string {
  const takeaway = order.tableId === 'TAKEAWAY';
  switch (order.status) {
    case 'New':
      return 'Sent to the kitchen';
    case 'Accepted':
      return 'The kitchen has it';
    case 'Preparing':
      return 'Being made now';
    case 'Ready':
      return takeaway ? 'Ready at the counter' : `Ready for ${order.tableLabel}`;
    case 'Completed':
      return takeaway ? 'Picked up' : 'Served';
  }
}

/** Newest first, one entry per order. When an order is in both lists, the newer copy wins. */
export function mergeOrders(...lists: Order[][]): Order[] {
  const byId = new Map<string, Order>();
  for (const order of lists.flat()) {
    const known = byId.get(order.id);
    if (!known || order.updatedAtMs >= known.updatedAtMs) byId.set(order.id, order);
  }
  return [...byId.values()].sort((a, b) => b.createdAtMs - a.createdAtMs);
}
