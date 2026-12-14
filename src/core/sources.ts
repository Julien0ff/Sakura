/**
 * Finding an episode's video, in three steps:
 *   1. find the show on each source (search) — remembered per anime, so later visits skip it;
 *   2. list the season's episodes on it;
 *   3. resolve one episode's players.
 * Steps 1–2 don't depend on the episode: the anime page runs them as soon as it opens
 * (`prefetchCatalog`), and prepares the episode about to be played (`prepareEpisode`), so a click only
 * waits for what's left. Sources are asked at the same time; the preferred one still wins.
 */
import { withDirectStreams } from '@/lib/direct-stream';
import type { PlayerSource } from '@/components/player/player-overlay';
import type { Lang } from '@/core/store';

export type SourceAnime = {
  id: number;
  title?: { romaji?: string | null; english?: string | null } | null;
  tmdbTitle?: string | null;
  synonyms?: string[] | null;
};
type Scraper = 'vostfree' | 'arkanime' | 'animesama';
type ScraperEpisode = { number?: number | string; url: string };

/** Preferred first. Cartoons: only Anime-Sama has them. */
export const scrapersFor = (cartoon: boolean): Scraper[] => (cartoon ? ['animesama'] : ['vostfree', 'arkanime', 'animesama']);

/** A lower-priority source found the episode: how long the preferred ones still get. */
const PREFERRED_GRACE_MS = 1500;
/** Players (tokens, direct streams) expire: a prepared episode is kept this long. */
const PREPARED_TTL_MS = 10 * 60_000;
const MATCH_KEY = 'sakura-source-match';
/** A source that didn't have the show isn't asked again for this long. */
const NOT_FOUND_TTL_MS = 12 * 3_600_000;

export const cleanTitle = (str: string) =>
  (str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/×/g, ' x ')
    .replace(/\(\d{4}\)/g, '')
    .replace(/ \d+(st|nd|rd|th) Season/gi, '')
    .replace(/ Season \d+/gi, '')
    .replace(/ Saison \d+/gi, '')
    .replace(/ Part \d+/gi, '')
    .replace(/ Partie \d+/gi, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[:\-–—!?,.'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function candidateTitles(anime: SourceAnime): string[] {
  const synonyms = (Array.isArray(anime.synonyms) ? anime.synonyms : []).map(cleanTitle).filter((s) => s.length >= 3);
  return Array.from(new Set([cleanTitle(anime.title?.romaji || ''), cleanTitle(anime.title?.english || ''), cleanTitle(anime.tmdbTitle || ''), ...synonyms].filter(Boolean)));
}

const STOP = ['les', 'des', 'the', 'and'];
function isTitleMatch(candidates: string[], resTitle: string): boolean {
  const cleanRes = cleanTitle(resTitle);
  if (!cleanRes) return false;
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (candidate === cleanRes) return true;
    if (candidate.length >= 4 && cleanRes.includes(candidate)) return true;
    if (cleanRes.length >= 4 && candidate.includes(cleanRes)) return true;
    // Word-based match for longer titles (e.g. "rick et morty" vs "rick and morty")
    const candWords = candidate.split(' ').filter((w) => w.length >= 3 && !STOP.includes(w));
    const resWords = cleanRes.split(' ').filter((w) => w.length >= 3 && !STOP.includes(w));
    if (candWords.length >= 2 && candWords.every((w) => cleanRes.includes(w))) return true;
    if (resWords.length >= 2 && resWords.every((w) => candidate.includes(w))) return true;
    // Gumball spin-offs / continuations share the same Anime-Sama catalogue page
    if (candidate.includes('gumball') && cleanRes.includes('gumball')) return true;
  }
  return false;
}

async function getJson(url: string, timeoutMs = 8000): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  return res.json();
}

// ---- 1. the show on a source (remembered) ----

