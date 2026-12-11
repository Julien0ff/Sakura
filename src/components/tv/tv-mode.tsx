'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { applyTvMode, isTvMode, subscribeTvMode } from '@/lib/tv-mode';
import { TvLoginDialog } from '@/components/tv/tv-login-dialog';

/**
 * Mode TV (Settings › Mode TV, auto on TVs): turns `html.tv` on, then drives the page with the
 * remote's arrows (spatial navigation), OK and Back, and paints the focused anime behind the page.
 */
export function TvMode() {
  const on = useSyncExternalStore(subscribeTvMode, isTvMode, () => false);

  useEffect(() => {
    applyTvMode();
    // A mouse plugged into the box (or unplugged) changes the auto detection.
    const mq = window.matchMedia('(any-pointer: fine)');
    const onChange = () => applyTvMode();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!on) return null;
  return (
    <>
      <TvNavigation />
      <TvLoginDialog />
    </>
  );
}

type Dir = 'up' | 'down' | 'left' | 'right';

const ARROWS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';

/** Elements that are a tile on their own: what they contain is not a separate stop. */
const TILE = 'a[href], button, [role="button"], [role="option"], [role="menuitem"]';

/** Remote « Back »: Android WebView / Chrome (GoBack, BrowserBack), LG webOS (461), Samsung Tizen (10009). */
function isBackKey(e: KeyboardEvent) {
  return e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 461 || e.keyCode === 10009;
}

/** Where an element is on screen. A visually hidden input (switch, radio drawn by its label) is
 *  as big as its label: without this the remote would skip every settings switch. */
function boxOf(el: Element): DOMRect {
  const r = el.getBoundingClientRect();
  if ((r.width < 2 || r.height < 2) && el.matches('input')) {
    const label = el.closest('label');
    if (label) return label.getBoundingClientRect();
  }
  return r;
}

function isVisible(el: Element): boolean {
  const r = boxOf(el);
  if (r.width < 2 || r.height < 2) return false;
  if (el.closest('[inert], [aria-hidden="true"]')) return false;
  const check = (el as HTMLElement & { checkVisibility?: (o: object) => boolean }).checkVisibility;
  // The player's bars fade out when idle but come back at the first key: still reachable.
  const faded = !!el.closest('.player-overlay');
  if (check) return check.call(el, { opacityProperty: !faded, visibilityProperty: true });
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && (faded || cs.opacity !== '0');
}

/** Where the remote can go: inside the topmost open dialog (player, sheets, popups) or the page. */
function scope(): ParentNode {
  const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [role="dialog"][data-popover], [role="menu"]')].filter(isVisible);
  return dialogs.at(-1) ?? document;
}

function candidates(root: ParentNode, except?: Element | null): HTMLElement[] {
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  // Nested focusables (a button inside a card link): keep the outer one, it is the tile the user sees.
  return all.filter((el) => el !== except && isVisible(el) && !el.parentElement?.closest(TILE));
}

/** Best element in `dir` from `from`: nearest along the axis, strongly preferring aligned ones. */
function pick(from: DOMRect, dir: Dir, list: HTMLElement[]): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  for (const el of list) {
    const r = boxOf(el);
    // Its center must lie in that direction (zoomed neighbours overlap a little, so edges alone are not enough).
    const rx = r.left + r.width / 2;
    const ry = r.top + r.height / 2;
    if ((dir === 'right' && rx <= cx + 1) || (dir === 'left' && rx >= cx - 1) || (dir === 'down' && ry <= cy + 1) || (dir === 'up' && ry >= cy - 1)) continue;
    // …and its far edge too (the open sidebar: « Se connecter », narrower, is not left of « Accueil »).
    if ((dir === 'right' && r.right <= from.right + 1) || (dir === 'left' && r.left >= from.left - 1) || (dir === 'down' && r.bottom <= from.bottom + 1) || (dir === 'up' && r.top >= from.top - 1)) continue;
    let gap: number;
    let cross: number;
    if (dir === 'right' || dir === 'left') {
      gap = dir === 'right' ? r.left - from.right : from.left - r.right;
      if (gap < -from.width / 2) continue;
      const overlap = Math.min(r.bottom, from.bottom) - Math.max(r.top, from.top);
      cross = overlap > 0 ? 0 : Math.abs(r.top + r.height / 2 - cy);
    } else {
      gap = dir === 'down' ? r.top - from.bottom : from.top - r.bottom;
      if (gap < -from.height / 2) continue;
      const overlap = Math.min(r.right, from.right) - Math.max(r.left, from.left);
      cross = overlap > 0 ? Math.abs(r.left + r.width / 2 - cx) * 0.02 : Math.abs(r.left + r.width / 2 - cx);
    }
    const score = Math.max(gap, 0) + cross * 3;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Scrolls el into view, moving only the containers that really scroll. scrollIntoView also
 *  scrolls overflow:hidden boxes (the home banner then slid under its own gradient). */
function reveal(el: HTMLElement) {
  const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
    const st = getComputedStyle(box);
    const sx = /(auto|scroll)/.test(st.overflowX) && box.scrollWidth > box.clientWidth + 1;
    const sy = /(auto|scroll)/.test(st.overflowY) && box.scrollHeight > box.clientHeight + 1;
    if (!sx && !sy) continue;
    // Rects are in screen pixels, scroll offsets in the box's own: they differ under the TV zoom.
    const c0 = box.getBoundingClientRect();
    const k = c0.height / box.offsetHeight || 1;
    const r0 = boxOf(el);
    const r = { left: r0.left / k, right: r0.right / k, top: r0.top / k, width: r0.width / k, height: r0.height / k };
    const c = { left: c0.left / k, right: c0.right / k, top: c0.top / k, width: c0.width / k };
    let left = box.scrollLeft;
    let top = box.scrollTop;
    if (sx) {
      // Rows: move only when the card nears an edge, keeping a part of the next one in sight.
      const pad = Math.min(r.width * 0.6, c.width * 0.2);
      if (r.left < c.left + pad) left += r.left - (c.left + pad);
      else if (r.right > c.right - pad) left += r.right - (c.right - pad);
    }
    if (sy) {
      const y = r.top - c.top + box.scrollTop;
      // The top of the page (banner…) shows from its very top; below, the row sits mid-screen.
      top = y + r.height < box.clientHeight * 0.75 ? 0 : y - (box.clientHeight - r.height) / 2;
    }
    left = Math.max(0, Math.min(left, box.scrollWidth - box.clientWidth));
    top = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight));
    if (Math.abs(left - box.scrollLeft) > 1 || Math.abs(top - box.scrollTop) > 1) box.scrollTo({ left, top, behavior });
  }
}

