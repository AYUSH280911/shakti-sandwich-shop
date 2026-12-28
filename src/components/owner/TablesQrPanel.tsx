import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ExternalLink, Plus, Printer, Trash2 } from 'lucide-react';
import { useShakti } from '../../context/ShaktiContext';
import { BASE } from '../../lib/base';
import { diningTableSchema } from '../../lib/validation';

export function TablesQrPanel() {
  const { tables, saveTable, deleteTable, setSelectedTableCode, setActiveView, showToast } =
    useShakti();

  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [seats, setSeats] = useState('4');
  const [zone, setZone] = useState('Main Hall');

  const handleAddTable = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const parsed = diningTableSchema.safeParse({
      code: cleanCode,
      label: label.trim() || `Table ${cleanCode.replace(/^T/, '')}`,
      seats: Number(seats),
      zone: zone.trim(),
      isActive: true,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Enter valid table details.', 'error');
      return;
    }
    if (tables.some((t) => t.id === parsed.data.code)) {
      showToast('A table with that code already exists.', 'info');
      return;
    }
    try {
      await saveTable({ id: parsed.data.code, ...parsed.data });
      setCode('');
      setLabel('');
    } catch {
      showToast('The table was not saved. Try again.', 'error');
    }
  };

  const handleOpenTableMenu = (tableCode: string) => {
    setSelectedTableCode(tableCode);
    setActiveView('customer');
    showToast(`Opened menu with ${tableCode} pre-selected.`, 'success');
  };

  return (
    <div className="space-y-8">
      <section className="no-print bg-white border border-cream-300 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              Table QR Code Generator
            </h2>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Each unique QR code opens the Shakti menu with that exact table identified automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-charcoal-900 text-charcoal-900 text-xs font-semibold hover:bg-charcoal-900 hover:text-cream-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print QR Cards
          </button>
        </div>

        <form onSubmit={handleAddTable} className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div>
            <label htmlFor="table-code" className="block text-[11px] font-medium text-charcoal-600 mb-1">
              Code (e.g. T09)
            </label>
            <input
              id="table-code"
              required
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="T09"
              className="w-full px-3 py-2 text-xs rounded-lg border border-cream-300 bg-cream-50 font-mono"
            />
          </div>
          <div>
            <label htmlFor="table-label" className="block text-[11px] font-medium text-charcoal-600 mb-1">
              Label
            </label>
            <input
              id="table-label"
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Table 09"
              className="w-full px-3 py-2 text-xs rounded-lg border border-cream-300 bg-cream-50"
            />
          </div>
          <div>
            <label htmlFor="table-zone" className="block text-[11px] font-medium text-charcoal-600 mb-1">
              Zone
            </label>
            <input
              id="table-zone"
              required
              maxLength={30}
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-cream-300 bg-cream-50"
            />
          </div>
          <div>
            <label htmlFor="table-seats" className="block text-[11px] font-medium text-charcoal-600 mb-1">
              Seats
            </label>
            <input
              id="table-seats"
              type="number"
              min={1}
              max={30}
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-cream-300 bg-cream-50 font-mono"
            />
          </div>
          <div className="flex items-end col-span-2 md:col-span-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Table
            </button>
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {tables.map((table) => {
          const qrUrl = `${window.location.origin}${BASE}?table=${table.code}`;
          return (
            <article
              key={table.id}
              className="print-only-card bg-white border border-cream-300 rounded-xl p-5 flex flex-col items-center text-center"
            >
              <p className="font-display text-lg font-semibold text-charcoal-900">Shakti</p>
              <p className="text-[11px] text-charcoal-500 mb-4">Scan to order from your table</p>

              <div className="p-3 bg-white border border-cream-200 rounded-xl mb-4">
                <QRCodeSVG value={qrUrl} size={136} level="M" fgColor="#1a1918" />
              </div>

              <h3 className="text-base font-semibold text-charcoal-900">{table.label}</h3>
              <p className="text-xs text-charcoal-500 mt-0.5 mb-4">
                {table.zone} · {table.seats} seats ·{' '}
                <span className="font-mono">{table.code}</span>
              </p>

              <div className="no-print w-full flex items-center gap-2 mt-auto pt-3 border-t border-cream-200">
                <button
                  type="button"
                  onClick={() => handleOpenTableMenu(table.code)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-charcoal-900 text-cream-50 text-xs font-semibold hover:bg-charcoal-800 cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Test QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete ${table.label}? Its printed QR code will stop picking the table.`)) {
                      void deleteTable(table.id);
                    }
                  }}
                  aria-label={`Delete ${table.label}`}
                  className="p-2 rounded-lg border border-cream-300 text-charcoal-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
