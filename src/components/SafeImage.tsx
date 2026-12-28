import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { withBase } from '../lib/base';

/**
 * Photos in src/assets/images, besides the shop-*.jpg ones, that have -480, -800 and -1200 WebP copies beside the original.
 * Menu items keep storing the original .jpg address; any other image is shown as it is.
 */
const RESIZED = new Set([
  'hero_shakti_sandwich_1798441953174',
  'menu_bombay_grill_1798441952336',
  'menu_cold_coffee_1798441954673',
  'menu_crispy_burger_1798441954272',
  'menu_peri_fries_1798441952933',
  'menu_signature_combo_1798441953082',
]);

function webpSrcSet(src: string): string | undefined {
  const base = /^(\/src\/assets\/images\/([^/]+))\.jpg$/.exec(src);
  if (!base || !(RESIZED.has(base[2]) || base[2].startsWith('shop-'))) return undefined;
  return [480, 800, 1200].map((w) => `${withBase(base[1])}-${w}.webp ${w}w`).join(', ');
}

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  /** Width the photo is shown at, so the browser can pick the smallest file that looks sharp. */
  sizes?: string;
}

export function SafeImage({ src, alt, className = '', loading = 'lazy', sizes = '100vw' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-cream-200 to-cream-300 text-charcoal-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 opacity-60 mb-1.5" />
        <span className="text-xs font-medium px-3 text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      loading={loading}
      fetchPriority={loading === 'eager' ? 'high' : undefined}
      decoding="async"
      sizes={sizes}
      srcSet={webpSrcSet(src)}
      src={withBase(src)}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
