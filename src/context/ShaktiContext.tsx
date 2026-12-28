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
import { isCloudConfigured, loadAuth, loadCloud, loadedAuth } from '../lib/cloud';
import { calculateCartTotals, canTransitionOrderStatus, generateOrderCode } from '../lib/orders';
import {
  advancePreviewOrder,
  isSampleOrder,
  isStaffScreenOpen,
  mergeOrders,
  type StaffScreenMark,
} from '../lib/orderTracking';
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
  // v3: earlier versions saved a copy of the menu on every visit, which hid later price changes
  demoMenu: 'shakti_demo_menu_v3',
  demoCategories: 'shakti_demo_categories_v3',
  demoTables: 'shakti_demo_tables_v3',
  cloudOrders: 'shakti_my_cloud_orders_v1',
  staffScreen: 'shakti_staff_screen_v1',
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

/** Saves demo edits, and saves nothing while the menu is untouched, so site updates reach everyone. */
function writeIfEdited<T>(key: string, value: T, original: T): void {
  if (value !== original) {
    writeStorage(key, value);
    return;
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is nothing saved to remove
  }
}

/** Orders placed in this browser are kept; the sample ones are rebuilt each day so "today" stays today. */
function loadLocalOrders(): Order[] {
  const saved = readStorage<Order[] | null>(LS_KEYS.demoOrders, null);
  const list = Array.isArray(saved) ? saved.filter((o) => o?.id && Array.isArray(o.items)) : [];
  const today = getISTDateKey();
  if (list.some((o) => isSampleOrder(o) && o.dateKeyIST === today)) return list;
  const fresh = mergeOrders(list.filter((o) => !isSampleOrder(o)), buildDemoOrders());
  writeStorage(LS_KEYS.demoOrders, fresh);
  return fresh;
}

