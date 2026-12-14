/**
 * Sources move to a new address from time to time (Anime-Sama: anime-sama.to → anime-sama.tv on
 * 13 December 2026, with the old one redirecting to a « déménage » page). Follow them on our own:
 * the address is checked every few hours, and again as soon as a request lands somewhere else.
 * `movedOrigin` is pure so `node --test` can load this module.
 */

const host = (origin: string) => new URL(origin).host.replace(/^www\./, '');

/**
 * The new address of a site, from where a request to it ended up (`finalUrl`) and that page's HTML:
 * a plain redirect to another domain of the same family, or a moving page that links to one.
 * null when the site has not moved.
 */
export function movedOrigin(current: string, finalUrl: string, html: string, family: RegExp): string | null {
  const cur = host(current);
  const sameFamily = (o: string) => new RegExp(`^${family.source}$`, 'i').test(o);
  let final: URL;
  try {
    final = new URL(finalUrl);
  } catch {
    return null;
  }
  const movingPage = /transfert|demenag|déménag|moved|nouvelle adresse|new address/i.test(final.pathname + ' ' + html.slice(0, 50_000));
  if (host(final.origin) !== cur && sameFamily(final.origin) && !movingPage) return final.origin;
  if (!movingPage) return null;
  // Moving page: the domain of the family it links to most, other than the old ones.
  const counts = new Map<string, number>();
  for (const m of html.matchAll(new RegExp(family.source, 'gi'))) {
    const o = m[0].replace(/^http:/i, 'https:').replace('://www.', '://').toLowerCase();
    if (host(o) === cur || host(o) === host(final.origin)) continue;
    counts.set(o, (counts.get(o) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [o, n] of counts) if (!best || n > counts.get(best)!) best = o;
  return best;
}

const CHECK_EVERY_MS = 6 * 3_600_000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** The current address of a source that may move, starting from the last one known. */
export function followDomain(initial: string, family: RegExp) {
  let base = initial;
  let checkedAt = 0;
  let pending: Promise<string> | null = null;

  const check = async () => {
    try {
      const res = await fetch(`${base}/`, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
      const moved = movedOrigin(base, res.url || `${base}/`, await res.text(), family);
      if (moved) {
        console.info(`[domain] ${base} a déménagé : ${moved}`);
        base = moved;
      }
    } catch {
      // Unreachable for now: keep the last known address.
    }
    checkedAt = Date.now();
    return base;
  };

  return {
    /** The address to use (checked at most every 6 h). */
    async origin(): Promise<string> {
      if (Date.now() - checkedAt > CHECK_EVERY_MS) await (pending ??= check().finally(() => (pending = null)));
      return base;
    },
    /** A request was redirected or failed: check again now. */
    async recheck(): Promise<string> {
      checkedAt = 0;
      return this.origin();
    },
    /** A link to an older address of the source (search results, saved links) → the current one. */
    rewrite(url: string): string {
      return url.replace(new RegExp(`^${family.source}`, 'i'), base);
    },
  };
}
