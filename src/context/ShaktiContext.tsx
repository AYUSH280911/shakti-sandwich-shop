import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from 'firebase/auth';
import type {
  AppView,
  CartItem,
  Category,
  DiningTable,
  ItemAvailability,
  MenuItem,
  Order,
  OrderStatus,
  OwnerSection,
  Review,
  StaffRole,
} from '../types';
import { loadAuth, loadCloud, loadedAuth } from '../lib/cloud';
import { calculateCartTotals, canTransitionOrderStatus, generateOrderCode } from '../lib/orders';
import { getISTDateKey, getISTHour } from '../lib/analytics';
import {
  buildDemoOrders,
  DEMO_CATEGORIES,
  DEMO_MENU_ITEMS,
  DEMO_REVIEWS,
  DEMO_TABLES,
} from '../lib/seedData';
import { playKitchenOrderChime } from '../lib/sound';

const LS_KEYS = {
  demoOrders: 'shakti_demo_orders_v2',
  demoMenu: 'shakti_demo_menu_v2',
  demoCategories: 'shakti_demo_categories_v2',
  demoTables: 'shakti_demo_tables_v1',
  activeOrderId: 'shakti_active_order_v2',
  soundEnabled: 'shakti_kds_sound_v1',
  demoPreview: 'shakti_demo_preview_v1',
} as const;

// Kept per browser tab, so a refresh keeps the order but the next visit starts empty
const CART_KEY = 'shakti_cart_v2';

