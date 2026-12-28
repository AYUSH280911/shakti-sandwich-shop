import type { DateRangePreset, DateRangeSelection, Order } from '../types';

export const INDIA_TIMEZONE = 'Asia/Kolkata';

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: INDIA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const IST_HOUR_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA_TIMEZONE,
  hour: '2-digit',
  hour12: false,
});

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: INDIA_TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const IST_SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: INDIA_TIMEZONE,
  day: 'numeric',
  month: 'short',
});

/** Returns YYYY-MM-DD in Asia/Kolkata timezone */
export function getISTDateKey(dateInput: Date | number = new Date()): string {
  const date = typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  return IST_DATE_FORMATTER.format(date);
}

/** Returns integer hour 0..23 in Asia/Kolkata timezone */
export function getISTHour(dateInput: Date | number = new Date()): number {
  const date = typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  const raw = Number(IST_HOUR_FORMATTER.format(date));
  return raw === 24 ? 0 : raw;
}

export function formatISTTime(timestampMs: number): string {
  return IST_TIME_FORMATTER.format(new Date(timestampMs));
}

export function formatISTShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return IST_SHORT_DATE_FORMATTER.format(new Date(Date.UTC(y, m - 1, d, 6, 30)));
}

/** Shifts a YYYY-MM-DD date key by deltaDays cleanly without DST bugs */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateRangeForPreset(
  preset: DateRangePreset,
  now: Date | number = new Date(),
  customRange?: { startDateKey: string; endDateKey: string },
): DateRangeSelection {
  const todayKey = getISTDateKey(now);
  const [year, month] = todayKey.split('-').map(Number);

  switch (preset) {
    case 'today':
      return { preset, startDateKey: todayKey, endDateKey: todayKey };
    case 'yesterday': {
      const yKey = addDaysToDateKey(todayKey, -1);
      return { preset, startDateKey: yKey, endDateKey: yKey };
    }
    case 'last_7_days':
      return {
        preset,
        startDateKey: addDaysToDateKey(todayKey, -6),
        endDateKey: todayKey,
      };
    case 'this_month': {
      const start = `${year}-${String(month).padStart(2, '0')}-01`;
      return { preset, startDateKey: start, endDateKey: todayKey };
    }
    case 'previous_month': {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      const lastDay = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
      return {
        preset,
        startDateKey: `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`,
        endDateKey: `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      };
    }
    case 'custom': {
      const start = customRange?.startDateKey || todayKey;
      const end = customRange?.endDateKey || todayKey;
      return start <= end
        ? { preset, startDateKey: start, endDateKey: end }
        : { preset, startDateKey: end, endDateKey: start };
    }
  }
}

export function filterOrdersByDateRange(orders: Order[], range: DateRangeSelection): Order[] {
  return orders.filter(
    (o) => o.dateKeyIST >= range.startDateKey && o.dateKeyIST <= range.endDateKey,
  );
}

export interface ProductPerformanceRow {
  itemId: string;
  name: string;
  categoryName: string;
  quantitySold: number;
  revenue: number;
  orderCount: number;
}

export interface HourlyTrendPoint {
  hour: number;
  label: string;
  orders: number;
  revenue: number;
}

export interface DailySalesPoint {
  dateKey: string;
  label: string;
  orders: number;
  revenue: number;
}

export interface OverviewMetrics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  pendingOrders: number;
  completedOrders: number;
  bestSeller: ProductPerformanceRow | null;
  leastSeller: ProductPerformanceRow | null;
  productBreakdown: ProductPerformanceRow[];
  hourlyTrend: HourlyTrendPoint[];
  dailySales: DailySalesPoint[];
}

export function computeProductBreakdown(orders: Order[]): ProductPerformanceRow[] {
  const map = new Map<string, ProductPerformanceRow>();
  for (const order of orders) {
    const seenInOrder = new Set<string>();
    for (const item of order.items) {
      const existing = map.get(item.itemId);
      const lineRevenue = item.price * item.quantity;
      if (existing) {
        existing.quantitySold += item.quantity;
        existing.revenue = Math.round((existing.revenue + lineRevenue) * 100) / 100;
        if (!seenInOrder.has(item.itemId)) {
          existing.orderCount += 1;
          seenInOrder.add(item.itemId);
        }
      } else {
        map.set(item.itemId, {
          itemId: item.itemId,
          name: item.name,
          categoryName: item.categoryName,
          quantitySold: item.quantity,
          revenue: Math.round(lineRevenue * 100) / 100,
          orderCount: 1,
        });
        seenInOrder.add(item.itemId);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold);
}

export function computeHourlyTrend(orders: Order[]): HourlyTrendPoint[] {
  const buckets = Array.from({ length: 24 }, () => ({ orders: 0, revenue: 0 }));

  for (const order of orders) {
    const h = Math.min(23, Math.max(0, Math.floor(order.hourIST)));
    buckets[h].orders += 1;
    buckets[h].revenue = Math.round((buckets[h].revenue + order.totalAmount) * 100) / 100;
  }

  // Shop operating hours window 09:00 to 23:00 (expand if orders occur outside)
  let minHour = 9;
  let maxHour = 23;
  for (let h = 0; h < 24; h++) {
    if (buckets[h].orders > 0) {
      minHour = Math.min(minHour, h);
      maxHour = Math.max(maxHour, h);
    }
  }

  const points: HourlyTrendPoint[] = [];
  for (let h = minHour; h <= maxHour; h++) {
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    const ampm = h < 12 ? 'AM' : 'PM';
    points.push({
      hour: h,
      label: `${hour12}${ampm}`,
      orders: buckets[h].orders,
      revenue: buckets[h].revenue,
    });
  }
  return points;
}

export function computeDailySalesSeries(
  orders: Order[],
  range: DateRangeSelection,
): DailySalesPoint[] {
  const totals = new Map<string, { orders: number; revenue: number }>();
  for (const order of orders) {
    const curr = totals.get(order.dateKeyIST) || { orders: 0, revenue: 0 };
    curr.orders += 1;
    curr.revenue = Math.round((curr.revenue + order.totalAmount) * 100) / 100;
    totals.set(order.dateKeyIST, curr);
  }

  const series: DailySalesPoint[] = [];
  let cursor = range.startDateKey;
  let guard = 0;
  while (cursor <= range.endDateKey && guard < 120) {
    const entry = totals.get(cursor) || { orders: 0, revenue: 0 };
    series.push({
      dateKey: cursor,
      label: formatISTShortDate(cursor),
      orders: entry.orders,
      revenue: entry.revenue,
    });
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return series;
}

export function computeAnalytics(orders: Order[], range: DateRangeSelection): OverviewMetrics {
  const filtered = filterOrdersByDateRange(orders, range);
  const totalRevenue =
    Math.round(filtered.reduce((sum, o) => sum + o.totalAmount, 0) * 100) / 100;
  const totalOrders = filtered.length;
  const averageOrderValue = totalOrders > 0 ? Math.round((totalRevenue / totalOrders) * 100) / 100 : 0;
  const completedOrders = filtered.filter((o) => o.status === 'Completed').length;
  const pendingOrders = filtered.filter((o) => o.status !== 'Completed').length;
  const productBreakdown = computeProductBreakdown(filtered);
  const bestSeller = productBreakdown.length > 0
    ? [...productBreakdown].sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)[0]
    : null;
  const leastSeller = productBreakdown.length > 1
    ? [...productBreakdown].sort((a, b) => a.quantitySold - b.quantitySold || a.revenue - b.revenue)[0]
    : productBreakdown[0] || null;

  return {
    totalRevenue,
    totalOrders,
    averageOrderValue,
    pendingOrders,
    completedOrders,
    bestSeller,
    leastSeller,
    productBreakdown,
    hourlyTrend: computeHourlyTrend(filtered),
    dailySales: computeDailySalesSeries(filtered, range),
  };
}

export function computeMonthlyComparison(
  allOrders: Order[],
  now: Date | number = new Date(),
): {
  currentMonthRevenue: number;
  currentMonthOrders: number;
  averageDailyRevenue: number;
  previousMonthRevenue: number;
  previousMonthOrders: number;
  revenueDeltaPct: number | null;
  ordersDeltaPct: number | null;
  elapsedDays: number;
  bestSellers: ProductPerformanceRow[];
  dailySeries: DailySalesPoint[];
} {
  const thisMonthRange = getDateRangeForPreset('this_month', now);
  const prevMonthRange = getDateRangeForPreset('previous_month', now);
  const currentMetrics = computeAnalytics(allOrders, thisMonthRange);
  const prevMetrics = computeAnalytics(allOrders, prevMonthRange);
  const elapsedDays = Math.max(1, currentMetrics.dailySales.length);

  const revenueDeltaPct =
    prevMetrics.totalRevenue > 0
      ? Math.round(
          ((currentMetrics.totalRevenue - prevMetrics.totalRevenue) / prevMetrics.totalRevenue) *
            1000,
        ) / 10
      : null;

  const ordersDeltaPct =
    prevMetrics.totalOrders > 0
      ? Math.round(
          ((currentMetrics.totalOrders - prevMetrics.totalOrders) / prevMetrics.totalOrders) * 1000,
        ) / 10
      : null;

  return {
    currentMonthRevenue: currentMetrics.totalRevenue,
    currentMonthOrders: currentMetrics.totalOrders,
    averageDailyRevenue: Math.round((currentMetrics.totalRevenue / elapsedDays) * 100) / 100,
    previousMonthRevenue: prevMetrics.totalRevenue,
    previousMonthOrders: prevMetrics.totalOrders,
    revenueDeltaPct,
    ordersDeltaPct,
    elapsedDays,
    bestSellers: currentMetrics.productBreakdown.slice(0, 6),
    dailySeries: currentMetrics.dailySales,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateOrdersCsv(orders: Order[]): string {
  const header = [
    'Order ID',
    'Date (IST)',
    'Hour (IST)',
    'Table',
    'Customer',
    'Status',
    'Items',
    'Subtotal (INR)',
    'GST 5% (INR)',
    'Total (INR)',
    'Notes',
    'Demo Flag',
  ];

  const rows = orders.map((o) => [
    o.orderCode,
    o.dateKeyIST,
    `${String(o.hourIST).padStart(2, '0')}:00`,
    o.tableLabel,
    o.customerName || 'Walk-in Guest',
    o.status,
    o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
    o.subtotal.toFixed(2),
    o.taxAmount.toFixed(2),
    o.totalAmount.toFixed(2),
    o.specialInstructions,
    o.isDemo ? 'DEMO' : 'LIVE',
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
