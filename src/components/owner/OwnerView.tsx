import { lazy, Suspense } from 'react';
import {
  BarChart3,
  ClipboardList,
  Database,
  LogOut,
  QrCode,
  RotateCcw,
  UtensilsCrossed,
} from 'lucide-react';
import { useShakti } from '../../context/ShaktiContext';
import type { OwnerSection } from '../../types';
import { StaffAuthGate } from '../StaffAuthGate';

const AnalyticsPanel = lazy(() =>
  import('./AnalyticsPanel').then((m) => ({ default: m.AnalyticsPanel })),
);
const MenuManagerPanel = lazy(() =>
  import('./MenuManagerPanel').then((m) => ({ default: m.MenuManagerPanel })),
);
const OrdersLedgerPanel = lazy(() =>
  import('./OrdersLedgerPanel').then((m) => ({ default: m.OrdersLedgerPanel })),
);
const TablesQrPanel = lazy(() =>
  import('./TablesQrPanel').then((m) => ({ default: m.TablesQrPanel })),
);

const NAV_ITEMS: Array<{ id: OwnerSection; label: string; icon: typeof BarChart3 }> = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'menu', label: 'Menu & Categories', icon: UtensilsCrossed },
  { id: 'tables', label: 'QR Tables', icon: QrCode },
  { id: 'orders', label: 'Orders Ledger', icon: ClipboardList },
];

const SECTION_TITLES: Record<OwnerSection, { title: string; subtitle: string }> = {
  analytics: {
    title: 'Business Analytics',
    subtitle: 'Daily and monthly sales calculated strictly from stored orders (Asia/Kolkata IST).',
  },
  menu: {
    title: 'Menu Management',
    subtitle: 'Add, edit, price, categorize, upload photographs, and control stock availability.',
  },
  tables: {
    title: 'Dining Tables & QR Codes',
    subtitle: 'Generate unique print-ready QR codes linked directly to the customer ordering menu.',
  },
  orders: {
    title: 'Orders Ledger',
    subtitle: 'Inspect, search, export, and manage order lifecycle statuses.',
  },
};

export function OwnerView() {
  const {
    authReady,
    isOwner,
    demoPreviewMode,
    setDemoPreviewMode,
    isCloudSeeded,
    isLiveCloudActive,
    seedCloudDemoData,
    seeding,
    resetLocalDemoData,
    ownerSection,
    setOwnerSection,
    user,
    signOutUser,
  } = useShakti();

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-40px)] bg-cream-100 flex items-center justify-center text-sm text-charcoal-600">
        Verifying owner session...
      </div>
    );
  }

  if (!isOwner && !demoPreviewMode) {
    return (
      <StaffAuthGate
        areaLabel="Owner Dashboard"
        description="Business analytics, daily and monthly revenue graphs, menu management, and QR table configuration for Shakti."
      />
    );
  }

  const headerMeta = SECTION_TITLES[ownerSection];

  return (
    <div className="min-h-[calc(100vh-40px)] bg-cream-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print w-full lg:w-64 bg-charcoal-900 text-cream-100 shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-charcoal-800">
        <div className="px-6 py-5 border-b border-charcoal-800">
          <p className="font-display text-2xl font-semibold text-cream-50">Shakti</p>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Owner Console · Raipur</p>
        </div>

        <nav
          aria-label="Owner dashboard sections"
          className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = ownerSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setOwnerSection(id)}
                className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                  active
                    ? 'bg-saffron-500 text-white'
                    : 'text-cream-300 hover:bg-charcoal-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-charcoal-800 space-y-2.5">
          {isOwner && !isCloudSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void seedCloudDemoData()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Seed Demo Data to Cloud'}
            </button>
          )}

          {demoPreviewMode && !isOwner ? (
            <button
              type="button"
              onClick={resetLocalDemoData}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-charcoal-700 text-cream-300 text-xs font-medium hover:bg-charcoal-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Dataset
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-charcoal-700 text-cream-300 text-xs font-medium hover:bg-charcoal-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          )}
          {user?.email && (
            <p className="text-[11px] text-charcoal-400 truncate text-center font-mono">
              {user.email}
            </p>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-8">
        <div className="max-w-[1180px] mx-auto space-y-6">
          <header className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-saffron-600 font-medium mb-1">
                {isLiveCloudActive
                  ? 'Live Cloud Firestore · Verified Owner'
                  : 'Interactive Demo Mode · Clearly Labeled DEMO Data'}
              </p>
              <h1 className="font-display text-3xl font-semibold text-charcoal-900">
                {headerMeta.title}
              </h1>
              <p className="text-sm text-charcoal-500 mt-1">{headerMeta.subtitle}</p>
            </div>

            {isOwner && !isCloudSeeded && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void seedCloudDemoData()}
                className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-saffron-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Seeding...' : 'Seed Demo Data'}
              </button>
            )}

            {demoPreviewMode && isOwner && (
              <button
                type="button"
                onClick={() => setDemoPreviewMode(false)}
                className="px-3.5 py-2 rounded-lg bg-charcoal-900 text-cream-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Switch to Live Firestore
              </button>
            )}
          </header>

          {isOwner && !isCloudSeeded && (
            <div className="no-print bg-saffron-50 border border-saffron-100 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-charcoal-800">
                <span className="font-semibold">Cloud Firestore is empty.</span> Load the clearly
                labeled Shakti demo menu, 8 QR tables, reviews, and sample order history to power
                live cross-device sync.
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void seedCloudDemoData()}
                className="px-4 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seeding ? 'Loading...' : 'Load Demo Dataset'}
              </button>
            </div>
          )}

          <Suspense
            fallback={
              <p role="status" className="py-16 text-center text-sm text-charcoal-600">
                Loading...
              </p>
            }
          >
            {ownerSection === 'analytics' && <AnalyticsPanel />}
            {ownerSection === 'menu' && <MenuManagerPanel />}
            {ownerSection === 'tables' && <TablesQrPanel />}
            {ownerSection === 'orders' && <OrdersLedgerPanel />}
          </Suspense>
        </div>
      </main>
    </div>
  );
}
