import type { Category, DiningTable, MenuItem, Order, Review } from '../types';
import { addDaysToDateKey, getISTDateKey, getISTHour } from './analytics';
import { calculateCartTotals } from './orders';
import { SHOP_CATEGORIES, SHOP_MENU_ITEMS } from './menuData';

export const DEMO_CATEGORIES: Category[] = SHOP_CATEGORIES;

export const DEMO_MENU_ITEMS: MenuItem[] = SHOP_MENU_ITEMS;

export const DEMO_TABLES: DiningTable[] = [
  { id: 'T01', code: 'T01', label: 'Table 01', seats: 2, zone: 'Window Bay', isActive: true },
  { id: 'T02', code: 'T02', label: 'Table 02', seats: 2, zone: 'Window Bay', isActive: true },
  { id: 'T03', code: 'T03', label: 'Table 03', seats: 4, zone: 'Main Hall', isActive: true },
  { id: 'T04', code: 'T04', label: 'Table 04', seats: 4, zone: 'Main Hall', isActive: true },
  { id: 'T05', code: 'T05', label: 'Table 05', seats: 6, zone: 'Family Lounge', isActive: true },
  { id: 'T06', code: 'T06', label: 'Table 06', seats: 4, zone: 'Courtyard', isActive: true },
  { id: 'T07', code: 'T07', label: 'Table 07', seats: 2, zone: 'Courtyard', isActive: true },
  { id: 'T08', code: 'T08', label: 'Table 08', seats: 4, zone: 'Express Counter', isActive: true },
];

/** Left empty on purpose: the storefront links to the shop's real Google reviews instead. */
export const DEMO_REVIEWS: Review[] = [];

function makeOrderAtIST(
  id: string,
  orderCode: string,
  tableId: string,
  tableLabel: string,
  customerName: string,
  specialInstructions: string,
  itemRefs: Array<{ itemId: string; quantity: number }>,
  status: Order['status'],
  dateKeyIST: string,
  hourIST: number,
  minuteIST: number,
): Order {
  const [y, m, d] = dateKeyIST.split('-').map(Number);
  // Convert IST (UTC+5:30) wall time to UTC epoch
  const createdAtMs = Date.UTC(y, m - 1, d, hourIST, minuteIST) - 5.5 * 60 * 60 * 1000;
  const items = itemRefs.map((ref) => {
    const found = DEMO_MENU_ITEMS.find((mi) => mi.id === ref.itemId)!;
    return {
      itemId: found.id,
      name: found.name,
      price: found.price,
      quantity: ref.quantity,
      categoryName: found.categoryName,
    };
  });
  const totals = calculateCartTotals(items);
  return {
    id,
    orderCode,
    tableId,
    tableLabel,
    customerName,
    specialInstructions,
    items,
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    status,
    dateKeyIST,
    hourIST,
    isDemo: true,
    createdAtMs,
    updatedAtMs: createdAtMs + 60000,
  };
}

/**
 * Generates deterministic realistic DEMO orders across today, yesterday,
 * this month, and previous month in Asia/Kolkata timezone.
 */
