import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useShakti } from '../../context/ShaktiContext';
import { formatISTTime, generateOrdersCsv } from '../../lib/analytics';
import { formatINR, ORDER_STATUS_SEQUENCE } from '../../lib/orders';
import type { OrderStatus } from '../../types';

export function OrdersLedgerPanel() {
  const { orders, advanceOrderStatus, showToast } = useShakti();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.tableLabel.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, search, statusFilter]);

  const handleExport = () => {
    if (filtered.length === 0) return;
    const csv = generateOrdersCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shakti-orders-ledger.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} orders.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, table, guest, item..."
            aria-label="Search orders"
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-cream-300 bg-white focus:outline-none focus:border-saffron-500"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
            className="px-3 py-2 text-xs rounded-lg border border-cream-300 bg-white"
          >
            <option value="All">All statuses</option>
            {ORDER_STATUS_SEQUENCE.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-charcoal-900 text-cream-50 text-xs font-semibold hover:bg-charcoal-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </div>

      <div className="bg-white border border-cream-300 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream-50 border-b border-cream-200 text-xs text-charcoal-500">
            <tr>
              <th className="py-3 px-5 font-medium">Order ID</th>
              <th className="py-3 px-4 font-medium">Date &amp; Time (IST)</th>
              <th className="py-3 px-4 font-medium">Table</th>
              <th className="py-3 px-4 font-medium">Items</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-5 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-200">
            {filtered.map((ord) => (
              <tr key={ord.id} className="hover:bg-cream-50/70">
                <td className="py-3 px-5 font-mono text-xs font-semibold text-charcoal-900 whitespace-nowrap">
                  {ord.orderCode}
                  {ord.isDemo && (
                    <span className="ml-1.5 text-[10px] font-sans font-normal text-charcoal-400">
                      Demo
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-charcoal-500 tabular-nums whitespace-nowrap">
                  {ord.dateKeyIST} · {formatISTTime(ord.createdAtMs)}
                </td>
                <td className="py-3 px-4 text-xs text-charcoal-700 whitespace-nowrap">
                  {ord.tableLabel}
                  {ord.customerName ? ` (${ord.customerName})` : ''}
                </td>
                <td className="py-3 px-4 text-xs text-charcoal-600 max-w-xs truncate">
                  {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <select
                    aria-label={`Change status for ${ord.orderCode}`}
                    value={ord.status}
                    onChange={(e) =>
                      void advanceOrderStatus(ord.id, e.target.value as OrderStatus, true)
                    }
                    className="px-2 py-1 text-xs rounded border border-cream-300 bg-white font-medium text-charcoal-800 cursor-pointer"
                  >
                    {ORDER_STATUS_SEQUENCE.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-5 font-mono text-xs font-semibold text-charcoal-900 text-right tabular-nums whitespace-nowrap">
                  {formatINR(ord.totalAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
