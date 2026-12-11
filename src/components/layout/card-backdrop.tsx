'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

/** Pages whose black background takes the colors of the hovered / focused poster. */
const PAGES = ['/', '/discover', '/search', '/watchlist', '/history'];
/** The background fades back to black this long after the pointer or the focus left the cards. */
const LINGER_MS = 1800;
/** Pointer racing over a grid / arrows held down: follow where it settles. */
const SETTLE_MS = 160;

type Layers = { shown: 0 | 1; urls: [string | null, string | null]; on: boolean };

/**
 * The hovered (mouse) or focused (keyboard, TV remote) anime card's poster, blurred into the page
 * background: a quiet wash of its colors. Two layers crossfade from one poster to the next.
 * Subtle on the site, stronger in Mode TV (globals.css › .card-backdrop).
 */
export function CardBackdrop() {
  const pathname = usePathname();
  const [layers, setLayers] = useState<Layers>({ shown: 0, urls: [null, null], on: false });
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const linger = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    // No hover on touch screens (a tap would flash the background); the remote / keyboard still counts.
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)');

    const show = (card: Element) => {
      const img = card.querySelector('img');
      const src = img?.currentSrc || img?.src;
      if (!src) return;
      clearTimeout(linger.current);
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        setLayers((l) => {
          const current = l.urls[l.shown];
          if (current === src) return l.on ? l : { ...l, on: true };
          const shown = l.shown === 0 ? 1 : 0;
          const urls: [string | null, string | null] = [...l.urls];
          urls[shown] = src;
          return { shown, urls, on: true };
        });
      }, SETTLE_MS);
    };
    const hide = () => {
      clearTimeout(settle.current);
      clearTimeout(linger.current);
      linger.current = setTimeout(() => setLayers((l) => (l.on ? { ...l, on: false } : l)), LINGER_MS);
    };

    const onOver = (e: MouseEvent) => {
      if (!hover.matches) return;
      const card = (e.target as Element | null)?.closest?.('.anime-card');
      if (card) show(card);
      else hide();
    };
    const onFocus = (e: FocusEvent) => {
      const card = (e.target as Element | null)?.closest?.('.anime-card');
      // Mouse clicks also focus: only keyboard / remote focus counts here.
      if (card && (e.target as Element).matches(':focus-visible, html.tv *')) show(card);
      else if (!card) hide();
    };
    document.addEventListener('mouseover', onOver, { passive: true });
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('focusin', onFocus);
      clearTimeout(settle.current);
      clearTimeout(linger.current);
    };
  }, []);

  const visible = layers.on && PAGES.includes(pathname);
  return (
    <div aria-hidden className={`card-backdrop ${visible ? 'on' : ''}`}>
      {layers.urls.map((url, i) =>
        url ? (
          // eslint-disable-next-line @next/next/no-img-element -- decorative, already cached by the card
          <img key={i} src={url} alt="" className={layers.shown === i ? 'shown' : ''} decoding="async" />
        ) : null
      )}
    </div>
  );
}
