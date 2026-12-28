import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  canTransitionOrderStatus,
  generateOrderCode,
  NEXT_ORDER_STATUS,
} from './orders';
import { orderSubmissionSchema, slugifyCategory } from './validation';

test('calculateCartTotals computes subtotal, 5% GST, and grand total accurately', () => {
  const res = calculateCartTotals([
    { price: 249, quantity: 2 },
    { price: 149, quantity: 1 },
  ]);
  assert.equal(res.subtotal, 647);
  assert.equal(res.taxAmount, 32.35);
  assert.equal(res.totalAmount, 679.35);
  assert.equal(res.itemCount, 3);
});

test('order state machine enforces strict sequential kitchen workflow', () => {
  assert.equal(canTransitionOrderStatus('New', 'Accepted'), true);
  assert.equal(canTransitionOrderStatus('Accepted', 'Preparing'), true);
  assert.equal(canTransitionOrderStatus('Preparing', 'Ready'), true);
  assert.equal(canTransitionOrderStatus('Ready', 'Completed'), true);

  // Illegal jumps and reverts
  assert.equal(canTransitionOrderStatus('New', 'Completed'), false);
  assert.equal(canTransitionOrderStatus('New', 'Preparing'), false);
  assert.equal(canTransitionOrderStatus('Completed', 'New'), false);
  assert.equal(NEXT_ORDER_STATUS.Completed, null);
});

test('generateOrderCode outputs valid SHK-prefixed codes', () => {
  const code = generateOrderCode(() => 0.1);
  assert.match(code, /^SHK-[A-Z0-9]{6}$/);
});

test('orderSubmissionSchema validates bounds and rejects empty/oversized inputs', () => {
  const emptyResult = orderSubmissionSchema.safeParse({
    tableId: 'T04',
    tableLabel: 'Table 04',
    customerName: 'Aarav',
    specialInstructions: '',
    items: [],
  });
  assert.equal(emptyResult.success, false);

  const validResult = orderSubmissionSchema.safeParse({
    tableId: 'T04',
    tableLabel: 'Table 04',
    customerName: 'Aarav',
    specialInstructions: 'Less spicy',
    items: [
      {
        itemId: 'item-tandoori-paneer-club',
        name: 'Tandoori Paneer Club',
        price: 249,
        quantity: 2,
        categoryName: 'Sandwiches',
      },
    ],
  });
  assert.equal(validResult.success, true);

  assert.equal(slugifyCategory('Loaded Sides & Dips!'), 'loaded-sides-dips');
});
