/**
 * Mobile apps (M3), Android: is a newer .apk published? The site's /api/app-release reads the
 * latest GitHub release; Android then asks the user to confirm the install of the downloaded file.
 * iPhone updates go through the AltStore / SideStore source (/altstore.json) instead.
 */
import { currentApp, desktop } from '@/lib/desktop';
import { isNewerVersion } from '@/lib/app-release';
import { isTvUserAgent } from '@/lib/tv';

export interface MobileUpdate {
  version: string;
  url: string;
}

export async function checkAndroidUpdate(): Promise<MobileUpdate | null> {
  if (currentApp() !== 'android') return null;
  const [current, res] = await Promise.all([desktop.version(), fetch('/api/app-release', { cache: 'no-store' })]);
  if (!current || !res.ok) return null;
  const latest = (await res.json()) as { version: string; android: string | null; androidTv?: string | null } | null;
  // TV (« SakuraTV » in the app's user agent): the light .apk, the phone one often doesn't fit.
  const url = (isTvUserAgent(navigator.userAgent) && latest?.androidTv) || latest?.android;
  if (!latest || !url || !isNewerVersion(latest.version, current)) return null;
  return { version: latest.version, url };
}
