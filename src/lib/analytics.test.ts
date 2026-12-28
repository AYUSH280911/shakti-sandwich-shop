import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateKey,
  computeAnalytics,
  computeMonthlyComparison,
  generateOrdersCsv,
  getDateRangeForPreset,
  getISTDateKey,
  getISTHour,
} from './analytics';
import { buildDemoOrders } from './seedData';

test('getISTDateKey and getISTHour convert UTC timestamps to Asia/Kolkata (+05:30)', () => {
  // 2026-12-27 19:00 UTC == 2026-12-28 00:30 IST
  const utcEvening = new Date('2026-12-27T19:00:00Z');
  assert.equal(getISTDateKey(utcEvening), '2026-12-28');
  assert.equal(getISTHour(utcEvening), 0);

  // 2026-12-27 08:15 UTC == 2026-12-27 13:45 IST
  const utcMidday = new Date('2026-12-27T08:15:00Z');
  assert.equal(getISTDateKey(utcMidday), '2026-12-27');
  assert.equal(getISTHour(utcMidday), 13);
});

test('addDaysToDateKey handles month boundaries cleanly', () => {
  assert.equal(addDaysToDateKey('2026-12-01', -1), '2026-11-30');
  assert.equal(addDaysToDateKey('2026-12-31', 1), '2027-01-01');
});

test('getDateRangeForPreset calculates exact IST ranges for presets', () => {
  const ref = new Date('2026-12-27T10:00:00Z'); // 15:30 IST
  assert.deepEqual(getDateRangeForPreset('today', ref), {
    preset: 'today',
    startDateKey: '2026-12-27',
    endDateKey: '2026-12-27',
  });
  assert.deepEqual(getDateRangeForPreset('yesterday', ref), {
    preset: 'yesterday',
    startDateKey: '2026-12-26',
    endDateKey: '2026-12-26',
  });
  assert.deepEqual(getDateRangeForPreset('last_7_days', ref), {
    preset: 'last_7_days',
    startDateKey: '2026-12-21',
    endDateKey: '2026-12-27',
  });
  assert.deepEqual(getDateRangeForPreset('previous_month', ref), {
    preset: 'previous_month',
    startDateKey: '2026-11-01',
    endDateKey: '2026-11-30',
  });
});

test('computeAnalytics calculates KPIs, best/least sellers, and trends from real orders', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const orders = buildDemoOrders(now);
  const todayRange = getDateRangeForPreset('today', now);
  const metrics = computeAnalytics(orders, todayRange);

  assert.equal(metrics.totalOrders, 8);
  assert.equal(metrics.pendingOrders, 4);
  assert.equal(metrics.completedOrders, 4);
  assert.ok(metrics.totalRevenue > 0);
  assert.ok(metrics.bestSeller !== null);
  assert.ok(metrics.leastSeller !== null);
  assert.equal(
    Math.round(metrics.averageOrderValue * metrics.totalOrders),
    Math.round(metrics.totalRevenue),
  );
  assert.ok(metrics.hourlyTrend.length >= 10);
});

test('computeMonthlyComparison compares current month against previous month', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const orders = buildDemoOrders(now);
  const comparison = computeMonthlyComparison(orders, now);

  assert.ok(comparison.currentMonthRevenue > 0);
  assert.ok(comparison.previousMonthRevenue > 0);
  assert.ok(comparison.averageDailyRevenue > 0);
  assert.equal(typeof comparison.revenueDeltaPct, 'number');
  assert.equal(comparison.dailySeries.length, 27);
});

test('generateOrdersCsv escapes commas and quotes properly', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const orders = buildDemoOrders(now).slice(0, 2);
  orders[0].specialInstructions = 'No onions, "extra" mint chutney';
  const csv = generateOrdersCsv(orders);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('Order ID,Date (IST)'));
  assert.ok(lines[1].includes('"No onions, ""extra"" mint chutney"'));
});
