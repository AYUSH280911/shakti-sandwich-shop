import { useEffect } from 'react';
import { BASE } from '../lib/base';
import { SHOP } from '../lib/menuData';
import { NeonSign } from './NeonSign';

export function NotFound() {
  useEffect(() => {
    document.title = 'Page not found | Shakti The Sandwich Shop';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.append(robots);
    return () => robots.remove();
  }, []);

  return (
    <main className="wall min-h-dvh flex flex-col items-center justify-center px-6 py-12 text-center">
      <p role="img" aria-label="404" className="flex items-center justify-center w-full max-w-xl">
        <NeonSign name="four" className="w-1/3" />
        <NeonSign name="burger" className="w-1/3 neon-faulty" />
        <NeonSign name="four" className="w-1/3" />
      </p>
      <h1 className="font-display text-4xl sm:text-5xl text-white mt-8">This page isn’t on the menu</h1>
      <p className="text-wall-100 mt-3 max-w-md break-words">
        Nothing lives at <span className="text-white font-medium">{window.location.pathname}</span>. The
        link may be old or mistyped.
      </p>
      <div className="flex flex-wrap justify-center gap-3 mt-8">
        <a href={BASE} className="btn-flame px-6">
          Open the menu
        </a>
        <a href={SHOP.phoneHref} className="btn-wall px-6">
          Call {SHOP.phone}
        </a>
      </div>
    </main>
  );
}
