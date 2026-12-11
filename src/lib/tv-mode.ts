/**
 * Settings › Mode TV, per device (localStorage, not synced: the TV must not restyle the phone).
 * `html.tv`: remote-control navigation (components/tv/tv-navigation.tsx) and the 10-foot look
 * (globals.css › Mode TV).
 */
import { detectTv, resolveTvMode, type TvMode } from '@/lib/tv';

const KEY = 'sakura.tvMode';
const listeners = new Set<() => void>();

export function getTvMode(): TvMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' || v === 'off' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** Is this device a TV (whatever the setting)? */
export function isTvDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return detectTv({
    ua: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    finePointer: window.matchMedia('(any-pointer: fine)').matches,
  });
}

/** Is the TV look on right now? */
export function isTvMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('tv');
}

export function applyTvMode(mode: TvMode = getTvMode()) {
  const on = resolveTvMode(mode, isTvDevice());
  const html = document.documentElement;
  if (html.classList.contains('tv') === on) return;
  html.classList.toggle('tv', on);
  listeners.forEach((l) => l());
}

export function setTvMode(mode: TvMode) {
  try {
    if (mode === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode);
  } catch {
    /* private mode: applies until reload */
  }
  applyTvMode(mode);
}

/** For useSyncExternalStore(subscribeTvMode, isTvMode). */
export function subscribeTvMode(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export type { TvMode };
