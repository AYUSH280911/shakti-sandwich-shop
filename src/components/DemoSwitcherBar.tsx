import { ChefHat, LayoutDashboard, LogOut, Store } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import type { AppView } from '../types';

const VIEWS: Array<{ id: AppView; label: string; icon: typeof Store }> = [
  { id: 'customer', label: 'Storefront', icon: Store },
  { id: 'kitchen', label: 'Kitchen Display', icon: ChefHat },
  { id: 'owner', label: 'Owner Dashboard', icon: LayoutDashboard },
];

export function DemoSwitcherBar() {
  const { activeView, setActiveView, orders, isLiveCloudActive, demoPreviewMode, setDemoPreviewMode, isStaff } =
    useShakti();
  // Customers never see this bar. Staff reach it by opening ?view=kitchen or ?view=owner
  if (activeView === 'customer' && !isStaff && !demoPreviewMode) return null;

  const activeKitchenCount = orders.filter((o) => o.status !== 'Completed').length;

  return (
    <div className="no-print bg-charcoal-950 text-cream-100 border-b border-charcoal-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs text-charcoal-400 truncate">
          <span className="font-medium text-cream-200 whitespace-nowrap">Shakti Demo</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline truncate">
            {isLiveCloudActive
              ? 'Connected to live Firestore'
              : demoPreviewMode
                ? 'Interactive demo preview'
                : 'Sample menu data'}
          </span>
        </div>

        <nav aria-label="Platform experiences" className="flex items-center gap-1 shrink-0">
          {VIEWS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-saffron-500 ${
                  active
                    ? 'bg-saffron-500 text-white'
                    : 'text-cream-300 hover:text-white hover:bg-charcoal-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{label}</span>
                <span className="sm:hidden">
                  {id === 'customer' ? 'Menu' : id === 'kitchen' ? 'Kitchen' : 'Owner'}
                </span>
                {id === 'kitchen' && activeKitchenCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[10px] px-1 rounded ${
                      active ? 'bg-black/25 text-white' : 'bg-charcoal-800 text-cream-200'
                    }`}
                  >
                    {activeKitchenCount}
                  </span>
                )}
              </button>
            );
          })}
          {demoPreviewMode && !isStaff && (
            <button
              type="button"
              onClick={() => {
                setDemoPreviewMode(false);
                setActiveView('customer');
              }}
              aria-label="Leave the demo"
              title="Leave the demo"
              className="inline-flex items-center justify-center w-8 h-8 rounded text-cream-300 hover:text-white hover:bg-charcoal-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}