/** Per source, anime, season and language: the show's address there, or when it wasn't found (« none:<time> »). */
const readMatches = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(MATCH_KEY) || '{}');
  } catch {
    return {};
  }
};
const matchKey = (scraper: Scraper, anime: SourceAnime, season: number, lang: Lang) => `${scraper}:${anime.id}:${season}:${lang}`;
function remember(key: string, url: string | null) {
  try {
    const all = readMatches();
    if (url) all[key] = url;
    else delete all[key];
    localStorage.setItem(MATCH_KEY, JSON.stringify(all));
  } catch {}
}

/** Nothing found anywhere (a source down for a while?): forget the « not found », to try again. */
function forgetNotFound(anime: SourceAnime, season: number) {
  try {
    const all = readMatches();
    for (const k of Object.keys(all)) {
      if (k.endsWith(`:${anime.id}:${season}:vf`) || k.endsWith(`:${anime.id}:${season}:vostfr`)) {
        if (all[k].startsWith('none:')) delete all[k];
        catalogs.delete(k);
      }
    }
    localStorage.setItem(MATCH_KEY, JSON.stringify(all));
  } catch {}
}

async function searchShow(scraper: Scraper, anime: SourceAnime, season: number, lang: Lang): Promise<string | null> {
  const candidates = candidateTitles(anime);
  const queries = [...(season > 1 ? candidates.map((t) => `${t} saison ${season}`) : []), ...candidates];
  let results: { title: string; url: string }[] = [];
  for (const query of queries) {
    try {
      const data = await getJson(`/api/scraper?action=search&query=${encodeURIComponent(query)}&scraper=${scraper}`);
      if (Array.isArray(data) && data.length > 0) {
        results = data;
        if (data.some((r: { title: string }) => isTitleMatch(candidates, r.title))) break;
      }
    } catch {}
  }
  const strict = results.filter((r) => isTitleMatch(candidates, r.title));
  const inLang = strict.find((r) => {
    const t = r.title.toLowerCase();
    const u = r.url.toLowerCase();
    return lang === 'vf' ? t.includes('vf') || t.includes('french') || u.includes('-vf-') || u.includes('french') : t.includes('vostfr') || u.includes('-vostfr-');
  });
  return (inLang ?? strict[0])?.url ?? null;
}

// ---- 2. the season's episodes on a source ----

const catalogs = new Map<string, Promise<ScraperEpisode[]>>();

/** Episodes of the season on one source ([] if it doesn't have the show). Cached for the visit. */
function catalog(scraper: Scraper, anime: SourceAnime, season: number, lang: Lang): Promise<ScraperEpisode[]> {
  const key = matchKey(scraper, anime, season, lang);
  let pending = catalogs.get(key);
  if (!pending) {
    pending = (async () => {
      const title = anime.tmdbTitle || anime.title?.english || anime.title?.romaji || '';
      const episodesOf = async (showUrl: string) => {
        try {
          const list = await getJson(
            `/api/scraper?action=episodes&url=${encodeURIComponent(showUrl)}&lang=${lang}&season=${season}&title=${encodeURIComponent(title)}`
          );
          return Array.isArray(list) ? (list as ScraperEpisode[]) : [];
        } catch {
          return [];
        }
      };
      const known = readMatches()[key];
      if (known?.startsWith('none:')) {
        if (Date.now() - Number(known.slice(5)) < NOT_FOUND_TTL_MS) return [];
      } else if (known) {
        const list = await episodesOf(known);
        if (list.length > 0) return list;
        remember(key, null); // moved or gone: search again
      }
      const found = await searchShow(scraper, anime, season, lang);
      const list = found ? await episodesOf(found) : [];
      remember(key, list.length > 0 ? found : `none:${Date.now()}`);
      return list;
    })();
    catalogs.set(key, pending);
    // A failure (network, source down) shouldn't stick for the whole visit.
    pending.then((l) => l.length === 0 && setTimeout(() => catalogs.get(key) === pending && catalogs.delete(key), 30_000));
  }
  return pending;
}

/** Step 1–2 for every source, in the background (anime page opened, season or language changed). */
export function prefetchCatalog(anime: SourceAnime, season: number, lang: Lang, cartoon: boolean) {
  for (const s of scrapersFor(cartoon)) void catalog(s, anime, season, lang);
}