const loadCloudOrders = (): Order[] => {
  const saved = readStorage<Order[] | null>(LS_KEYS.cloudOrders, null);
  return Array.isArray(saved) ? saved.filter((o) => o?.id && Array.isArray(o.items)) : [];
};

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
  /** Every order placed in this browser, newest first */
  myOrders: Order[];
  activeTrackedOrder: Order | null;
  setActiveTrackedOrderId: (id: string | null) => void;
  /** A kitchen or owner screen is open in this browser, so preview orders wait for it */
  staffScreenOpen: boolean;
  trackingOffline: boolean;
  /** Puts a past order back in the cart, and names anything that is no longer sold */
  reorder: (order: Order) => { added: number; missing: string[] };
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
  const [localOrders, setLocalOrders] = useState<Order[]>(loadLocalOrders);
  const localOrdersRef = useRef(localOrders);

  /** Always starts from what is saved now, so two open tabs never overwrite each other's orders. */
  const changeLocalOrders = useCallback((change: (orders: Order[]) => Order[]) => {
    const next = change(readStorage<Order[]>(LS_KEYS.demoOrders, localOrdersRef.current));
    writeStorage(LS_KEYS.demoOrders, next);
    localOrdersRef.current = next;
    setLocalOrders(next);
  }, []);

  const [savedCart, setCart] = useState<CartItem[]>(readCart);
  const [activeTrackedOrderId, setActiveTrackedOrderIdState] = useState<string | null>(() =>
    readStorage<string | null>(LS_KEYS.activeOrderId, null),
  );
  const [myCloudOrders, setMyCloudOrders] = useState<Order[]>(loadCloudOrders);
  const [trackingOffline, setTrackingOffline] = useState(false);
  const [staffScreenOpen, setStaffScreenOpen] = useState(false);

  const saveMyCloudOrder = useCallback((order: Order) => {
    const next = [order, ...loadCloudOrders().filter((o) => o.id !== order.id)]
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, 30);
    writeStorage(LS_KEYS.cloudOrders, next);
    setMyCloudOrders(next);
  }, []);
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
      url.searchParams.delete('section');
    } else {
      url.searchParams.set('view', view);
    }
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openOwnerSection = useCallback((section: OwnerSection) => {
    setOwnerSection(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState({}, '', url.toString());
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
  }, []);

  // Auth listener
  useEffect(() => {
    if (!isCloudConfigured) {
      setAuthReady(true);
      return;
    }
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
    if (!isCloudConfigured) {
      setLoadingCatalog(false);
      return;
    }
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
      setDataError('The latest menu could not be loaded, so prices below may be out of date.');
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

  // Follow every unfinished order this customer sent to the live kitchen, not only the last one
  const openCloudOrderIds = myCloudOrders
    .filter((o) => o.status !== 'Completed')
    .map((o) => o.id)
    .join(' ');
  useEffect(() => {
    if (!openCloudOrderIds || !isCloudSeeded) return;
    let cancelled = false;
    const unsubs: Array<() => void> = [];
    const onError = () => {
      if (!cancelled) setTrackingOffline(true);
    };
    loadCloud()
      .then((cloud) => {
        if (cancelled) return;
        for (const id of openCloudOrderIds.split(' ')) {
          unsubs.push(
            cloud.subscribeToSingleOrder(
              id,
              (order) => {
                if (cancelled || !order) return;
                setTrackingOffline(false);
                saveMyCloudOrder(order);
              },
              onError,
            ),
          );
        }
      })
      .catch(onError);
    return () => {
      cancelled = true;
      unsubs.forEach((stop) => stop());
    };
  }, [openCloudOrderIds, isCloudSeeded, saveMyCloudOrder]);

  // Another tab may be the kitchen, the owner or a second customer: take over what it saved.
  // Phones freeze hidden tabs and drop the event, so check again whenever this one is shown.
  useEffect(() => {
    const pull = (key: string | null) => {
      const wants = (k: string) => key === null || key === k;
      if (wants(LS_KEYS.demoOrders)) {
        const next = readStorage<Order[]>(LS_KEYS.demoOrders, localOrdersRef.current);
        if (JSON.stringify(next) !== JSON.stringify(localOrdersRef.current)) {
          localOrdersRef.current = next;
          setLocalOrders(next);
        }
      }
      if (wants(LS_KEYS.cloudOrders)) setMyCloudOrders(loadCloudOrders());
      if (wants(LS_KEYS.demoMenu)) setLocalMenuItems(readStorage(LS_KEYS.demoMenu, DEMO_MENU_ITEMS));
      if (wants(LS_KEYS.demoCategories)) {
        setLocalCategories(readStorage(LS_KEYS.demoCategories, DEMO_CATEGORIES));
      }
      if (wants(LS_KEYS.demoTables)) setLocalTables(readStorage(LS_KEYS.demoTables, DEMO_TABLES));
      if (wants(LS_KEYS.demoPreview)) setDemoPreviewModeState(readStorage(LS_KEYS.demoPreview, false));
    };
    const onStorage = (e: StorageEvent) => pull(e.key);
    const onShown = () => {
      if (document.visibilityState === 'visible') pull(null);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onShown);
    document.addEventListener('visibilitychange', onShown);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onShown);
      document.removeEventListener('visibilitychange', onShown);
    };
  }, []);

  // While a demo staff screen is open, it decides when an order moves on
  const showsDemoStaffScreen = activeView !== 'customer' && demoPreviewMode;
  useEffect(() => {
    if (!showsDemoStaffScreen) return;
    const mark = (open: boolean) =>
      writeStorage(LS_KEYS.staffScreen, { open, at: Date.now() } satisfies StaffScreenMark);
    const beat = () => mark(true);
    const leave = () => mark(false);
    beat();
    const timer = window.setInterval(beat, 5000);
    window.addEventListener('pagehide', leave);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [showsDemoStaffScreen]);

  // Otherwise preview orders move on by the clock, because no real kitchen will ever touch them
  const hasOpenPreviewOrder = localOrders.some((o) => !isSampleOrder(o) && o.status !== 'Completed');
  useEffect(() => {
    if (!hasOpenPreviewOrder) return;
    const tick = () => {
      const now = Date.now();
      const mark = readStorage<StaffScreenMark | null>(LS_KEYS.staffScreen, null);
      const staffed = isStaffScreenOpen(mark, now);
      setStaffScreenOpen(staffed);
      if (staffed) return;
      const move = (o: Order) => (isSampleOrder(o) ? o : advancePreviewOrder(o, now, mark?.at));
      if (localOrdersRef.current.some((o) => move(o) !== o)) {
        changeLocalOrders((prev) => prev.map(move));
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [hasOpenPreviewOrder, changeLocalOrders]);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(savedCart));
    } catch {
      // Private browsing or full storage: the cart still works until the page is closed
    }
  }, [savedCart]);

  // Persist local demo preview state
  useEffect(() => {
    writeIfEdited(LS_KEYS.demoMenu, localMenuItems, DEMO_MENU_ITEMS);
  }, [localMenuItems]);
  useEffect(() => {
    writeIfEdited(LS_KEYS.demoCategories, localCategories, DEMO_CATEGORIES);
  }, [localCategories]);
  useEffect(() => {
    writeIfEdited(LS_KEYS.demoTables, localTables, DEMO_TABLES);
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
        menuItem: menuItems.find((m) => m.id === c.menuItem.id) ?? {
          ...c.menuItem,
          availability: 'unavailable' as const,
        },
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

  const myOrders = useMemo(
    () => mergeOrders(localOrders.filter((o) => !isSampleOrder(o)), myCloudOrders),
    [localOrders, myCloudOrders],
  );
  const activeTrackedOrder = myOrders.find((o) => o.id === activeTrackedOrderId) ?? null;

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

  const reorder = useCallback(
    (order: Order) => {
      const missing: string[] = [];
      const wanted: CartItem[] = [];
      for (const line of order.items) {
        const menuItem = menuItems.find((m) => m.id === line.itemId);
        if (menuItem?.availability === 'available') wanted.push({ menuItem, quantity: line.quantity });
        else missing.push(line.name);
      }
      setCart((prev) => {
        const next = [...prev];
        for (const line of wanted) {
          const i = next.findIndex((c) => c.menuItem.id === line.menuItem.id);
          if (i < 0) next.push(line);
          else next[i] = { ...next[i], quantity: Math.min(50, next[i].quantity + line.quantity) };
        }
        return next;
      });
      return { added: wanted.length, missing };
    },
    [menuItems],
  );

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
          isDemo: false,
        });
        saveMyCloudOrder(created);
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
        changeLocalOrders((prev) => [created, ...prev]);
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
      saveMyCloudOrder,
      changeLocalOrders,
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
        changeLocalOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus, updatedAtMs: nowMs } : o)),
        );
      }
      showToast(`Order ${target.orderCode} marked ${nextStatus}.`, 'success');
    },
    [orders, isLiveCloudActive, changeLocalOrders, showToast],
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
      try {
        await saveMenuItem({ ...found, availability });
      } catch {
        showToast(`${found.name} was not updated. Try again.`, 'error');
      }
    },
    [menuItems, saveMenuItem, showToast],
  );

  const deleteMenuItem = useCallback(
    async (itemId: string) => {
      if (isLiveCloudActive && isOwner) {
        try {
          await (await loadCloud()).deleteMenuItemInFirestore(itemId);
        } catch {
          showToast('The item was not deleted. Try again.', 'error');
          return;
        }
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
        try {
          await (await loadCloud()).deleteCategoryInFirestore(categoryId);
        } catch {
          showToast('The category was not deleted. Try again.', 'error');
          return;
        }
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
        try {
          await (await loadCloud()).deleteTableInFirestore(tableId);
        } catch {
          showToast('The table was not deleted. Try again.', 'error');
          return;
        }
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
    changeLocalOrders(() => buildDemoOrders());
    setActiveTrackedOrderId(null);
    showToast('Interactive demo data reset to fresh sample state.', 'info');
  }, [changeLocalOrders, setActiveTrackedOrderId, showToast]);

  const value: ShaktiContextValue = {
    activeView,
    setActiveView,
    ownerSection,
    setOwnerSection: openOwnerSection,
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
    myOrders,
    activeTrackedOrder,
    setActiveTrackedOrderId,
    staffScreenOpen,
    trackingOffline,
    reorder,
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
