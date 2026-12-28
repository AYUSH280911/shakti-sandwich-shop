import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Minus, Phone, Plus, QrCode, ReceiptText, Search, ShoppingBag, Star } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { getISTHour } from '../lib/analytics';
import { SHOP, SHOP_PHOTOS, SIGNS, signForCategory, type SignId } from '../lib/menuData';
import { calculateCartTotals, formatINR } from '../lib/orders';
import { customerStatus } from '../lib/orderTracking';
import type { MenuItem, OrderStatus } from '../types';
import { NeonSign } from './NeonSign';
import { OrdersModal } from './OrdersModal';
import { SafeImage } from './SafeImage';

const loadCartDrawer = () => import('./CartDrawer').then((m) => ({ default: m.CartDrawer }));
const CartDrawer = lazy(loadCartDrawer);
const QrTablePickerModal = lazy(() =>
  import('./QrTablePickerModal').then((m) => ({ default: m.QrTablePickerModal })),
);

const COUNTER_PHOTOS = [
  { src: SHOP_PHOTOS.blackBurger, alt: 'Burger in a black sesame bun with onion rings and sauce' },
  { src: SHOP_PHOTOS.grilledSandwich, alt: 'Four grilled sandwich triangles filled with corn and cheese' },
  { src: SHOP_PHOTOS.subPeppers, alt: 'Open subs topped with cheese and red and yellow peppers' },
  { src: SHOP_PHOTOS.stuffedBun, alt: 'Stuffed bun broken open to show the paneer filling' },
  { src: SHOP_PHOTOS.tawaBurger, alt: 'Tawa-style burger coated in red masala' },
  { src: SHOP_PHOTOS.vegBurger, alt: 'Veg burger with lettuce, onion, tomato and cheese' },
];

interface Block {
  id: string;
  name: string;
  items: MenuItem[];
  photo: string;
}