export function buildDemoOrders(now: Date = new Date()): Order[] {
  const todayKey = getISTDateKey(now);
  const currentHour = Math.max(10, Math.min(22, getISTHour(now)));
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  const [year, month] = todayKey.split('-').map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevMonthKey = (day: number) =>
    `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const orders: Order[] = [
    // Today live active queue (great for KDS demo!)
    makeOrderAtIST(
      'demo-ord-t1',
      'SHK-DM101',
      'T04',
      'Table 04',
      'Ananya',
      'Extra mint chutney, less spicy please',
      [
        { itemId: 'exotic-paneer-tandoori', quantity: 2 },
        { itemId: 'shakes-cold-coffee', quantity: 2 },
      ],
      'New',
      todayKey,
      currentHour,
      4,
    ),
    makeOrderAtIST(
      'demo-ord-t2',
      'SHK-DM102',
      'T02',
      'Table 02',
      'Kabir',
      'Cut sandwich into quarters',
      [
        { itemId: 'special-sandwich-bombay-masala-grilled', quantity: 1 },
        { itemId: 'fries-peri-peri-fries', quantity: 1 },
      ],
      'Accepted',
      todayKey,
      Math.max(10, currentHour - 1),
      48,
    ),
    makeOrderAtIST(
      'demo-ord-t3',
      'SHK-DM103',
      'T06',
      'Table 06',
      'Meera',
      'No onions in burger',
      [
        { itemId: 'burger-melting-cheese-burger', quantity: 2 },
        { itemId: 'mocktails-classic-mojito', quantity: 2 },
      ],
      'Preparing',
      todayKey,
      Math.max(10, currentHour - 1),
      22,
    ),
    makeOrderAtIST(
      'demo-ord-t4',
      'SHK-DM104',
      'T01',
      'Table 01',
      'Siddharth',
      '',
      [{ itemId: 'signature-ahmedabad-touch', quantity: 1 }],
      'Ready',
      todayKey,
      Math.max(10, currentHour - 2),
      55,
    ),
    makeOrderAtIST(
      'demo-ord-t5',
      'SHK-DM105',
      'T03',
      'Table 03',
      'Neha',
      'Well toasted bread',
      [
        { itemId: 'exotic-paneer-tandoori', quantity: 1 },
        { itemId: 'special-sandwich-4-cheese-corn-sandwich', quantity: 1 },
        { itemId: 'shakes-cold-coffee', quantity: 2 },
      ],
      'Completed',
      todayKey,
      12,
      18,
    ),
    makeOrderAtIST(
      'demo-ord-t6',
      'SHK-DM106',
      'T05',
      'Table 05',
      'Vikram',
      '',
      [
        { itemId: 'signature-ahmedabad-touch', quantity: 2 },
        { itemId: 'bread-cheese-garlic-bread', quantity: 1 },
      ],
      'Completed',
      todayKey,
      13,
      40,
    ),
    makeOrderAtIST(
      'demo-ord-t7',
      'SHK-DM107',
      'T07',
      'Table 07',
      'Riya',
      '',
      [
        { itemId: 'special-sandwich-bombay-masala-grilled', quantity: 2 },
        { itemId: 'shakes-cold-coffee', quantity: 1 },
      ],
      'Completed',
      todayKey,
      15,
      12,
    ),
    makeOrderAtIST(
      'demo-ord-t8',
      'SHK-DM108',
      'T08',
      'Table 08',
      'Dev',
      'Pack garlic dip separately',
      [
        { itemId: 'signature-peppy-perry', quantity: 1 },
        { itemId: 'fries-peri-peri-fries', quantity: 1 },
      ],
      'Completed',
      todayKey,
      17,
      30,
    ),
    // Yesterday completed orders
    makeOrderAtIST(
      'demo-ord-y1',
      'SHK-DM201',
      'T03',
      'Table 03',
      'Kunal',
      '',
      [
        { itemId: 'exotic-paneer-tandoori', quantity: 3 },
        { itemId: 'fries-peri-peri-fries', quantity: 2 },
        { itemId: 'shakes-cold-coffee', quantity: 3 },
      ],
      'Completed',
      yesterdayKey,
      13,
      20,
    ),
    makeOrderAtIST(
      'demo-ord-y2',
      'SHK-DM202',
      'T05',
      'Table 05',
      'Sneha',
      '',
      [
        { itemId: 'burger-melting-cheese-burger', quantity: 2 },
        { itemId: 'burger-veg-classic-burger', quantity: 1 },
        { itemId: 'mocktails-classic-mojito', quantity: 3 },
      ],
      'Completed',
      yesterdayKey,
      19,
      5,
    ),
    makeOrderAtIST(
      'demo-ord-y3',
      'SHK-DM203',
      'T01',
      'Table 01',
      'Harsh',
      '',
      [
        { itemId: 'special-sandwich-bombay-masala-grilled', quantity: 2 },
        { itemId: 'signature-ahmedabad-touch', quantity: 1 },
      ],
      'Completed',
      yesterdayKey,
      16,
      45,
    ),
  ];

  // Spread additional orders across the last 20 days within this month
  const currentDay = Number(todayKey.split('-')[2]);
  const templates: Array<{ items: Array<{ itemId: string; quantity: number }>; hour: number; table: string }> = [
    { items: [{ itemId: 'exotic-paneer-tandoori', quantity: 2 }, { itemId: 'shakes-cold-coffee', quantity: 2 }], hour: 13, table: 'T04' },
    { items: [{ itemId: 'signature-ahmedabad-touch', quantity: 2 }, { itemId: 'bread-cheese-garlic-bread', quantity: 1 }], hour: 19, table: 'T05' },
    { items: [{ itemId: 'burger-melting-cheese-burger', quantity: 2 }, { itemId: 'fries-peri-peri-fries', quantity: 1 }], hour: 20, table: 'T06' },
    { items: [{ itemId: 'special-sandwich-bombay-masala-grilled', quantity: 3 }, { itemId: 'mocktails-classic-mojito', quantity: 2 }], hour: 17, table: 'T02' },
    { items: [{ itemId: 'special-sandwich-4-cheese-corn-sandwich', quantity: 1 }, { itemId: 'burger-veg-classic-burger', quantity: 1 }], hour: 12, table: 'T01' },
  ];

  for (let d = 1; d < currentDay; d++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (dateKey === yesterdayKey) continue;
    const tpl = templates[d % templates.length];
    orders.push(
      makeOrderAtIST(
        `demo-ord-cm-${d}`,
        `SHK-CM${String(d).padStart(2, '0')}A`,
        tpl.table,
        `Table ${tpl.table.slice(1)}`,
        'Guest',
        '',
        tpl.items,
        'Completed',
        dateKey,
        tpl.hour,
        15,
      ),
    );
    if (d % 2 === 0) {
      const tpl2 = templates[(d + 2) % templates.length];
      orders.push(
        makeOrderAtIST(
          `demo-ord-cm-${d}-b`,
          `SHK-CM${String(d).padStart(2, '0')}B`,
          tpl2.table,
          `Table ${tpl2.table.slice(1)}`,
          'Guest',
          '',
          tpl2.items,
          'Completed',
          dateKey,
          Math.min(22, tpl2.hour + 1),
          35,
        ),
      );
    }
  }

  // Previous month benchmark orders for comparison charts
  for (let d = 2; d <= 26; d += 2) {
    const tpl = templates[(d + 1) % templates.length];
    orders.push(
      makeOrderAtIST(
        `demo-ord-pm-${d}`,
        `SHK-PM${String(d).padStart(2, '0')}A`,
        tpl.table,
        `Table ${tpl.table.slice(1)}`,
        'Guest',
        '',
        tpl.items,
        'Completed',
        prevMonthKey(d),
        tpl.hour,
        25,
      ),
    );
  }

  // Today's orders were written for a full day. Before evening some would be in the future,
  // so place them all in the hours that have already passed.
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const dayStartMs = Date.UTC(ty, tm - 1, td) - 5.5 * 60 * 60 * 1000;
  const minutesAgo = [3, 12, 21, 34, 75, 110, 150, 200];
  const today = orders.filter((o) => o.dateKeyIST === todayKey);
  const span = Math.min(1, (now.getTime() - dayStartMs) / (201 * 60 * 1000));
  today.forEach((o, i) => {
    o.createdAtMs = Math.floor(now.getTime() - minutesAgo[i] * 60 * 1000 * span);
    o.updatedAtMs = o.createdAtMs;
    o.hourIST = getISTHour(o.createdAtMs);
  });

  return orders.sort((a, b) => b.createdAtMs - a.createdAtMs);
}
