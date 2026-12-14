/**
 * AniList has one entry per season (« Assassination Classroom », « … Second Season »); TMDB has
 * one show with seasons, which the anime page lists. Seasons are matched by air date.
 * Pure module (no imports) so `node --test` can load it.
 */

export type FuzzyDate = { year?: number | null; month?: number | null; day?: number | null } | null | undefined;
export type TmdbSeason = { season_number: number; air_date?: string | null };
export type Relation = { relationType: string; node: { format?: string | null; startDate?: FuzzyDate } };

/** AniList and TMDB dates can differ by a few weeks (pre-airing, time zones). */
const TOLERANCE_DAYS = 45;
const DAY = 86_400_000;
const SEASON_FORMATS = ['TV', 'TV_SHORT', 'ONA'];

function time(d: FuzzyDate): number | null {
  if (!d?.year || !d.month) return null;
  return Date.UTC(d.year, d.month - 1, d.day ?? 1);
}

/** The TMDB season that started with this AniList entry (closest air date, within 45 days), or null. */
export function matchingSeason(seasons: TmdbSeason[], start: FuzzyDate): number | null {
  const t = time(start);
  if (t === null) return null;
  let best: { n: number; gap: number } | null = null;
  for (const s of seasons) {
    if (!s.air_date) continue;
    const gap = Math.abs(Date.parse(s.air_date) - t);
    if (gap <= TOLERANCE_DAYS * DAY && (!best || gap < best.gap)) best = { n: s.season_number, gap };
  }
  return best?.n ?? null;
}

/** A sequel / prequel season that the page already lists as one of its seasons (hidden from relations). */
export function isListedSeason(edge: Relation, seasons: TmdbSeason[]): boolean {
  return (
    seasons.length > 1 &&
    (edge.relationType === 'SEQUEL' || edge.relationType === 'PREQUEL') &&
    SEASON_FORMATS.includes(edge.node.format ?? '') &&
    matchingSeason(seasons, edge.node.startDate) !== null
  );
}

/** Season markers AniList puts after the show's name (« Second Season », « Season 3 Part 2 », « II »…). */
const SEASON_SUFFIX =
  /(?:\s*:)?\s+(?:(?:the\s+)?(?:final|\d+(?:st|nd|rd|th)|second|third|fourth|fifth|sixth)\s+season|season\s*\d+|part\s*\d+|cour\s*\d+|II|III|IV|V|VI)\b.*$/i;

/** The show's title without the season marker, for TMDB (which has one show with seasons). */
export function showTitle(title: string): string {
  const stripped = title.replace(SEASON_SUFFIX, '').trim();
  return stripped || title;
}

export type TmdbShow = { id: number; name?: string; original_name?: string; original_language?: string; origin_country?: string[]; vote_count?: number };

const plain = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9぀-ヿ一-鿿]+/g, '');

/**
 * The TMDB search result for an anime: among Japanese shows, the one named exactly like the title
 * (« Naruto », not « Naruto Shippuden »), else the most voted (TMDB lists spin-offs and specials
 * before « L'Attaque des Titans » for « Attack on Titan »). No Japanese show: the first result.
 */
export function pickShow<T extends TmdbShow>(results: T[], title: string): T | null {
  const japanese = results.filter((r) => r.original_language === 'ja' || r.origin_country?.includes('JP'));
  if (japanese.length === 0) return results[0] ?? null;
  const t = plain(title);
  return (
    japanese.find((r) => plain(r.name) === t || plain(r.original_name) === t) ??
    japanese.reduce((best, r) => ((r.vote_count ?? 0) > (best.vote_count ?? 0) ? r : best))
  );
}

/** A later part of the last season can come this long after its start (AoT Final Season: 13 months). */
const LAST_SEASON_SPAN_DAYS = 550;

/**
 * Season the page opens on for an AniList entry: the matching season, else the one in progress at
 * its start (« Season 3 Part 2 » → season 3), else 1.
 */
export function openingSeason(seasons: TmdbSeason[], start: FuzzyDate): number {
  const exact = matchingSeason(seasons, start);
  if (exact !== null) return exact;
  const t = time(start);
  if (t === null) return 1;
  const dated = seasons
    .filter((s) => s.air_date)
    .map((s) => ({ n: s.season_number, at: Date.parse(s.air_date!) }))
    .sort((a, b) => a.at - b.at);
  const i = dated.findLastIndex((s) => s.at <= t);
  if (i < 0) return 1;
  const isLast = i === dated.length - 1;
  return !isLast || t - dated[i].at <= LAST_SEASON_SPAN_DAYS * DAY ? dated[i].n : 1;
}

