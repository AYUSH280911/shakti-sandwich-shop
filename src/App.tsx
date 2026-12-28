/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoSwitcherBar } from './components/DemoSwitcherBar';
import { CustomerView } from './components/CustomerView';
import { SignLoader } from './components/NeonSign';
import { NotFound } from './components/NotFound';
import { ToastBar } from './components/ToastBar';
import { ShaktiProvider, useShakti } from './context/ShaktiContext';
import { BASE } from './lib/base';
import { hideLoadingScreen } from './lib/loadingScreen';

const KitchenView = lazy(() =>
  import('./components/KitchenView').then((m) => ({ default: m.KitchenView })),
);
const OwnerView = lazy(() =>
  import('./components/owner/OwnerView').then((m) => ({ default: m.OwnerView })),
);

function ShaktiShell() {
  const { activeView } = useShakti();

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-charcoal-900">
      <DemoSwitcherBar />
      <div key={activeView} className="view-in flex-1 flex flex-col">
        {activeView === 'customer' && <CustomerView />}
        <Suspense
          fallback={
            <SignLoader label={activeView === 'kitchen' ? 'Opening the kitchen' : 'Opening the dashboard'} />
          }
        >
          {activeView === 'kitchen' && <KitchenView />}
          {activeView === 'owner' && <OwnerView />}
        </Suspense>
      </div>
      <ToastBar />
    </div>
  );
}

// The site is one page: its screens are ?view=, so any other path is a wrong address
const isKnownPath = [BASE, BASE.slice(0, -1), `${BASE}index.html`].includes(window.location.pathname);

export default function App() {
  useEffect(hideLoadingScreen, []);

  return (
    <ErrorBoundary>
      {isKnownPath ? (
        <ShaktiProvider>
          <ShaktiShell />
        </ShaktiProvider>
      ) : (
        <NotFound />
      )}
    </ErrorBoundary>
  );
}
