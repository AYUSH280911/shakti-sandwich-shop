import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Download } from 'lucide-react';
import { useShakti } from '../../context/ShaktiContext';
import {
  computeAnalytics,
  computeMonthlyComparison,
  filterOrdersByDateRange,
  generateOrdersCsv,
  getDateRangeForPreset,
  getISTDateKey,
} from '../../lib/analytics';
import { formatINR } from '../../lib/orders';
import type { DateRangePreset } from '../../types';

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'previous_month', label: 'Previous month' },
  { id: 'custom', label: 'Custom range' },
];

export function AnalyticsPanel() {
  const { orders, showToast } = useShakti();
  const [preset, setPreset] = useState<DateRangePreset>('today');
  const todayKey = useMemo(() => getISTDateKey(), []);
  const [customStart, setCustomStart] = useState(todayKey);
  const [customEnd, setCustomEnd] = useState(todayKey);

  const activeRange = useMemo(
    () =>
      getDateRangeForPreset(preset, new Date(), {
        startDateKey: customStart,
        endDateKey: customEnd,
      }),
    [preset, customStart, customEnd],
  );

  const filteredOrders = useMemo(
    () => filterOrdersByDateRange(orders, activeRange),
    [orders, activeRange],
  );
  const metrics = useMemo(() => computeAnalytics(orders, activeRange), [orders, activeRange]);
  const monthly = useMemo(() => computeMonthlyComparison(orders), [orders]);

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      showToast('No orders in the selected date range to export.', 'info');
      return;
    }
    const csv = generateOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shakti-orders-${activeRange.startDateKey}-to-${activeRange.endDateKey}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredOrders.length} orders to CSV.`, 'success');
  };

  return (
    <div className="space-y-8">
      {/* Filters & Export */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-6 border-b border-cream-300">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preset === p.id
                  ? 'bg-charcoal-900 text-cream-50'
                  : 'bg-white border border-cream-300 text-charcoal-700 hover:bg-cream-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="custom-start" className="sr-only">
                Start date
              </label>
              <input
                id="custom-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-cream-300 bg-white text-charcoal-900 font-mono"
              />
              <span className="text-charcoal-400">to</span>
              <label htmlFor="custom-end" className="sr-only">
                End date
              </label>
              <input
                id="custom-end"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-cream-300 bg-white text-charcoal-900 font-mono"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 5 Overview KPI Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-cream-300 rounded-xl p-5">
          <p className="text-xs text-charcoal-500 mb-2">
            {preset === 'today' ? "Today's Revenue" : 'Range Revenue'}
          </p>
          <p className="font-mono text-2xl font-semibold text-charcoal-900 tabular-nums">
            {formatINR(metrics.totalRevenue)}
          </p>
          <p className="text-[11px] text-charcoal-400 mt-1.5 font-mono">
            {activeRange.startDateKey === activeRange.endDateKey
              ? `${activeRange.startDateKey} · IST`
              : `${activeRange.startDateKey} → ${activeRange.endDateKey}`}
          </p>
        </div>

        <div className="bg-white border border-cream-300 rounded-xl p-5">
          <p className="text-xs text-charcoal-500 mb-2">Total Orders</p>
          <p className="font-mono text-2xl font-semibold text-charcoal-900 tabular-nums">
            {metrics.totalOrders}
          </p>
          <p className="text-[11px] text-charcoal-400 mt-1.5">Computed from stored orders</p>
        </div>

        <div className="bg-white border border-cream-300 rounded-xl p-5">
          <p className="text-xs text-charcoal-500 mb-2">Average Order Value</p>
          <p className="font-mono text-2xl font-semibold text-charcoal-900 tabular-nums">
            {formatINR(metrics.averageOrderValue)}
          </p>
          <p className="text-[11px] text-charcoal-400 mt-1.5">Includes 5% GST</p>
        </div>

        <div className="bg-white border border-cream-300 rounded-xl p-5">
          <p className="text-xs text-charcoal-500 mb-2">Pending Orders</p>
          <p className="font-mono text-2xl font-semibold text-saffron-600 tabular-nums">
            {metrics.pendingOrders}
          </p>
          <p className="text-[11px] text-charcoal-400 mt-1.5">Active kitchen queue</p>
        </div>

        <div className="bg-white border border-cream-300 rounded-xl p-5 col-span-2 md:col-span-1">
          <p className="text-xs text-charcoal-500 mb-2">Completed Orders</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {metrics.completedOrders}
          </p>
          <p className="text-[11px] text-charcoal-400 mt-1.5">Served and closed</p>
        </div>
      </section>

      {/* Best & Least Seller strip */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-cream-50 border border-cream-300 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-charcoal-500 mb-1">Best-Selling Product</p>
            <p className="text-base font-semibold text-charcoal-900">
              {metrics.bestSeller ? metrics.bestSeller.name : 'No sales in range'}
            </p>
            {metrics.bestSeller && (
              <p className="text-xs text-charcoal-500 mt-0.5 font-mono tabular-nums">
                {metrics.bestSeller.quantitySold}{' '}
                {metrics.bestSeller.quantitySold === 1 ? 'unit' : 'units'} ·{' '}
                {formatINR(metrics.bestSeller.revenue)}
              </p>
            )}
          </div>
          <span className="text-xs font-medium text-emerald-700 shrink-0">Top performer</span>
        </div>

        <div className="bg-cream-50 border border-cream-300 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-charcoal-500 mb-1">Least-Selling Product</p>
            <p className="text-base font-semibold text-charcoal-900">
              {metrics.leastSeller ? metrics.leastSeller.name : 'No sales in range'}
            </p>
            {metrics.leastSeller && (
              <p className="text-xs text-charcoal-500 mt-0.5 font-mono tabular-nums">
                {metrics.leastSeller.quantitySold}{' '}
                {metrics.leastSeller.quantitySold === 1 ? 'unit' : 'units'} ·{' '}
                {formatINR(metrics.leastSeller.revenue)}
              </p>
            )}
          </div>
          <span className="text-xs font-medium text-charcoal-500 shrink-0">Watchlist</span>
        </div>
      </div>

      {/* Charts Row: Hourly Trend + Monthly Daily Sales */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-cream-300 rounded-xl p-6">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 className="text-base font-semibold text-charcoal-900">Hourly Order Trends</h3>
              <p className="text-xs text-charcoal-500 mt-0.5">
                Orders bucketed by hour in Asia/Kolkata (IST)
              </p>
            </div>
            <span className="font-mono text-xs text-charcoal-500 tabular-nums">
              {metrics.totalOrders} orders
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.hourlyTrend} margin={{ top: 4, right: 8, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd6d2" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5e6b67' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5e6b67' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1a1918',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#f8faf9',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) =>
                    name === 'revenue' ? [formatINR(Number(value)), 'Revenue'] : [String(value), 'Orders']
                  }
                />
                <Bar dataKey="orders" fill="#c4500d" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-cream-300 rounded-xl p-6">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 className="text-base font-semibold text-charcoal-900">
                Monthly Daily Sales Graph
              </h3>
              <p className="text-xs text-charcoal-500 mt-0.5">
                Revenue per day for the current month (IST)
              </p>
            </div>
            <span className="font-mono text-xs text-charcoal-500 tabular-nums">
              {formatINR(monthly.currentMonthRevenue)}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly.dailySeries} margin={{ top: 4, right: 8, left: -8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd6d2" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#5e6b67' }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5e6b67' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1a1918',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#f8faf9',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [formatINR(Number(value)), 'Sales']}
                />
                <Bar dataKey="revenue" fill="#252321" radius={[3, 3, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Monthly Performance Summary vs Previous Month */}
      <section className="bg-white border border-cream-300 rounded-xl p-6">
        <h3 className="text-base font-semibold text-charcoal-900 mb-1">
          Monthly Performance &amp; Previous Month Comparison
        </h3>
        <p className="text-xs text-charcoal-500 mb-5">
          All figures aggregated strictly from stored order records
        </p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-cream-200">
          <div>
            <p className="text-xs text-charcoal-500 mb-1">This Month Revenue</p>
            <p className="font-mono text-xl font-semibold text-charcoal-900 tabular-nums">
              {formatINR(monthly.currentMonthRevenue)}
            </p>
            {monthly.revenueDeltaPct !== null && (
              <p
                className={`text-xs mt-1 inline-flex items-center gap-0.5 font-mono tabular-nums ${
                  monthly.revenueDeltaPct >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {monthly.revenueDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {Math.abs(monthly.revenueDeltaPct)}% vs prev month
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-charcoal-500 mb-1">This Month Orders</p>
            <p className="font-mono text-xl font-semibold text-charcoal-900 tabular-nums">
              {monthly.currentMonthOrders}
            </p>
            {monthly.ordersDeltaPct !== null && (
              <p
                className={`text-xs mt-1 inline-flex items-center gap-0.5 font-mono tabular-nums ${
                  monthly.ordersDeltaPct >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {monthly.ordersDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {Math.abs(monthly.ordersDeltaPct)}% vs prev month
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-charcoal-500 mb-1">Avg Daily Revenue</p>
            <p className="font-mono text-xl font-semibold text-charcoal-900 tabular-nums">
              {formatINR(monthly.averageDailyRevenue)}
            </p>
            <p className="text-xs text-charcoal-400 mt-1 tabular-nums">
              Across {monthly.elapsedDays} days elapsed
            </p>
          </div>
          <div>
            <p className="text-xs text-charcoal-500 mb-1">Previous Month Total</p>
            <p className="font-mono text-xl font-semibold text-charcoal-900 tabular-nums">
              {formatINR(monthly.previousMonthRevenue)}
            </p>
            <p className="text-xs text-charcoal-400 mt-1 tabular-nums">
              {monthly.previousMonthOrders} completed orders
            </p>
          </div>
        </div>
      </section>

      {/* Product-wise Revenue Breakdown Table */}
      <section className="bg-white border border-cream-300 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-charcoal-900">Product-Wise Revenue</h3>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Item-level sales performance for the active date filter
            </p>
          </div>
          <span className="text-xs text-charcoal-500 font-mono tabular-nums">
            {metrics.productBreakdown.length} SKUs sold
          </span>
        </div>

        {metrics.productBreakdown.length === 0 ? (
          <div className="p-10 text-center text-sm text-charcoal-500">
            No orders recorded for this date range yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-50 border-b border-cream-200 text-xs text-charcoal-500">
                <tr>
                  <th className="py-3 px-6 font-medium">Product</th>
                  <th className="py-3 px-6 font-medium">Category</th>
                  <th className="py-3 px-6 font-medium text-right">Units Sold</th>
                  <th className="py-3 px-6 font-medium text-right">Orders</th>
                  <th className="py-3 px-6 font-medium text-right">Revenue (pre-GST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {metrics.productBreakdown.map((row) => (
                  <tr key={row.itemId} className="hover:bg-cream-50/70">
                    <td className="py-3 px-6 font-medium text-charcoal-900">{row.name}</td>
                    <td className="py-3 px-6 text-charcoal-500">{row.categoryName}</td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-charcoal-800">
                      {row.quantitySold}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-charcoal-600">
                      {row.orderCount}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-charcoal-900">
                      {formatINR(row.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
