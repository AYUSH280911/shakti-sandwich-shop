import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Category, DiningTable, MenuItem, Order, OrderStatus, Review, StaffMember } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getISTDateKey, getISTHour } from './analytics';
import { calculateCartTotals, generateOrderCode } from './orders';
import { buildDemoOrders, DEMO_CATEGORIES, DEMO_MENU_ITEMS, DEMO_REVIEWS, DEMO_TABLES } from './seedData';

function toEpochMs(value: unknown, fallback: number = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'seconds' in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  return fallback;
}

export async function fetchPublicCatalog(): Promise<{
  categories: Category[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  reviews: Review[];
  isSeeded: boolean;
}> {
  try {
    const [catSnap, itemSnap, tableSnap, revSnap, metaSnap] = await Promise.all([
      getDocs(query(collection(db, 'categories'), where('isActive', 'in', [true, false]), limit(40))),
      getDocs(
        query(
          collection(db, 'menuItems'),
          where('availability', 'in', ['available', 'unavailable', 'sold_out']),
          limit(100),
        ),
      ),
      getDocs(query(collection(db, 'tables'), where('isActive', 'in', [true, false]), limit(50))),
      getDocs(query(collection(db, 'reviews'), where('isDemo', 'in', [true, false]), limit(25))),
      getDoc(doc(db, 'meta', 'seed')),
    ]);

    const categories: Category[] = catSnap.docs
      .map((d) => ({
        id: d.id,
        name: String(d.data().name ?? ''),
        slug: String(d.data().slug ?? d.id),
        sortOrder: Number(d.data().sortOrder ?? 0),
        isActive: Boolean(d.data().isActive ?? true),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const menuItems: MenuItem[] = itemSnap.docs.map((d) => ({
      id: d.id,
      name: String(d.data().name ?? ''),
      description: String(d.data().description ?? ''),
      categoryId: String(d.data().categoryId ?? ''),
      categoryName: String(d.data().categoryName ?? ''),
      price: Number(d.data().price ?? 0),
      imageUrl: String(d.data().imageUrl ?? ''),
      isVeg: Boolean(d.data().isVeg ?? true),
      isPopular: Boolean(d.data().isPopular ?? false),
      availability: (d.data().availability as MenuItem['availability']) || 'available',
      prepMinutes: Number(d.data().prepMinutes ?? 10),
      isDemo: Boolean(d.data().isDemo ?? false),
    }));

    const tables: DiningTable[] = tableSnap.docs
      .map((d) => ({
        id: d.id,
        code: String(d.data().code ?? d.id),
        label: String(d.data().label ?? d.id),
        seats: Number(d.data().seats ?? 4),
        zone: String(d.data().zone ?? 'Main Hall'),
        isActive: Boolean(d.data().isActive ?? true),
      }))
      .sort((a, b) => a.code.localeCompare(b.code));

    const reviews: Review[] = revSnap.docs.map((d) => ({
      id: d.id,
      authorName: String(d.data().authorName ?? ''),
      rating: Number(d.data().rating ?? 5),
      comment: String(d.data().comment ?? ''),
      dishOrdered: String(d.data().dishOrdered ?? ''),
      dateLabel: String(d.data().dateLabel ?? ''),
      isDemo: Boolean(d.data().isDemo ?? false),
    }));

    return {
      categories,
      menuItems,
      tables,
      reviews,
      isSeeded: metaSnap.exists() && Boolean(metaSnap.data()?.seeded),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'public-catalog');
  }
}

export async function fetchStaffRecord(uid: string): Promise<StaffMember | null> {
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: snap.id,
      email: String(data.email ?? ''),
      role: data.role === 'owner' ? 'owner' : 'kitchen',
      displayName: String(data.displayName ?? ''),
      active: Boolean(data.active ?? false),
    };
  } catch {
    return null;
  }
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const createdAtMs = toEpochMs(data.createdAt);
  const updatedAtMs = toEpochMs(data.updatedAt, createdAtMs);
  return {
    id,
    orderCode: String(data.orderCode ?? id),
    tableId: String(data.tableId ?? 'TAKEAWAY'),
    tableLabel: String(data.tableLabel ?? 'Takeaway'),
    customerName: String(data.customerName ?? ''),
    specialInstructions: String(data.specialInstructions ?? ''),
    items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
    subtotal: Number(data.subtotal ?? 0),
    taxAmount: Number(data.taxAmount ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    status: (data.status as OrderStatus) || 'New',
    dateKeyIST: String(data.dateKeyIST ?? getISTDateKey(createdAtMs)),
    hourIST: Number(data.hourIST ?? getISTHour(createdAtMs)),
    isDemo: Boolean(data.isDemo ?? false),
    createdAtMs,
    updatedAtMs,
  };
}

export function subscribeToOrdersForStaff(
  onData: (orders: Order[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('isDemo', 'in', [true, false]), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs
        .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeToSingleOrder(
  orderId: string,
  onData: (order: Order | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `orders/${orderId}`;
  return onSnapshot(
    doc(db, 'orders', orderId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapOrderDoc(snapshot.id, snapshot.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function createOrderInFirestore(payload: {
  tableId: string;
  tableLabel: string;
  customerName: string;
  specialInstructions: string;
  items: Order['items'];
  isDemo: boolean;
}): Promise<Order> {
  const orderCode = generateOrderCode();
  const docId = orderCode;
  const now = new Date();
  const totals = calculateCartTotals(payload.items);
  const dateKeyIST = getISTDateKey(now);
  const hourIST = getISTHour(now);
  const path = `orders/${docId}`;

  try {
    await setDoc(doc(db, 'orders', docId), {
      orderCode,
      tableId: payload.tableId,
      tableLabel: payload.tableLabel,
      customerName: payload.customerName.trim().slice(0, 40),
      specialInstructions: payload.specialInstructions.trim().slice(0, 240),
      items: payload.items.slice(0, 25),
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      status: 'New',
      dateKeyIST,
      hourIST,
      isDemo: payload.isDemo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: docId,
      orderCode,
      tableId: payload.tableId,
      tableLabel: payload.tableLabel,
      customerName: payload.customerName.trim().slice(0, 40),
      specialInstructions: payload.specialInstructions.trim().slice(0, 240),
      items: payload.items.slice(0, 25),
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      status: 'New',
      dateKeyIST,
      hourIST,
      isDemo: payload.isDemo,
      createdAtMs: now.getTime(),
      updatedAtMs: now.getTime(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  nextStatus: OrderStatus,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCategoryInFirestore(category: Category): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    await setDoc(doc(db, 'categories', category.id), {
      name: category.name.trim().slice(0, 40),
      slug: category.slug.trim().slice(0, 40),
      sortOrder: Math.max(0, Math.min(999, Math.floor(category.sortOrder))),
      isActive: Boolean(category.isActive),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategoryInFirestore(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMenuItemInFirestore(item: MenuItem): Promise<void> {
  const path = `menuItems/${item.id}`;
  try {
    await setDoc(doc(db, 'menuItems', item.id), {
      name: item.name.trim().slice(0, 80),
      description: item.description.trim().slice(0, 280),
      categoryId: item.categoryId,
      categoryName: item.categoryName.trim().slice(0, 40),
      price: Number(item.price),
      imageUrl: item.imageUrl.trim().slice(0, 500),
      isVeg: Boolean(item.isVeg),
      isPopular: Boolean(item.isPopular),
      availability: item.availability,
      prepMinutes: Math.max(1, Math.min(180, Math.floor(item.prepMinutes))),
      isDemo: Boolean(item.isDemo),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMenuItemInFirestore(itemId: string): Promise<void> {
  const path = `menuItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'menuItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTableInFirestore(table: DiningTable): Promise<void> {
  const path = `tables/${table.id}`;
  try {
    await setDoc(doc(db, 'tables', table.id), {
      code: table.code.trim().toUpperCase().slice(0, 12),
      label: table.label.trim().slice(0, 40),
      seats: Math.max(1, Math.min(30, Math.floor(table.seats))),
      zone: table.zone.trim().slice(0, 30),
      isActive: Boolean(table.isActive),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTableInFirestore(tableId: string): Promise<void> {
  const path = `tables/${tableId}`;
  try {
    await deleteDoc(doc(db, 'tables', tableId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicitly user-triggered, idempotent one-time demo seed.
 * Writes Shakti categories, sample menu items, tables, reviews, and demo orders.
 */
export async function seedDemoDatasetInFirestore(): Promise<{ seededNow: boolean }> {
  try {
    const sentinelRef = doc(db, 'meta', 'seed');
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists() && sentinelSnap.data()?.seeded === true) {
      return { seededNow: false };
    }

    const batch1 = writeBatch(db);
    for (const cat of DEMO_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
      });
    }
    for (const table of DEMO_TABLES) {
      batch1.set(doc(db, 'tables', table.id), {
        code: table.code,
        label: table.label,
        seats: table.seats,
        zone: table.zone,
        isActive: table.isActive,
      });
    }
    for (const rev of DEMO_REVIEWS) {
      batch1.set(doc(db, 'reviews', rev.id), {
        authorName: rev.authorName,
        rating: rev.rating,
        comment: rev.comment,
        dishOrdered: rev.dishOrdered,
        dateLabel: rev.dateLabel,
        isDemo: rev.isDemo,
      });
    }
    await batch1.commit();

    const batch2 = writeBatch(db);
    for (const item of DEMO_MENU_ITEMS) {
      batch2.set(doc(db, 'menuItems', item.id), {
        name: item.name,
        description: item.description,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        price: item.price,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg,
        isPopular: item.isPopular,
        availability: item.availability,
        prepMinutes: item.prepMinutes,
        isDemo: item.isDemo,
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();

    const demoOrders = buildDemoOrders();
    const batch3 = writeBatch(db);
    for (const ord of demoOrders.slice(0, 60)) {
      batch3.set(doc(db, 'orders', ord.id), {
        orderCode: ord.orderCode,
        tableId: ord.tableId,
        tableLabel: ord.tableLabel,
        customerName: ord.customerName,
        specialInstructions: ord.specialInstructions,
        items: ord.items,
        subtotal: ord.subtotal,
        taxAmount: ord.taxAmount,
        totalAmount: ord.totalAmount,
        status: ord.status,
        dateKeyIST: ord.dateKeyIST,
        hourIST: ord.hourIST,
        isDemo: true,
        createdAt: Timestamp.fromMillis(ord.createdAtMs),
        updatedAt: Timestamp.fromMillis(ord.updatedAtMs),
      });
    }
    batch3.set(sentinelRef, {
      seeded: true,
      seededAt: serverTimestamp(),
    });
    await batch3.commit();

    return { seededNow: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
  }
}
