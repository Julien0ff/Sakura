'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { isTvMode } from '@/lib/tv-mode';

/**
 * Minimal popover: trigger + panel rendered in a portal with fixed positioning,
 * so overflow-hidden ancestors (hero banners, cards) never clip it.
 * Closes on outside click, Escape, scroll and resize, with a short exit animation.
 */
const EXIT_MS = 140;

export function Popover({
  trigger,
  children,
  align = 'start',
  side = 'bottom',
  label,
  className = '',
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'start' | 'end';
  side?: 'bottom' | 'top' | 'right';
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Play the exit animation, then unmount.
  const close = useCallback(() => setClosing(true), []);
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => {
      // Focus was in the menu (keyboard, remote): give it back to the trigger, not to <body>.
      const wasInside = !!panelRef.current?.contains(document.activeElement);
      setClosing(false);
      setOpen(false);
      if (wasInside) anchorRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus({ preventScroll: true });
    }, EXIT_MS);
    return () => clearTimeout(t);
  }, [closing]);

  // Place the panel next to the trigger, flipping / clamping to stay on screen.
  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !panelRef.current) return;
    // Under the TV zoom (html { zoom }), rects are in screen pixels but top/left in CSS pixels.
    const k = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const scale = (r: DOMRect) => new DOMRect(r.x / k, r.y / k, r.width / k, r.height / k);
    const a = scale(anchorRef.current.getBoundingClientRect());
    const p = scale(panelRef.current.getBoundingClientRect());
    const vw = window.innerWidth / k;
    const vh = window.innerHeight / k;
    const gap = 8;
    let top: number;
    let left: number;
    if (side === 'right') {
      left = a.right + gap;
      top = a.bottom - p.height;
    } else {
      const below = a.bottom + gap;
      const above = a.top - gap - p.height;
      const wantTop = side === 'top';
      top = wantTop ? (above >= gap ? above : below) : below + p.height <= vh - gap ? below : above;
      left = align === 'end' ? a.right - p.width : a.left;
    }
    left = Math.min(Math.max(gap, left), vw - p.width - gap);
    top = Math.min(Math.max(gap, top), vh - p.height - gap);
    setStyle({ top, left, visibility: 'visible' });
  }, [open, side, align]);

  // Mode TV: the remote goes straight into the menu, once it is placed (visible).
  const placed = open && style.visibility === 'visible';
  useEffect(() => {
    if (!placed || !isTvMode()) return;
    const t = setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')?.focus({ preventScroll: true });
    }, 30);
    return () => clearTimeout(t);
  }, [placed]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!anchorRef.current?.contains(t) && !panelRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onMove = (e: Event) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, close]);

  return (
    <div ref={anchorRef} className={`relative ${className}`}>
      {trigger({
        open,
        toggle: () => {
          if (open) return setClosing(true);
          setStyle({ visibility: 'hidden' });
          setOpen(true);
        },
      })}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={label}
            data-popover
            style={{ position: 'fixed', animationFillMode: 'both', ...style }}
            className={`z-[150] menu-glass rounded-2xl p-1.5 ${
              closing ? 'animate-out fade-out-0 zoom-out-95 duration-150 pointer-events-none' : 'animate-in fade-in-0 zoom-in-95 duration-200'
            }`}
          >
            {children(close)}
          </div>,
          document.body
        )}
    </div>
  );
}