export type ExtraEdge = {
  relationType: string;
  node: { id: number; type?: string | null; format?: string | null; title: { romaji?: string | null; english?: string | null }; startDate?: FuzzyDate };
};
export type ExtraEntry = { id: number; label: string; title: string };

const EXTRA_LABELS: Record<string, string> = { MOVIE: 'Film', OVA: 'OVA', SPECIAL: 'Spécial' };
const kind = (e: ExtraEdge) => Object.keys(EXTRA_LABELS).indexOf(e.node.format ?? '');
/** Same story (not spin-offs, character cameos, music videos…). */
const EXTRA_RELATIONS = ['SEQUEL', 'PREQUEL', 'SIDE_STORY', 'SUMMARY', 'ALTERNATIVE', 'PARENT'];

/**
 * Films, then OVAs, then specials of the show, listed after its seasons (« S1 · S2 · Film »),
 * oldest first within each kind. Several of a kind are numbered (« Film 1 », « Film 2 »).
 */
export function extraEntries(edges: ExtraEdge[] | null | undefined): ExtraEntry[] {
  const kept = (edges ?? [])
    .filter((e) => (e.node.type ?? 'ANIME') === 'ANIME' && EXTRA_RELATIONS.includes(e.relationType) && EXTRA_LABELS[e.node.format ?? ''])
    .sort((a, b) => kind(a) - kind(b) || (time(a.node.startDate) ?? Infinity) - (time(b.node.startDate) ?? Infinity));
  const total: Record<string, number> = {};
  for (const e of kept) total[e.node.format!] = (total[e.node.format!] ?? 0) + 1;
  const seen: Record<string, number> = {};
  return kept.map((e) => {
    const f = e.node.format!;
    seen[f] = (seen[f] ?? 0) + 1;
    return {
      id: e.node.id,
      label: total[f] > 1 ? `${EXTRA_LABELS[f]} ${seen[f]}` : EXTRA_LABELS[f],
      title: e.node.title.english || e.node.title.romaji || '',
    };
  });
}

export type DatedEpisode = { air_date?: string | null };

/** A pause this long between two episodes starts a new season (a mid-season break is ~1 month). */
const SEASON_GAP_DAYS = 90;
/** Smallest season: a lone late episode or special does not make one. */
const MIN_SEASON_EPISODES = 4;

/**
 * TMDB sometimes keeps a whole show in one season (« Oshi no Ko »: 35 episodes in « Saison 1 »,
 * while AniList, Anime-Sama and fans count 3 seasons). Index of each season's first episode, cut at
 * the long pauses between broadcasts: [0, 11, 24] for Oshi no Ko, [0] when there is none.
 */
export function seasonBreaks(episodes: DatedEpisode[]): number[] {
  const breaks = [0];
  let prev: number | null = null;
  episodes.forEach((e, i) => {
    const at = e.air_date ? Date.parse(e.air_date) : NaN;
    if (Number.isNaN(at)) return; // undated (not aired yet): stays in the current season
    if (prev !== null && at - prev >= SEASON_GAP_DAYS * DAY && i - breaks[breaks.length - 1] >= MIN_SEASON_EPISODES) breaks.push(i);
    prev = at;
  });
  // The last season must be long enough too, else it goes back into the previous one.
  if (breaks.length > 1 && episodes.length - breaks[breaks.length - 1] < MIN_SEASON_EPISODES) breaks.pop();
  return breaks;
}

/** The seasons made by `seasonBreaks`, shaped like TMDB's. */
export function splitSeasons(episodes: DatedEpisode[], breaks: number[]) {
  return breaks.map((start, i) => {
    const end = breaks[i + 1] ?? episodes.length;
    return { season_number: i + 1, name: `Saison ${i + 1}`, episode_count: end - start, air_date: episodes[start]?.air_date ?? null };
  });
}

/** Episodes of one of those seasons, numbered from 1. */
export function seasonSlice<T extends { episode_number: number }>(episodes: T[], breaks: number[], season: number): T[] {
  const start = breaks[season - 1];
  if (start === undefined) return [];
  const end = breaks[season] ?? episodes.length;
  return episodes.slice(start, end).map((e, i) => ({ ...e, episode_number: i + 1, season_number: season }));
}