function focusEl(el: HTMLElement) {
  el.focus({ preventScroll: true });
  reveal(el);
}

/** Closes the player / dialog / menu on top, as Escape would. false = nothing open. */
function closeTop(active: HTMLElement | null): boolean {
  const top = scope();
  if (top instanceof HTMLDialogElement) {
    const d = top as HTMLDialogElement & { requestClose?: () => void };
    if (d.requestClose) d.requestClose();
    else d.close();
    return true;
  }
  if (top === document && !document.documentElement.classList.contains('player-open')) return false;
  // Synthetic Escape from the focused element: reaches document and window listeners (player, sheets, popovers).
  (active ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  return true;
}

/** Shows the player's controls and title, which fade out with the mouse idle. */
function wakePlayer() {
  for (const el of document.querySelectorAll('.player-overlay, .player-overlay .plyr')) {
    el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  }
}

function TvNavigation() {
  useEffect(() => {
    let lastMove = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const active = document.activeElement as HTMLElement | null;
      const inPlayer = document.documentElement.classList.contains('player-open');
      if (inPlayer) wakePlayer();

      if (isBackKey(e)) {
        e.preventDefault();
        // Same path as Escape (player, sheets, popovers…), else the previous page.
        // In the player, Back closes it (full screen included): Mode TV has no « windowed » player.
        if (document.fullscreenElement && !inPlayer) void document.exitFullscreen().catch(() => {});
        else if (!closeTop(active)) history.back();
        return;
      }

      const typing = !!active && (active.isContentEditable || /^(TEXTAREA|SELECT)$/.test(active.tagName) || (active.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset)$/i.test((active as HTMLInputElement).type)));

      if (e.key === 'Enter' && active && !typing) {
        // OK on the bare player: play / pause (Plyr only knows Space and K).
        if (inPlayer && (!active.closest('button, a, input, [role="button"]'))) {
          e.preventDefault();
          const play = document.querySelector<HTMLElement>('.player-overlay [data-plyr="play"]');
          if (play) play.click();
          else {
            // External player (iframe, another site): the remote can only hand it the focus;
            // its own OK / arrows then drive it, and Back still closes the player.
            document.querySelector<HTMLIFrameElement>('.player-overlay iframe')?.focus();
          }
          return;
        }
        // Switches and checkboxes: OK toggles them (natively only Space does).
        if (active.matches('input[type="checkbox"], input[type="radio"]')) {
          e.preventDefault();
          active.click();
          return;
        }
        // Tiles made of a div with role=button: Enter must act like a click.
        if (active.matches('[role="button"], [role="tab"], [role="option"], [role="menuitem"]') && !/^(BUTTON|A)$/.test(active.tagName)) {
          e.preventDefault();
          active.click();
        }
        return;
      }

      const dir = ARROWS[e.key];
      if (!dir) return;
      // Text fields keep ←/→ for the caret, sliders for their value.
      if ((typing || (active as HTMLInputElement | null)?.type === 'range') && (dir === 'left' || dir === 'right')) return;
      if (typing && active?.tagName === 'SELECT') return;
      // Player: ←/→ seek (Plyr) unless a control of the overlay has the focus.
      const onControl = !!active && active !== document.body && !!active.closest('.player-overlay') && !!active.closest('button, a, [role="button"]');
      if (inPlayer && !onControl && (dir === 'left' || dir === 'right')) return;

      // A held (or hammered) key: one move per 90 ms, so the focus never outruns the scrolling.
      const now = performance.now();
      if (now - lastMove < 90) {
        e.preventDefault();
        return;
      }
      const root = scope();
      const list = candidates(root, active);
      const from = active && active !== document.body && root.contains(active) && isVisible(active) ? boxOf(active) : null;
      let next: HTMLElement | null;
      if (from) {
        // The sidebar is its own column: reached with ←, left with →, never by ↑/↓ from the page.
        const inSide = !!active?.closest('aside');
        const region = dir === 'left' || dir === 'right' ? list : list.filter((el) => !!el.closest('aside') === inSide);
        next = pick(from, dir, region);
      } else {
        // Nothing focused yet: start from the top left of what is on screen (content first).
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const onScreen = list.filter((el) => {
          const r = boxOf(el);
          return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && !el.closest('aside');
        });
        next = pick(new DOMRect(0, 0, 0, 0), 'down', onScreen.length ? onScreen : list);
      }
      if (!next) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      lastMove = now;
      focusEl(next);
    };
    // Mouse and remote never show two selections: the pointer moves the focus, and while the
    // remote is in use the pointer's hover effects are off (html.tv-remote, globals.css).
    const html = document.documentElement;
    const onRemote = (e: KeyboardEvent) => {
      if (e.key in ARROWS || e.key === 'Enter') html.classList.add('tv-remote');
    };
    const onMove = (e: MouseEvent) => {
      if (e.movementX === 0 && e.movementY === 0) return;
      html.classList.remove('tv-remote');
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(FOCUSABLE);
      if (el && el !== document.activeElement && !el.matches('input, textarea, select') && isVisible(el)) el.focus({ preventScroll: true });
    };
    // Capture: runs before Plyr's global shortcuts (arrows would also seek / change the volume).
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keydown', onRemote, true);
    document.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keydown', onRemote, true);
      document.removeEventListener('mousemove', onMove);
      html.classList.remove('tv-remote');
    };
  }, []);

  // A new page: put the focus on its content, so the next arrow press starts there.
  const pathname = usePathname();
  useEffect(() => {
    const t = setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body && isVisible(active)) return;
      const main = document.getElementById('main-scroll');
      // A page can name where the remote starts (the search keyboard), else its first visible element.
      const first =
        main?.querySelector<HTMLElement>('[data-tv-autofocus]') ??
        (main ? candidates(main).find((el) => el.getBoundingClientRect().top < window.innerHeight) : null);
      first?.focus({ preventScroll: true });
    }, 600);
    return () => clearTimeout(t);
  }, [pathname]);

  return null;
}
