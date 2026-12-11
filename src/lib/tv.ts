/** Is this screen a TV? Pure module (no imports) so `node --test` can load it. */

/**
 * TV user agents: Android TV / Google TV (« TV », « AFT » = Fire TV, Chromecast, BRAVIA…), smart TV
 * browsers (Tizen, webOS, VIDAA, HbbTV…) and the SAKURA Android app on a TV (« SakuraTV », added by
 * MainActivity when the system reports a TV, see scripts/mobile/android-tv.py).
 */
const TV_UA =
  /\bSakuraTV\b|Android TV|GoogleTV|Google TV|\bAFT[A-Z0-9]|Chromecast|CrKey|BRAVIA|SmartTV|SMART-TV|Smart TV|\bTizen\b.*\bTV\b|Web0S|webOS|NetCast|VIDAA|HbbTV|\bAndroidTV\b|; ?TV ?[;)]|MiTV|MIBOX|SHIELD Android TV|Large Screen/i;

export function isTvUserAgent(ua: string): boolean {
  return TV_UA.test(ua);
}

export interface TvSignals {
  ua: string;
  /** navigator.maxTouchPoints */
  maxTouchPoints: number;
  /** matchMedia('(any-pointer: fine)'): a mouse or trackpad is connected. */
  finePointer: boolean;
}

/**
 * A TV user agent, or an Android device with neither a touch screen nor a mouse: only a remote
 * (many Android TV boxes send a plain phone/tablet user agent).
 */
export function detectTv({ ua, maxTouchPoints, finePointer }: TvSignals): boolean {
  if (isTvUserAgent(ua)) return true;
  return /android/i.test(ua) && maxTouchPoints === 0 && !finePointer;
}

export type TvMode = 'auto' | 'on' | 'off';

export function resolveTvMode(mode: TvMode, detected: boolean): boolean {
  return mode === 'on' || (mode === 'auto' && detected);
}
