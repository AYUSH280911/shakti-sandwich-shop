import type { SignId } from '../lib/menuData';

/**
 * Drawn after the neon signs on the shop's wall. The sandwich is also in index.html,
 * where it is the loading screen: change both together.
 */
const TUBES: Record<SignId | 'four', string[]> = {
  sandwich: [
    'M12 50 L56 24 L90 50 Z',
    'M12 58 q6.5 7 13 0 t13 0 t13 0 t13 0 t13 0 t13 0',
    'M14 70 H88',
    'M12 78 H90 V86 H12 Z',
  ],
  burger: [
    'M18 46 C18 26 34 18 50 18 S82 26 82 46 Z',
    'M36 32 l4 -2 M50 28 h4 M62 34 l4 2',
    'M16 55 q5.7 6 11.4 0 t11.4 0 t11.4 0 t11.4 0 t11.4 0 t11.4 0',
    'M18 66 H82',
    'M18 74 H82 C82 82 77 86 70 86 H30 C23 86 18 82 18 74 Z',
  ],
  fries: [
    'M26 48 L33 90 H67 L74 48 C63 58 37 58 26 48 Z',
    'M31 50 V24 H39 V54',
    'M39 30 V12 H47 V55',
    'M47 22 H55 V55',
    'M55 28 V14 H63 V53',
    'M63 26 H70 V50',
  ],
  cup: ['M31 36 L37 90 H63 L69 36', 'M27 36 H73', 'M32 36 V28 H68 V36', 'M51 28 L56 8 L66 5', 'M34 58 H66'],
  four: ['M60 90 V14 L16 66 H80'],
};

interface NeonSignProps {
  name: keyof typeof TUBES;
  lit?: boolean;
  className?: string;
}

export function NeonSign({ name, lit = true, className = '' }: NeonSignProps) {
  const tubes = TUBES[name].map((d) => <path key={d} d={d} />);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`neon ${className}`} data-lit={lit}>
      <g className="neon-off">{tubes}</g>
      <g className="neon-on">
        <g className="neon-halo">{tubes}</g>
        <g className="neon-bloom">{tubes}</g>
        <g className="neon-core">{tubes}</g>
      </g>
    </svg>
  );
}

/** Shown while a screen's code is still downloading. */
export function SignLoader({ label }: { label: string }) {
  return (
    <div role="status" className="flex-1 min-h-[70vh] bg-wall-700 flex flex-col items-center justify-center gap-4">
      <NeonSign name="sandwich" className="w-28 neon-pulse" />
      <p className="text-sm text-wall-100">{label}</p>
    </div>
  );
}