export function CustomerView() {
  const {
    categories,
    menuItems,
    tables,
    selectedTableCode,
    cart,
    addToCart,
    updateCartQuantity,
    myOrders,
    setActiveTrackedOrderId,
    showToast,
    loadingCatalog,
    dataError,
  } = useShakti();

  const [sign, setSign] = useState<SignId>('sandwich');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);

  // Once opened, these stay mounted: the cart keeps a half-typed note, and both can animate out
  const [cartUsed, setCartUsed] = useState(false);
  if (cartOpen && !cartUsed) setCartUsed(true);
  const [tablePickerUsed, setTablePickerUsed] = useState(false);
  if (tablePickerOpen && !tablePickerUsed) setTablePickerUsed(true);

  // Fetch the cart quietly after the page has settled, so it opens at once
  useEffect(() => {
    const timer = window.setTimeout(() => void loadCartDrawer().catch(() => undefined), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const activeOrders = myOrders.filter((o) => o.status !== 'Completed');

  const openOrders = (id: string | null) => {
    setActiveTrackedOrderId(id);
    setOrdersOpen(true);
  };

  // Say when food is ready, even if the customer has gone back to the menu
  const lastStatus = useRef(new Map<string, OrderStatus>());
  useEffect(() => {
    for (const order of myOrders) {
      const before = lastStatus.current.get(order.id);
      if (before && before !== 'Ready' && order.status === 'Ready' && !ordersOpen) {
        showToast(`${customerStatus(order)}: ${order.orderCode}`, 'success');
      }
      lastStatus.current.set(order.id, order.status);
    }
  }, [myOrders, ordersOpen, showToast]);

  const matchedTable = tables.find((t) => t.code === selectedTableCode);
  const hour = getISTHour(new Date());
  const isOpen = hour >= SHOP.opensHour && hour < SHOP.closesHour;

  const query = searchQuery.trim().toLowerCase();

  const blocks = useMemo<Block[]>(
    () =>
      categories
        .filter((c) => c.isActive && (query !== '' || signForCategory(c.name) === sign))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => {
          const items = menuItems.filter(
            (item) =>
              item.categoryId === c.id &&
              item.availability !== 'unavailable' &&
              (query === '' ||
                `${item.name} ${item.description} ${item.categoryName}`.toLowerCase().includes(query)),
          );
          return { id: c.id, name: c.name, items, photo: items.find((i) => i.imageUrl)?.imageUrl ?? '' };
        })
        .filter((block) => block.items.length > 0),
    [categories, menuItems, query, sign],
  );

  const cartTotals = useMemo(
    () => calculateCartTotals(cart.map((c) => ({ price: c.menuItem.price, quantity: c.quantity }))),
    [cart],
  );

  const openSign = (id: SignId) => {
    setSign(id);
    setSearchQuery('');
    document.getElementById('menu')?.scrollIntoView();
  };

  const renderItem = (item: MenuItem, blockPhoto: string) => {
    const qty = cart.find((c) => c.menuItem.id === item.id)?.quantity ?? 0;
    const soldOut = item.availability === 'sold_out';

    return (
      <li
        key={item.id}
        className={`flex items-center gap-3 py-3 px-3 -mx-3 rounded-lg transition-colors duration-300 ${
          qty > 0 ? 'bg-saffron-100' : ''
        }`}
      >
        {item.imageUrl && item.imageUrl !== blockPhoto && (
          <SafeImage
            src={item.imageUrl}
            alt=""
            sizes="56px"
            className="w-14 h-14 rounded-lg object-cover shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <h4 className={`font-semibold leading-snug ${soldOut ? 'text-charcoal-500' : 'text-charcoal-900'}`}>
            {item.name}
            {!item.isVeg && <span className="ml-2 text-xs font-medium text-red-700">Non-veg</span>}
          </h4>
          {item.description && (
            <p className="text-sm text-charcoal-600 leading-snug mt-0.5">{item.description}</p>
          )}
          <p className="sm:hidden font-semibold text-charcoal-900 mt-1">{formatINR(item.price)}</p>
        </div>
        <span className="hidden sm:inline font-semibold text-charcoal-900 shrink-0">
          {formatINR(item.price)}
        </span>

        <div className="w-[7.75rem] shrink-0 flex justify-end">
          {soldOut ? (
            <span className="text-sm text-charcoal-500">Sold out</span>
          ) : qty > 0 ? (
            <div className="pop inline-flex items-center rounded-full bg-charcoal-900 text-white">
              <button
                type="button"
                onClick={() => updateCartQuantity(item.id, -1)}
                aria-label={`Remove one ${item.name}`}
                className="press w-11 h-11 flex items-center justify-center rounded-full cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span key={qty} className="bump w-6 text-center font-semibold">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => updateCartQuantity(item.id, 1)}
                aria-label={`Add one more ${item.name}`}
                className="press w-11 h-11 flex items-center justify-center rounded-full cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(item)}
              aria-label={`Add ${item.name} to cart`}
              className="press h-11 px-5 rounded-full border-2 border-charcoal-900 text-charcoal-900 text-sm font-semibold hover:bg-charcoal-900 hover:text-white transition-colors cursor-pointer"
            >
              Add
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="min-h-screen bg-cream-100 text-charcoal-900">
      <header className="relative md:sticky md:top-0 z-30 bg-wall-700 text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <a href="#top" className="font-display text-3xl leading-none pt-1.5">
            Shakti
          </a>
          <div className="flex items-center gap-1 sm:gap-6">
            <nav aria-label="Storefront navigation" className="hidden md:flex gap-6 text-sm font-medium">
              <a href="#menu" className="nav-link">
                Menu
              </a>
              <a href="#visit" className="nav-link">
                Find us
              </a>
            </nav>
            <button
              type="button"
              onClick={() => openOrders(null)}
              className="press inline-flex items-center gap-2 px-2 min-h-11 text-sm font-medium cursor-pointer"
            >
              <ReceiptText className="hidden sm:block w-4 h-4 shrink-0" />
              Orders
              {activeOrders.length > 0 && (
                <span className="min-w-5 h-5 px-1 rounded-full bg-flame text-charcoal-950 text-xs font-semibold inline-flex items-center justify-center">
                  {activeOrders.length}
                  <span className="sr-only"> on the way</span>
                </span>
              )}
            </button>
            <button type="button" onClick={() => setCartOpen(true)} className="btn-flame px-4">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span key={cartTotals.itemCount} className="bump">
                Cart ({cartTotals.itemCount})
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* The shop's wall: its four neon signs open the four parts of the menu */}
        <section className="wall text-white overflow-hidden">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 pb-10 lg:pt-12 lg:pb-14">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 lg:gap-12">
              <h1 className="font-display text-[clamp(2.75rem,8vw,6.5rem)] leading-[0.95]">
                Shakti The Sandwich Shop
              </h1>
              <div className="lg:max-w-xs shrink-0 text-wall-50">
                <p>
                  Pure veg, since {SHOP.since}. Devendra Nagar, Raipur.{' '}
                  {isOpen ? 'Open now until 11 PM.' : 'Closed now, open 11 AM to 11 PM.'}
                </p>
                <a
                  href={SHOP.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 min-h-11 font-medium text-white underline underline-offset-4"
                >
                  <Star className="w-4 h-4 fill-flame text-flame" />
                  {SHOP.googleRating} on Google, {SHOP.googleReviews} reviews
                </a>
              </div>
            </div>

            <ul className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-6 mt-6 lg:mt-10">
              {SIGNS.map(({ id, label }, i) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => openSign(id)}
                    className="sign-button group w-full flex flex-col items-center gap-1 rounded-2xl pb-3 cursor-pointer"
                    style={{ '--i': i } as React.CSSProperties}
                  >
                    <NeonSign name={id} className="w-28 sm:w-36 lg:w-48 neon-switch-on" />
                    <span className="font-medium text-lg group-hover:underline underline-offset-4">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The counter: the shop's own photos, all shot on black, run together into one surface */}
        <section aria-label="Food at Shakti" className="bg-black border-t-[10px] border-wood">
          <ul className="counter flex overflow-x-auto snap-x" tabIndex={0} aria-label="Food photos">
            {COUNTER_PHOTOS.map((p, i) => (
              <li key={p.src} className="snap-start shrink-0 w-[78vw] sm:w-[46vw] lg:w-[30vw]">
                <SafeImage
                  src={p.src}
                  alt={p.alt}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 78vw"
                  className="w-full aspect-[3/2] object-cover"
                />
              </li>
            ))}
          </ul>
        </section>

        <section id="menu" className="pb-20 scroll-mt-0 md:scroll-mt-16" aria-label="Menu">
          <div className="sticky top-0 md:top-16 z-20 bg-wall-700 text-white">
            <div
              role="tablist"
              aria-label="Parts of the menu"
              className="max-w-[1280px] mx-auto sm:px-6 grid grid-cols-4"
            >
              {SIGNS.map(({ id, label }) => {
                const active = query === '' && sign === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="menu-list"
                    onClick={() => openSign(id)}
                    className={`press flex flex-col sm:flex-row items-center justify-center gap-x-2 py-2 text-xs sm:text-base font-medium transition-colors duration-300 cursor-pointer ${
                      active ? 'text-white' : 'text-wall-200 hover:text-white'
                    }`}
                  >
                    <NeonSign name={id} lit={active} className="w-10 sm:w-12" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-8">
              <button
                type="button"
                onClick={() => setTablePickerOpen(true)}
                className="press inline-flex items-center gap-2 min-h-11 text-left font-medium cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-saffron-600 shrink-0" />
                {matchedTable ? `Ordering for ${matchedTable.label}` : 'Ordering takeaway'}
                <span className="text-saffron-600 underline underline-offset-4">Change</span>
              </button>

              {activeOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => openOrders(activeOrders.length === 1 ? activeOrders[0].id : null)}
                  className="btn-dark px-5"
                >
                  {activeOrders.length === 1
                    ? `Your order: ${customerStatus(activeOrders[0])}`
                    : `${activeOrders.length} orders on the way`}
                </button>
              )}

              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-charcoal-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search the whole menu"
                  aria-label="Search the whole menu"
                  className="w-full pl-11 pr-4 h-12 text-base rounded-full border-2 border-cream-300 bg-white placeholder:text-charcoal-500 focus:outline-none focus:border-saffron-500 transition-colors"
                />
              </div>
            </div>

            {dataError && <p className="mb-6 text-sm bg-cream-200 rounded-lg px-4 py-3">{dataError}</p>}

            {blocks.length > 0 ? (
              <div
                id="menu-list"
                key={query === '' ? sign : 'search'}
                className="lg:columns-2 lg:gap-16"
              >
                {blocks.map((block, i) => (
                  <section
                    key={block.id}
                    className="rise break-inside-avoid pb-12"
                    style={{ '--i': Math.min(i, 5) } as React.CSSProperties}
                  >
                    <div className="flex items-end justify-between gap-4 mb-3">
                      <h3 className="font-display text-4xl sm:text-5xl leading-[0.95] text-saffron-500 [text-wrap:balance]">
                        {block.name}
                      </h3>
                      {block.photo && (
                        <div className="blob-photo shrink-0 w-36 sm:w-48">
                          <SafeImage src={block.photo} alt={`${block.name} at Shakti`} sizes="192px" />
                        </div>
                      )}
                    </div>
                    <ul>{block.items.map((item) => renderItem(item, block.photo))}</ul>
                  </section>
                ))}
              </div>
            ) : loadingCatalog ? (
              <p role="status" className="py-16 text-center text-charcoal-600">
                Loading the menu
              </p>
            ) : (
              <div className="py-16 text-center">
                <p className="font-display text-3xl mb-2">Nothing matches “{searchQuery}”</p>
                <button type="button" onClick={() => setSearchQuery('')} className="btn-dark px-6 mt-3">
                  Show the menu
                </button>
              </div>
            )}
          </div>
        </section>

        <section id="visit" className="wall text-white md:scroll-mt-16">
          <div className="max-w-[1280px] mx-auto grid lg:grid-cols-12">
            <div className="lg:col-span-7 overflow-hidden">
              <SafeImage
                src={SHOP_PHOTOS.roomNeon}
                alt="Inside Shakti: a grey-green wall with four neon signs, a wooden counter and green stools"
                sizes="(min-width: 1024px) 750px, 100vw"
                className="reveal-photo w-full h-full min-h-72 max-h-[34rem] object-cover"
              />
            </div>
            <div className="lg:col-span-5 px-4 sm:px-6 lg:pl-14 py-12 flex flex-col justify-center">
              <h2 className="font-display text-5xl leading-none">Look for the neon burger</h2>
              <address className="not-italic mt-5 text-wall-50 max-w-sm">{SHOP.address}</address>
              <p className="mt-3 text-wall-50">Every day, 11 AM to 11 PM</p>
              <div className="flex flex-wrap gap-3 mt-7">
                <a href={SHOP.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-flame px-5">
                  <MapPin className="w-4 h-4" />
                  Get directions
                </a>
                <a href={SHOP.phoneHref} className="btn-wall px-5">
                  <Phone className="w-4 h-4" />
                  {SHOP.phone}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-wall-900 text-wall-100 text-sm pt-6 pb-24 md:pb-6">
        <p className="max-w-[1280px] mx-auto px-4 sm:px-6">
          Preview site. Prices are from the shop’s printed menu and may have changed. GST is added in the cart.
        </p>
      </footer>

      {cartTotals.itemCount > 0 && (
        <div className="no-print slide-up md:hidden fixed bottom-4 inset-x-4 z-30">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="press w-full h-14 px-6 rounded-full bg-flame text-charcoal-950 shadow-xl flex items-center justify-between font-semibold cursor-pointer"
          >
            <span key={cartTotals.itemCount} className="bump">
              {cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'item' : 'items'}
            </span>
            <span>View order, {formatINR(cartTotals.totalAmount)}</span>
          </button>
        </div>
      )}

      <Suspense fallback={null}>
        {cartUsed && (
          <CartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            onOrderPlaced={() => setOrdersOpen(true)}
            onChangeTable={() => setTablePickerOpen(true)}
          />
        )}
      </Suspense>
      <OrdersModal
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        onOpenCart={() => setCartOpen(true)}
      />
      <Suspense fallback={null}>
        {tablePickerUsed && (
          <QrTablePickerModal open={tablePickerOpen} onClose={() => setTablePickerOpen(false)} />
        )}
      </Suspense>
    </div>
  );
}