// ---- 3. one episode's players ----

function pickEpisode(list: ScraperEpisode[], n: number): ScraperEpisode | undefined {
  return list.find((e) => Number(e.number) === n) || (n > 0 && n <= list.length ? list[n - 1] : undefined);
}

async function fromScraper(scraper: Scraper, anime: SourceAnime, season: number, lang: Lang, episode: number): Promise<PlayerSource[]> {
  const ep = pickEpisode(await catalog(scraper, anime, season, lang), episode);
  if (!ep) return [];
  try {
    const resolved = await getJson(`/api/scraper?action=resolve&url=${encodeURIComponent(ep.url)}`);
    return Array.isArray(resolved) && resolved.length > 0 && resolved[0]?.url ? resolved : [];
  } catch {
    return [];
  }
}

/**
 * The first source in order of preference that has the episode, all asked at once: a preferred
 * source that is still answering gets `PREFERRED_GRACE_MS` more once a later one has found it.
 */
function preferred(tasks: Promise<PlayerSource[]>[]): Promise<PlayerSource[]> {
  return new Promise((resolve) => {
    const results: (PlayerSource[] | undefined)[] = tasks.map(() => undefined);
    let graceOver = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let done = false;
    const settle = () => {
      if (done) return;
      for (const r of results) {
        if (r === undefined && !graceOver) return; // a preferred source hasn't answered yet
        if (r && r.length > 0) {
          done = true;
          if (timer) clearTimeout(timer);
          return resolve(r);
        }
      }
      if (results.every((r) => r !== undefined)) {
        done = true;
        if (timer) clearTimeout(timer);
        resolve([]);
      }
    };
    tasks.forEach((t, i) =>
      t
        .catch(() => [])
        .then((r) => {
          results[i] = r;
          if (r.length > 0 && !timer) timer = setTimeout(() => ((graceOver = true), settle()), PREFERRED_GRACE_MS);
          settle();
        })
    );
  });
}

export type FoundSources = { sources: PlayerSource[]; lang: Lang };
const prepared = new Map<string, { at: number; pending: Promise<FoundSources> }>();

async function find(anime: SourceAnime, season: number, lang: Lang, episode: number, cartoon: boolean): Promise<FoundSources> {
  const scrapers = scrapersFor(cartoon);
  let sources = await preferred(scrapers.map((s) => fromScraper(s, anime, season, lang, episode)));
  let usedLang = lang;
  if (sources.length === 0) {
    // Not in this language anywhere: the other one.
    const other: Lang = lang === 'vf' ? 'vostfr' : 'vf';
    sources = await preferred(scrapers.map((s) => fromScraper(s, anime, season, other, episode)));
    if (sources.length > 0) usedLang = other;
  }
  if (sources.length === 0) forgetNotFound(anime, season);
  // Anime-Sama's main player read straight from its HLS stream: no third-party page, no ads.
  if (sources.length > 0) sources = await withDirectStreams(sources);
  return { sources, lang: usedLang };
}

/** An episode's players: ready at once if prepared a moment ago, else found now. */
export function episodeSources(anime: SourceAnime, season: number, lang: Lang, episode: number, cartoon: boolean): Promise<FoundSources> {
  const key = `${anime.id}:${season}:${lang}:${episode}`;
  const hit = prepared.get(key);
  if (hit && Date.now() - hit.at < PREPARED_TTL_MS) return hit.pending;
  const pending = find(anime, season, lang, episode, cartoon);
  prepared.set(key, { at: Date.now(), pending });
  pending.then((r) => r.sources.length === 0 && prepared.get(key)?.pending === pending && prepared.delete(key));
  return pending;
}

/** Prepare the episode about to be played (« Regarder », the next one) in the background. */
export function prepareEpisode(anime: SourceAnime, season: number, lang: Lang, episode: number, cartoon: boolean) {
  void episodeSources(anime, season, lang, episode, cartoon);
}
