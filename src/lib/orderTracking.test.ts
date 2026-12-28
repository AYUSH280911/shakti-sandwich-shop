import test from 'node:test';
import assert from 'node:assert/strict';
import type { Order } from '../types';
import { getISTDateKey } from './analytics';
import {
  advancePreviewOrder,
  customerStatus,
  isSampleOrder,
  isStaffScreenOpen,
  mergeOrders,
} from './orderTracking';
import { buildDemoOrders } from './seedData';

const START = Date.UTC(2026, 11, 28, 9, 0);

function order(over: Partial<Order> = {}): Order {
  return {
    id: 'SHK-TEST01',
    orderCode: 'SHK-TEST01',
    tableId: 'TAKEAWAY',
    tableLabel: 'Takeaway Counter',
    customerName: '',
    specialInstructions: '',
    items: [],
    subtotal: 0,
    taxAmount: 0,
    totalAmount: 0,
    status: 'New',
    dateKeyIST: '2026-12-28',
    hourIST: 14,
    isDemo: true,
    createdAtMs: START,
    updatedAtMs: START,
    ...over,
  };
}

test('a preview order moves through every step on time', () => {
  const o = order();
  assert.equal(advancePreviewOrder(o, START + 7_000), o);
  assert.equal(advancePreviewOrder(o, START + 8_000).status, 'Accepted');
  assert.equal(advancePreviewOrder(o, START + 20_000).status, 'Preparing');
  assert.equal(advancePreviewOrder(o, START + 45_000).status, 'Ready');
  assert.equal(advancePreviewOrder(o, START + 105_000).status, 'Completed');
});

test('an order left stuck for a day catches up at once, and then stays put', () => {
  const done = advancePreviewOrder(order(), START + 86_400_000);
  assert.equal(done.status, 'Completed');
  assert.equal(done.updatedAtMs, START + 105_000);
  assert.equal(advancePreviewOrder(done, START + 90_000_000), done);
});

test('checking often or once gives the same result', () => {
  let stepped = order();
  for (let t = 0; t <= 60_000; t += 1_000) stepped = advancePreviewOrder(stepped, START + t);
  assert.deepEqual(stepped, advancePreviewOrder(order(), START + 60_000));
});

test('time spent with a staff screen open does not count', () => {
  const left = START + 600_000;
  assert.equal(advancePreviewOrder(order(), left + 5_000, left).status, 'New');
  assert.equal(advancePreviewOrder(order(), left + 9_000, left).status, 'Accepted');
});

test('a staff screen counts as open only while it keeps reporting', () => {
  assert.equal(isStaffScreenOpen(null, START), false);
  assert.equal(isStaffScreenOpen({ open: true, at: START }, START + 60_000), true);
  assert.equal(isStaffScreenOpen({ open: true, at: START }, START + 80_000), false);
  assert.equal(isStaffScreenOpen({ open: false, at: START }, START + 1_000), false);
});

test('merging keeps the newest copy of each order, newest order first', () => {
  const old = order();
  const updated = order({ status: 'Ready', updatedAtMs: START + 50_000 });
  const later = order({ id: 'SHK-TEST02', createdAtMs: START + 1_000 });
  assert.deepEqual(mergeOrders([updated, later], [old]), [later, updated]);
});

test('customer wording depends on table or takeaway', () => {
  assert.equal(customerStatus(order({ status: 'Ready' })), 'Ready at the counter');
  assert.equal(
    customerStatus(order({ status: 'Ready', tableId: 'T01', tableLabel: 'Table 01' })),
    'Ready for Table 01',
  );
});

test('sample orders are recognised and never dated in the future', () => {
  for (const hourUTC of [0, 5, 9, 17, 18, 19, 23]) {
    const now = new Date(Date.UTC(2026, 11, 28, hourUTC, 31));
    const orders = buildDemoOrders(now);
    assert.ok(orders.every(isSampleOrder));
    assert.ok(orders.every((o) => o.createdAtMs <= now.getTime()));
    assert.ok(orders.every((o) => o.dateKeyIST === getISTDateKey(o.createdAtMs)));
    assert.equal(orders.filter((o) => o.dateKeyIST === getISTDateKey(now)).length, 8);
  }
});
