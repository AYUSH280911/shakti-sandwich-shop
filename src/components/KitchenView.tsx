import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  LogOut,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { formatISTTime } from '../lib/analytics';
import { formatINR, NEXT_ORDER_STATUS, ORDER_ACTION_LABEL } from '../lib/orders';
import { playKitchenOrderChime } from '../lib/sound';
import type { Order, OrderStatus } from '../types';
import { StaffAuthGate } from './StaffAuthGate';

const STATUS_STYLE: Record<OrderStatus, string> = {
  New: 'bg-saffron-500/20 text-saffron-100 border-saffron-500/60',
  Accepted: 'bg-amber-500/20 text-amber-100 border-amber-500/50',
  Preparing: 'bg-sky-500/20 text-sky-100 border-sky-500/50',
  Ready: 'bg-emerald-500/20 text-emerald-100 border-emerald-500/50',
  Completed: 'bg-charcoal-700 text-cream-300 border-charcoal-600',
};

export function KitchenView() {
  const {
    authReady,
    isStaff,
    demoPreviewMode,
    setDemoPreviewMode,
    isLiveCloudActive,
    user,
    signOutUser,
    orders,
    advanceOrderStatus,
    soundEnabled,
    toggleSound,
    resetLocalDemoData,
  } = useShakti();

  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [busyId, setBusyId] = useState<string | null>(null);

  const statusPriority: Record<OrderStatus, number> = {
    New: 0,
    Accepted: 1,
    Preparing: 2,
    Ready: 3,
    Completed: 4,
  };

  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Completed')
        .filter((o) => (statusFilter === 'All' ? true : o.status === statusFilter))
        .sort(
          (a, b) =>
            statusPriority[a.status] - statusPriority[b.status] || a.createdAtMs - b.createdAtMs,
        ),
    [orders, statusFilter],
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'Completed').slice(0, 40),
    [orders],
  );

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-40px)] bg-charcoal-950 text-cream-200 flex items-center justify-center text-sm">
        Checking access...
      </div>
    );
  }

  if (!isStaff && !demoPreviewMode) {
    return (
      <StaffAuthGate
        areaLabel="Kitchen Display System"
        description="Real-time order tickets, sound alerts, and preparation status controls for Shakti kitchen staff."
      />
    );
  }

  const handleAdvance = async (order: Order) => {
    const next = NEXT_ORDER_STATUS[order.status];
    if (!next) return;
    setBusyId(order.id);
    try {
      await advanceOrderStatus(order.id, next);
    } finally {
      setBusyId(null);
    }
  };

  const counts = {
    New: orders.filter((o) => o.status === 'New').length,
    Accepted: orders.filter((o) => o.status === 'Accepted').length,
    Preparing: orders.filter((o) => o.status === 'Preparing').length,
    Ready: orders.filter((o) => o.status === 'Ready').length,
    Completed: orders.filter((o) => o.status === 'Completed').length,
  };

  return (
    <div className="min-h-[calc(100vh-40px)] bg-charcoal-950 text-cream-100">
      {/* KDS Header */}
      <header className="border-b border-charcoal-800 bg-charcoal-900">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-cream-50">
              Kitchen Display
            </h1>
            <p className="text-xs text-charcoal-400 mt-1">
              {isLiveCloudActive
                ? 'Live Cloud Firestore real-time queue'
                : 'Interactive demo queue · Changes sync with Storefront & Owner Dashboard'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                soundEnabled
                  ? 'bg-charcoal-800 border-saffron-500/70 text-cream-50'
                  : 'bg-charcoal-900 border-charcoal-700 text-charcoal-400'
              }`}
            >
              {soundEnabled ? <Bell className="w-3.5 h-3.5 text-saffron-500" /> : <BellOff className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Sound Alert On' : 'Sound Muted'}
            </button>

            <button
              type="button"
              onClick={playKitchenOrderChime}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-charcoal-700 text-cream-200 text-xs font-medium hover:bg-charcoal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Chime
            </button>

            {demoPreviewMode && !isStaff ? (
              <button
                type="button"
                onClick={resetLocalDemoData}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-charcoal-700 text-cream-300 text-xs font-medium hover:bg-charcoal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-charcoal-700 text-cream-300 text-xs font-medium hover:bg-charcoal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out{user?.email ? ` (${user.email.split('@')[0]})` : ''}
              </button>
            )}

            {demoPreviewMode && isStaff && (
              <button
                type="button"
                onClick={() => setDemoPreviewMode(false)}
                className="px-3 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Switch to Live DB
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Summary counts + tab switch */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-lg bg-charcoal-900 border border-charcoal-800 self-start">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'active'
                  ? 'bg-cream-50 text-charcoal-900'
                  : 'text-cream-300 hover:text-white'
              }`}
            >
              Active Queue ({counts.New + counts.Accepted + counts.Preparing + counts.Ready})
            </button>
            <button
              type="button"
              onClick={() => setTab('completed')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'completed'
                  ? 'bg-cream-50 text-charcoal-900'
                  : 'text-cream-300 hover:text-white'
              }`}
            >
              Completed History ({counts.Completed})
            </button>
          </div>

          {tab === 'active' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', 'New', 'Accepted', 'Preparing', 'Ready'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === s
                      ? 'bg-saffron-500 text-white'
                      : 'bg-charcoal-900 text-cream-300 border border-charcoal-800 hover:bg-charcoal-800'
                  }`}
                >
                  {s}
                  {s !== 'All' && (
                    <span className="ml-1.5 font-mono tabular-nums opacity-80">{counts[s]}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === 'active' ? (
          activeOrders.length === 0 ? (
            <div className="py-20 text-center rounded-xl border border-dashed border-charcoal-700 bg-charcoal-900/50">
              <CheckCircle2 className="w-10 h-10 text-charcoal-500 mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-cream-100 mb-1">All caught up</h2>
              <p className="text-sm text-charcoal-400">
                Incoming table QR orders appear here instantly with a sound alert.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {activeOrders.map((order) => {
                const actionLabel = ORDER_ACTION_LABEL[order.status];
                const isBusy = busyId === order.id;

                return (
                  <article
                    key={order.id}
                    className={`rounded-xl border flex flex-col overflow-hidden bg-charcoal-900 ${
                      order.status === 'New' ? 'border-saffron-500' : 'border-charcoal-700'
                    }`}
                  >
                    <div className="px-5 py-4 border-b border-charcoal-800 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-lg font-semibold text-cream-50 tabular-nums">
                            {order.orderCode}
                          </span>
                          {order.isDemo && (
                            <span className="text-[11px] font-medium text-charcoal-400">Demo</span>
                          )}
                        </div>
                        <p className="text-xs text-cream-300 mt-0.5">
                          {order.tableLabel}
                          {order.customerName ? ` · ${order.customerName}` : ''}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2.5 py-1 rounded text-xs font-semibold border ${STATUS_STYLE[order.status]}`}
                        >
                          {order.status}
                        </span>
                        <p className="text-[11px] text-charcoal-400 mt-1.5 flex items-center justify-end gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatISTTime(order.createdAtMs)}
                        </p>
                      </div>
                    </div>

                    <div className="p-5 flex-1 space-y-4">
                      <ul className="space-y-2.5">
                        {order.items.map((item) => (
                          <li key={item.itemId} className="flex items-baseline justify-between gap-3">
                            <span className="text-base text-cream-100 leading-snug">
                              <span className="font-mono font-semibold text-saffron-500 mr-2 tabular-nums">
                                {item.quantity}×
                              </span>
                              {item.name}
                            </span>
                            <span className="text-xs text-charcoal-400 shrink-0">
                              {item.categoryName}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.specialInstructions && (
                        <div className="rounded-lg bg-charcoal-800 border border-charcoal-700 px-3.5 py-2.5 text-sm text-amber-100">
                          <span className="text-[11px] uppercase tracking-wider text-amber-300 block mb-0.5 font-medium">
                            Kitchen Note
                          </span>
                          {order.specialInstructions}
                        </div>
                      )}
                    </div>

                    <div className="px-5 py-4 bg-charcoal-950/60 border-t border-charcoal-800 flex items-center justify-between gap-3">
                      <span className="font-mono text-sm text-cream-300 tabular-nums">
                        {formatINR(order.totalAmount)}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAdvance(order)}
                        className="px-4 py-2.5 rounded-lg bg-saffron-500 text-white text-sm font-semibold hover:bg-saffron-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isBusy ? 'Updating...' : actionLabel}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <div className="bg-charcoal-900 border border-charcoal-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-charcoal-800 text-xs text-charcoal-400">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Order ID</th>
                  <th className="py-3.5 px-5 font-medium">Table</th>
                  <th className="py-3.5 px-5 font-medium">Items</th>
                  <th className="py-3.5 px-5 font-medium">Time (IST)</th>
                  <th className="py-3.5 px-5 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800">
                {completedOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-charcoal-800/40">
                    <td className="py-3 px-5 font-mono text-cream-50 tabular-nums whitespace-nowrap">
                      {ord.orderCode}
                    </td>
                    <td className="py-3 px-5 text-cream-200 whitespace-nowrap">{ord.tableLabel}</td>
                    <td className="py-3 px-5 text-cream-300 max-w-md truncate">
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="py-3 px-5 text-charcoal-400 font-mono text-xs tabular-nums whitespace-nowrap">
                      {ord.dateKeyIST} · {formatISTTime(ord.createdAtMs)}
                    </td>
                    <td className="py-3 px-5 font-mono text-cream-100 tabular-nums text-right whitespace-nowrap">
                      {formatINR(ord.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
