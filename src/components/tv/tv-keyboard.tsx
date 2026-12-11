'use client';

import { useSyncExternalStore } from 'react';
import { isTvMode, subscribeTvMode } from '@/lib/tv-mode';

const ROWS = [
  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
  ['k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't'],
  ['u', 'v', 'w', 'x', 'y', 'z', "'", '-', ':', '!'],
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
];

/**
 * Mode TV: on-screen keyboard (a remote has no keys), driven by the arrows and OK like the rest of
 * the page. Renders nothing outside Mode TV.
 */
export function TvKeyboard({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const tv = useSyncExternalStore(subscribeTvMode, isTvMode, () => false);
  if (!tv) return null;

  const key =
    'h-12 rounded-xl bg-white/[0.07] border border-white/10 text-white text-[18px] font-semibold uppercase transition-colors active:scale-95';
  const action = 'h-12 rounded-xl bg-white/[0.12] border border-white/10 text-white text-[15px] font-semibold transition-colors active:scale-95';

  return (
    <div role="group" aria-label="Clavier" className="max-w-2xl mb-10 p-3 rounded-2xl bg-black/40 border border-white/[0.06] backdrop-blur-md">
      <div className="grid grid-cols-10 gap-2">
        {ROWS.flat().map((c, i) => (
          <button
            key={c}
            type="button"
            data-tv-autofocus={i === 0 ? '' : undefined}
            onClick={() => onChange(value + c)}
            className={key}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-10 gap-2 mt-2">
        <button type="button" onClick={() => onChange(value + ' ')} className={`${action} col-span-4`}>
          Espace
        </button>
        <button type="button" onClick={() => onChange(value.slice(0, -1))} aria-label="Effacer une lettre" className={`${action} col-span-3`}>
          Effacer
        </button>
        <button type="button" onClick={() => onChange('')} className={`${action} col-span-3`}>
          Tout effacer
        </button>
      </div>
    </div>
  );
}