function readCart(): CartItem[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(CART_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return (saved as CartItem[]).filter((c) => c?.menuItem?.id && c.quantity > 0);
  } catch {
    return [];
  }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ShaktiContextValue {
  // Navigation
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  ownerSection: OwnerSection;
  setOwnerSection: (section: OwnerSection) => void;
  selectedTableCode: string;
  setSelectedTableCode: (code: string) => void;

  // Auth & mode
  authReady: boolean;
  user: User | null;
  staffRole: StaffRole | null;
  isOwner: boolean;
  isStaff: boolean;
  isCloudSeeded: boolean;
  isLiveCloudActive: boolean;
  demoPreviewMode: boolean;
  setDemoPreviewMode: (enabled: boolean) => void;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Loading & errors
  loadingCatalog: boolean;
  dataError: string | null;
  toast: { id: number; message: string; tone: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;

  // Data
  categories: Category[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  reviews: Review[];
  orders: Order[];

  // Cart & active customer order tracking
  cart: CartItem[];
  addToCart: (item: MenuItem) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  activeTrackedOrder: Order | null;
  setActiveTrackedOrderId: (id: string | null) => void;
  placeOrder: (params: { customerName: string; specialInstructions: string }) => Promise<Order>;

  // Kitchen sound
  soundEnabled: boolean;
  toggleSound: () => void;

  // Operations (route to live Firestore when authenticated, or local Demo Preview sandbox otherwise)
  advanceOrderStatus: (orderId: string, nextStatus: OrderStatus, allowOwnerOverride?: boolean) => Promise<void>;
  saveMenuItem: (item: MenuItem) => Promise<void>;
  updateItemAvailability: (itemId: string, availability: ItemAvailability) => Promise<void>;
  deleteMenuItem: (itemId: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveTable: (table: DiningTable) => Promise<void>;
  deleteTable: (tableId: string) => Promise<void>;
  seedCloudDemoData: () => Promise<void>;
  resetLocalDemoData: () => void;
  seeding: boolean;
}

const ShaktiContext = createContext<ShaktiContextValue | null>(null);

function parseInitialParams(): { view: AppView; tableCode: string; section: OwnerSection } {
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: AppView = rawView === 'kitchen' || rawView === 'owner' ? rawView : 'customer';
  const rawSection = params.get('section');
  const section: OwnerSection =
    rawSection === 'menu' || rawSection === 'tables' || rawSection === 'orders'
      ? rawSection
      : 'analytics';
  const rawTable = (params.get('table') || 'TAKEAWAY').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return { view, tableCode: rawTable || 'TAKEAWAY', section };
}

export function ShaktiProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => parseInitialParams(), []);
  const [activeView, setActiveViewState] = useState<AppView>(initial.view);
  const [ownerSection, setOwnerSection] = useState<OwnerSection>(initial.section);
  const [selectedTableCode, setSelectedTableCodeState] = useState<string>(initial.tableCode);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [demoPreviewMode, setDemoPreviewModeState] = useState<boolean>(() =>
    readStorage<boolean>(LS_KEYS.demoPreview, false),
  );

  const [isCloudSeeded, setIsCloudSeeded] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [cloudCategories, setCloudCategories] = useState<Category[]>([]);
  const [cloudMenuItems, setCloudMenuItems] = useState<MenuItem[]>([]);
  const [cloudTables, setCloudTables] = useState<DiningTable[]>([]);
  const [cloudReviews, setCloudReviews] = useState<Review[]>([]);
  const [cloudOrders, setCloudOrders] = useState<Order[]>([]);

  // Local Demo Preview state (persisted so reloads work seamlessly before owner seeds cloud)
  const [localCategories, setLocalCategories] = useState<Category[]>(() =>
    readStorage<Category[]>(LS_KEYS.demoCategories, DEMO_CATEGORIES),
  );
  const [localMenuItems, setLocalMenuItems] = useState<MenuItem[]>(() =>
    readStorage<MenuItem[]>(LS_KEYS.demoMenu, DEMO_MENU_ITEMS),
  );
  const [localTables, setLocalTables] = useState<DiningTable[]>(() =>
    readStorage<DiningTable[]>(LS_KEYS.demoTables, DEMO_TABLES),
  );
  const [localOrders, setLocalOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(LS_KEYS.demoOrders, buildDemoOrders()),
  );

  const [savedCart, setCart] = useState<CartItem[]>(readCart);
  const [activeTrackedOrderId, setActiveTrackedOrderIdState] = useState<string | null>(() =>
    readStorage<string | null>(LS_KEYS.activeOrderId, null),
  );
  const [trackedCloudOrder, setTrackedCloudOrder] = useState<Order | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    readStorage<boolean>(LS_KEYS.soundEnabled, true),
  );
  const [toast, setToast] = useState<ShaktiContextValue['toast']>(null);

  const previousNewIdsRef = useRef<Set<string> | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
    },
    [],
  );

  const clearToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const setActiveView = useCallback((view: AppView) => {
    setActiveViewState(view);
    const url = new URL(window.location.href);
    if (view === 'customer') {
      url.searchParams.delete('view');
    } else {
      url.searchParams.set('view', view);
    }
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setSelectedTableCode = useCallback((code: string) => {
    const clean = (code || 'TAKEAWAY').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    setSelectedTableCodeState(clean || 'TAKEAWAY');
    const url = new URL(window.location.href);
    if (clean === 'TAKEAWAY') {
      url.searchParams.delete('table');
    } else {
      url.searchParams.set('table', clean);
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const setDemoPreviewMode = useCallback((enabled: boolean) => {
    setDemoPreviewModeState(enabled);
    writeStorage(LS_KEYS.demoPreview, enabled);
  }, []);

  const setActiveTrackedOrderId = useCallback((id: string | null) => {
    setActiveTrackedOrderIdState(id);
    writeStorage(LS_KEYS.activeOrderId, id);
    if (!id) setTrackedCloudOrder(null);
  }, []);

  // Auth listener
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    const handleUser = async (nextUser: User | null, adminEmail: string) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setStaffRole(null);
        setAuthReady(true);
        return;
      }
      if (nextUser.emailVerified && nextUser.email === adminEmail) {
        setStaffRole('owner');
        setDemoPreviewMode(false);
      } else if (nextUser.emailVerified) {
        const record = await (await loadCloud()).fetchStaffRecord(nextUser.uid);
        setStaffRole(record?.active ? record.role : null);
        if (record?.active) setDemoPreviewMode(false);
      } else {
        setStaffRole(null);
      }
      setAuthReady(true);
    };
    loadAuth()
      .then((auth) => {
        if (cancelled) return;
        unsub = auth.watchAuth((nextUser) => void handleUser(nextUser, auth.BOOTSTRAPPED_ADMIN_EMAIL));
      })
      .catch(() => {
        if (cancelled) return;
        setAuthError('Sign-in could not be loaded. Check your connection and reload the page.');
        setAuthReady(true);
      });
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [setDemoPreviewMode]);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setDataError(null);
    try {
      const result = await (await loadCloud()).fetchPublicCatalog();
      setCloudCategories(result.categories);
      setCloudMenuItems(result.menuItems);
      setCloudTables(result.tables);
      setCloudReviews(result.reviews);
      setIsCloudSeeded(result.isSeeded);
    } catch {
      setDataError('Unable to reach Cloud Firestore catalog right now. Showing clearly labeled sample demo menu.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const isOwner = staffRole === 'owner';
  const isStaff = staffRole === 'owner' || staffRole === 'kitchen';
  const isLiveCloudActive = isStaff && !demoPreviewMode && isCloudSeeded;

  // Real-time orders listener for verified staff/owner
  useEffect(() => {
    if (!authReady || !isStaff || demoPreviewMode) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;
    const onError = () => {
      if (!cancelled) setDataError('Live orders could not be loaded. Check your connection and reload.');
    };
    loadCloud()
      .then((cloud) => {
        if (!cancelled) unsub = cloud.subscribeToOrdersForStaff(setCloudOrders, onError);
      })
      .catch(onError);
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [authReady, isStaff, demoPreviewMode]);

  // Real-time single order tracker for QR customer
  useEffect(() => {
    if (!activeTrackedOrderId || !isCloudSeeded || demoPreviewMode) return;
    if (localOrders.some((o) => o.id === activeTrackedOrderId)) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;
    const ignore = () => {
      // Ignore if tracking a local demo order
    };
    loadCloud()
      .then((cloud) => {
        if (!cancelled) {
          unsub = cloud.subscribeToSingleOrder(activeTrackedOrderId, setTrackedCloudOrder, ignore);
        }
      })
      .catch(ignore);
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [activeTrackedOrderId, isCloudSeeded, demoPreviewMode, localOrders]);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(savedCart));
    } catch {
      // Private browsing or full storage: the cart still works until the page is closed
    }
  }, [savedCart]);

  // Persist local demo preview state
  useEffect(() => {
    writeStorage(LS_KEYS.demoOrders, localOrders);
  }, [localOrders]);
  useEffect(() => {
    writeStorage(LS_KEYS.demoMenu, localMenuItems);
  }, [localMenuItems]);
  useEffect(() => {
    writeStorage(LS_KEYS.demoCategories, localCategories);
  }, [localCategories]);
  useEffect(() => {
    writeStorage(LS_KEYS.demoTables, localTables);
  }, [localTables]);

  // Choose active data source cleanly: Live Firestore when seeded/authenticated, Demo Preview otherwise
  const categories = isCloudSeeded && cloudCategories.length > 0 && !demoPreviewMode
    ? cloudCategories
    : localCategories;
  const menuItems = isCloudSeeded && cloudMenuItems.length > 0 && !demoPreviewMode
    ? cloudMenuItems
    : localMenuItems;
  const tables = isCloudSeeded && cloudTables.length > 0 && !demoPreviewMode
    ? cloudTables
    : localTables;
  const reviews = isCloudSeeded && cloudReviews.length > 0 && !demoPreviewMode
    ? cloudReviews
    : DEMO_REVIEWS;
  const orders = isLiveCloudActive ? cloudOrders : localOrders;

  // Always show and charge the current menu price, even for a cart restored after a refresh
  const cart = useMemo(
    () =>
      savedCart.map((c) => ({
        ...c,
        menuItem: menuItems.find((m) => m.id === c.menuItem.id) ?? c.menuItem,
      })),
    [savedCart, menuItems],
  );

  // Trigger audio chime when a new order enters Kitchen Display
  useEffect(() => {
    const newIds = new Set(orders.filter((o) => o.status === 'New').map((o) => o.id));
    if (previousNewIdsRef.current !== null && soundEnabled && activeView === 'kitchen') {
      let arrived = false;
      for (const id of newIds) {
        if (!previousNewIdsRef.current.has(id)) {
          arrived = true;
          break;
        }
      }
      if (arrived) {
        playKitchenOrderChime();
      }
    }
    previousNewIdsRef.current = newIds;
  }, [orders, soundEnabled, activeView]);

  const activeTrackedOrder = useMemo(() => {
    if (!activeTrackedOrderId) return null;
    if (trackedCloudOrder && trackedCloudOrder.id === activeTrackedOrderId) {
      return trackedCloudOrder;
    }
    return orders.find((o) => o.id === activeTrackedOrderId) || null;
  }, [activeTrackedOrderId, trackedCloudOrder, orders]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await (loadedAuth() ?? (await loadAuth())).signInWithGooglePopup();
      showToast('Signed in successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(msg);
      showToast('Google sign-in could not be completed.', 'error');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    await (await loadAuth()).signOutCurrentUser();
    setStaffRole(null);
    setCloudOrders([]);
    showToast('Signed out.', 'info');
  }, [showToast]);

  const addToCart = useCallback(
    (item: MenuItem) => {
      if (item.availability !== 'available') {
        showToast(`${item.name} is currently unavailable.`, 'error');
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.menuItem.id === item.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + 1) };
          return next;
        }
        return [...prev, { menuItem: item, quantity: 1 }];
      });
      showToast(`Added ${item.name} to order.`, 'success');
    },
    [showToast],
  );

  const updateCartQuantity = useCallback((itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItem.id === itemId
            ? { ...c, quantity: Math.min(50, c.quantity + delta) }
            : c,
        )
        .filter((c) => c.quantity > 0),
    );
  }, []);

  const removeFromCart = useCallback((itemId: string) => {
    setCart((prev) => prev.filter((c) => c.menuItem.id !== itemId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writeStorage(LS_KEYS.soundEnabled, next);
      if (next) playKitchenOrderChime();
      return next;
    });
  }, []);

  const placeOrder = useCallback(
    async ({
      customerName,
      specialInstructions,
    }: {
      customerName: string;
      specialInstructions: string;
    }): Promise<Order> => {
      const matchedTable = tables.find((t) => t.code === selectedTableCode);
      const tableId = matchedTable ? matchedTable.id : 'TAKEAWAY';
      const tableLabel = matchedTable ? matchedTable.label : 'Takeaway Counter';
      const orderItems = cart.map((c) => ({
        itemId: c.menuItem.id,
        name: c.menuItem.name,
        price: c.menuItem.price,
        quantity: c.quantity,
        categoryName: c.menuItem.categoryName,
      }));

      let created: Order;
      if (isCloudSeeded && !demoPreviewMode && (tableId === 'TAKEAWAY' || cloudTables.some((t) => t.id === tableId))) {
        created = await (await loadCloud()).createOrderInFirestore({
          tableId,
          tableLabel,
          customerName,
          specialInstructions,
          items: orderItems,
          isDemo: true,
        });
        setTrackedCloudOrder(created);
        if (isLiveCloudActive) {
          setCloudOrders((prev) => [created, ...prev.filter((o) => o.id !== created.id)]);
        }
      } else {
        const now = new Date();
        const orderCode = generateOrderCode();
        const totals = calculateCartTotals(orderItems);
        created = {
          id: orderCode,
          orderCode,
          tableId,
          tableLabel,
          customerName: customerName.trim().slice(0, 40),
          specialInstructions: specialInstructions.trim().slice(0, 240),
          items: orderItems,
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          status: 'New',
          dateKeyIST: getISTDateKey(now),
          hourIST: getISTHour(now),
          isDemo: true,
          createdAtMs: now.getTime(),
          updatedAtMs: now.getTime(),
        };
        setLocalOrders((prev) => [created, ...prev]);
      }

      setCart([]);
      setActiveTrackedOrderId(created.id);
      if (soundEnabled && activeView === 'kitchen') {
        playKitchenOrderChime();
      }
      showToast(`Order ${created.orderCode} sent to kitchen.`, 'success');
      return created;
    },
    [
      tables,
      selectedTableCode,
      cart,
      isCloudSeeded,
      demoPreviewMode,
      cloudTables,
      isLiveCloudActive,
      setActiveTrackedOrderId,
      soundEnabled,
      activeView,
      showToast,
    ],
  );

  const advanceOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus, allowOwnerOverride = false) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      if (!allowOwnerOverride && !canTransitionOrderStatus(target.status, nextStatus)) {
        showToast('Invalid order status transition.', 'error');
        return;
      }

      if (isLiveCloudActive) {
        try {
          await (await loadCloud()).updateOrderStatusInFirestore(orderId, nextStatus);
        } catch {
          showToast(`Order ${target.orderCode} was not updated. Try again.`, 'error');
          return;
        }
      } else {
        const nowMs = Date.now();
        setLocalOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus, updatedAtMs: nowMs } : o)),
        );
      }
      showToast(`Order ${target.orderCode} marked ${nextStatus}.`, 'success');
    },
    [orders, isLiveCloudActive, showToast],
  );

  const saveMenuItem = useCallback(
    async (item: MenuItem) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).saveMenuItemInFirestore(item);
        setCloudMenuItems((prev) => {
          const exists = prev.some((i) => i.id === item.id);
          return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev];
        });
      } else {
        setLocalMenuItems((prev) => {
          const exists = prev.some((i) => i.id === item.id);
          return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev];
        });
      }
      showToast(`Saved ${item.name}.`, 'success');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const updateItemAvailability = useCallback(
    async (itemId: string, availability: ItemAvailability) => {
      const found = menuItems.find((i) => i.id === itemId);
      if (!found) return;
      await saveMenuItem({ ...found, availability });
    },
    [menuItems, saveMenuItem],
  );

  const deleteMenuItem = useCallback(
    async (itemId: string) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).deleteMenuItemInFirestore(itemId);
        setCloudMenuItems((prev) => prev.filter((i) => i.id !== itemId));
      } else {
        setLocalMenuItems((prev) => prev.filter((i) => i.id !== itemId));
      }
      showToast('Menu item deleted.', 'info');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const saveCategory = useCallback(
    async (category: Category) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).saveCategoryInFirestore(category);
        setCloudCategories((prev) => {
          const exists = prev.some((c) => c.id === category.id);
          const next = exists
            ? prev.map((c) => (c.id === category.id ? category : c))
            : [...prev, category];
          return next.sort((a, b) => a.sortOrder - b.sortOrder);
        });
      } else {
        setLocalCategories((prev) => {
          const exists = prev.some((c) => c.id === category.id);
          const next = exists
            ? prev.map((c) => (c.id === category.id ? category : c))
            : [...prev, category];
          return next.sort((a, b) => a.sortOrder - b.sortOrder);
        });
      }
      showToast(`Saved category ${category.name}.`, 'success');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).deleteCategoryInFirestore(categoryId);
        setCloudCategories((prev) => prev.filter((c) => c.id !== categoryId));
      } else {
        setLocalCategories((prev) => prev.filter((c) => c.id !== categoryId));
      }
      showToast('Category removed.', 'info');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const saveTable = useCallback(
    async (table: DiningTable) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).saveTableInFirestore(table);
        setCloudTables((prev) => {
          const exists = prev.some((t) => t.id === table.id);
          const next = exists
            ? prev.map((t) => (t.id === table.id ? table : t))
            : [...prev, table];
          return next.sort((a, b) => a.code.localeCompare(b.code));
        });
      } else {
        setLocalTables((prev) => {
          const exists = prev.some((t) => t.id === table.id);
          const next = exists
            ? prev.map((t) => (t.id === table.id ? table : t))
            : [...prev, table];
          return next.sort((a, b) => a.code.localeCompare(b.code));
        });
      }
      showToast(`Saved ${table.label}.`, 'success');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const deleteTable = useCallback(
    async (tableId: string) => {
      if (isLiveCloudActive && isOwner) {
        await (await loadCloud()).deleteTableInFirestore(tableId);
        setCloudTables((prev) => prev.filter((t) => t.id !== tableId));
      } else {
        setLocalTables((prev) => prev.filter((t) => t.id !== tableId));
      }
      showToast('Table removed.', 'info');
    },
    [isLiveCloudActive, isOwner, showToast],
  );

  const seedCloudDemoData = useCallback(async () => {
    if (!isOwner) {
      showToast('Sign in as the owner account to seed Cloud Firestore.', 'error');
      return;
    }
    setSeeding(true);
    try {
      const res = await (await loadCloud()).seedDemoDatasetInFirestore();
      await loadCatalog();
      setDemoPreviewMode(false);
      showToast(
        res.seededNow
          ? 'Demo menu, tables, reviews, and sample orders loaded into Cloud Firestore.'
          : 'Cloud Firestore already contains the demo dataset.',
        'success',
      );
    } catch {
      showToast('Could not seed Cloud Firestore. Check console rules logs.', 'error');
    } finally {
      setSeeding(false);
    }
  }, [isOwner, loadCatalog, setDemoPreviewMode, showToast]);

  const resetLocalDemoData = useCallback(() => {
    setLocalCategories(DEMO_CATEGORIES);
    setLocalMenuItems(DEMO_MENU_ITEMS);
    setLocalTables(DEMO_TABLES);
    setLocalOrders(buildDemoOrders());
    setActiveTrackedOrderId(null);
    showToast('Interactive demo data reset to fresh sample state.', 'info');
  }, [setActiveTrackedOrderId, showToast]);

  const value: ShaktiContextValue = {
    activeView,
    setActiveView,
    ownerSection,
    setOwnerSection,
    selectedTableCode,
    setSelectedTableCode,
    authReady,
    user,
    staffRole,
    isOwner,
    isStaff,
    isCloudSeeded,
    isLiveCloudActive,
    demoPreviewMode,
    setDemoPreviewMode,
    authError,
    signInWithGoogle,
    signOutUser,
    loadingCatalog,
    dataError,
    toast,
    showToast,
    clearToast,
    categories,
    menuItems,
    tables,
    reviews,
    orders,
    cart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    activeTrackedOrder,
    setActiveTrackedOrderId,
    placeOrder,
    soundEnabled,
    toggleSound,
    advanceOrderStatus,
    saveMenuItem,
    updateItemAvailability,
    deleteMenuItem,
    saveCategory,
    deleteCategory,
    saveTable,
    deleteTable,
    seedCloudDemoData,
    resetLocalDemoData,
    seeding,
  };

  return <ShaktiContext.Provider value={value}>{children}</ShaktiContext.Provider>;
}

export function useShakti(): ShaktiContextValue {
  const ctx = useContext(ShaktiContext);
  if (!ctx) throw new Error('useShakti must be used inside ShaktiProvider');
  return ctx;
}
