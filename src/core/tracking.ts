/** List tracking rules (statuses, auto-progress, profile blocks). Pure: no `@/` imports, testable with `node --test`. */

export type ListStatus = 'planned' | 'watching' | 'paused' | 'completed' | 'dropped';

export const LIST_STATUSES: ListStatus[] = ['planned', 'watching', 'paused', 'completed', 'dropped'];

export const STATUS_LABELS: Record<ListStatus, string> = {
  planned: 'À voir',
  watching: 'En cours',
  paused: 'En pause',
  completed: 'Terminé',
  dropped: 'Abandonné',
};

export const isListStatus = (v: unknown): v is ListStatus => typeof v === 'string' && (LIST_STATUSES as string[]).includes(v);

/** Status after an episode crosses the "watched" threshold. Completed / dropped are left alone. */
export function nextStatusOnWatched(current: ListStatus | null): ListStatus | null {
  if (current === 'watching' || current === 'completed' || current === 'dropped') return current;
  return 'watching';
}

/**
 * True when (season, episode) is the very last episode of a finished anime:
 * last episode of the last TMDB season (specials, season 0, ignored), or AniList's episode count without TMDB seasons.
 */
export function isFinalEpisode(args: {
  anilistStatus?: string | null;
  tmdbSeasons?: { season_number: number; episode_count?: number }[] | null;
  anilistEpisodes?: number | null;
  season: number;
  episode: number;
}): boolean {
  if (args.anilistStatus !== 'FINISHED') return false;
  const seasons = (args.tmdbSeasons ?? []).filter((s) => s.season_number > 0);
  if (seasons.length > 0) {
    const last = seasons.reduce((a, b) => (b.season_number > a.season_number ? b : a));
    return !!last.episode_count && args.season === last.season_number && args.episode === last.episode_count;
  }
  return !!args.anilistEpisodes && args.season === 1 && args.episode === args.anilistEpisodes;
}

// ───────── Profile blocks ─────────
export type BlockId = 'stats' | 'top' | 'favorite' | 'watching' | 'completed' | 'top_rated' | 'episode_ratings' | 'planned';
export type Block = { id: BlockId; visible: boolean };
export type ListId = Exclude<BlockId, 'stats'>;

export const DEFAULT_BLOCKS: Block[] = [
  { id: 'stats', visible: true },
  { id: 'top', visible: true },
  { id: 'favorite', visible: true },
  { id: 'watching', visible: true },
  { id: 'completed', visible: true },
  { id: 'top_rated', visible: true },
  { id: 'episode_ratings', visible: true },
  { id: 'planned', visible: false },
];

export const BLOCK_LABELS: Record<BlockId, string> = {
  stats: 'Statistiques',
  top: 'Top',
  favorite: 'Favoris',
  watching: 'En cours',
  completed: 'Terminés',
  top_rated: 'Mieux notés',
  episode_ratings: 'Notes d’épisodes',
  planned: 'À voir',
};

/**
 * Accepts `{ blocks: [...] }` or the array itself; keeps valid order and drops unknown ones.
 * A missing block goes right after the block before it in DEFAULT_BLOCKS, else right before the one after it, else last.
 */
export function normalizeBlocks(raw: unknown): Block[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { blocks?: unknown }).blocks) ? (raw as { blocks: unknown[] }).blocks : null;
  if (!list) return DEFAULT_BLOCKS.map((b) => ({ ...b }));
  const known = new Set(DEFAULT_BLOCKS.map((b) => b.id));
  const out: Block[] = [];
  for (const item of list) {
    const id = (item as { id?: unknown })?.id;
    if (typeof id !== 'string' || !known.has(id as BlockId) || out.some((b) => b.id === id)) continue;
    out.push({ id: id as BlockId, visible: !!(item as { visible?: unknown }).visible });
  }
  DEFAULT_BLOCKS.forEach((d, i) => {
    if (out.some((b) => b.id === d.id)) return;
    const before = i > 0 ? out.findIndex((b) => b.id === DEFAULT_BLOCKS[i - 1].id) : -1;
    const after = i < DEFAULT_BLOCKS.length - 1 ? out.findIndex((b) => b.id === DEFAULT_BLOCKS[i + 1].id) : -1;
    const at = before >= 0 ? before + 1 : after >= 0 ? after : out.length;
    out.splice(at, 0, { ...d });
  });
  return out;
}

// ───────── Top (ordered pick among favorites, stored in profiles.visibility.top) ─────────
export const TOP_SIZES = [3, 5, 10, 50, 100] as const;
export type TopSize = (typeof TOP_SIZES)[number];
export const DEFAULT_TOP_SIZE: TopSize = 10;
export type TopList = { size: TopSize; ids: number[] };

export const isTopSize = (v: unknown): v is TopSize => (TOP_SIZES as readonly unknown[]).includes(v);

/** Lenient read: bad size → 10, non-integer and duplicate ids dropped, cut to size. */
export function readTop(raw: unknown): TopList {
  const r = raw && typeof raw === 'object' ? (raw as { size?: unknown; ids?: unknown }) : {};
  const size = isTopSize(r.size) ? r.size : DEFAULT_TOP_SIZE;
  const ids: number[] = [];
  for (const id of Array.isArray(r.ids) ? r.ids : []) if (Number.isInteger(id) && !ids.includes(id as number)) ids.push(id as number);
  return { size, ids: ids.slice(0, size) };
}

/** Appends at the bottom; no-op when full or already in. */
export const topAdd = (t: TopList, id: number): TopList => (t.ids.includes(id) || t.ids.length >= t.size ? t : { ...t, ids: [...t.ids, id] });
export const topRemove = (t: TopList, id: number): TopList => ({ ...t, ids: t.ids.filter((x) => x !== id) });
export function topMove(t: TopList, index: number, d: -1 | 1): TopList {
  const j = index + d;
  if (index < 0 || index >= t.ids.length || j < 0 || j >= t.ids.length) return t;
  const ids = [...t.ids];
  [ids[index], ids[j]] = [ids[j], ids[index]];
  return { ...t, ids };
}
/** Shrinking drops the last ones from the top (they stay favorites). */
export const topResize = (t: TopList, size: TopSize): TopList => ({ size, ids: t.ids.slice(0, size) });

/** Next value of profiles.visibility: the patch wins, the rest of the current value is kept. */
export function mergeVisibility(current: unknown, patch: { blocks?: Block[]; top?: TopList }): { blocks: Block[]; top?: TopList } {
  const cur = current && typeof current === 'object' ? (current as { top?: unknown }) : {};
  const blocks = patch.blocks ?? normalizeBlocks(current);
  const top = patch.top ?? (cur.top ? readTop(cur.top) : undefined);
  return top ? { blocks, top } : { blocks };
}

// ───────── « Tout voir » pages ─────────
export const LIST_SLUGS: Record<ListId, string> = {
  top: 'top',
  favorite: 'favoris',
  watching: 'en-cours',
  completed: 'termines',
  top_rated: 'mieux-notes',
  episode_ratings: 'notes-episodes',
  planned: 'a-voir',
};

export function listFromSlug(slug: string): ListId | null {
  const hit = (Object.entries(LIST_SLUGS) as [ListId, string][]).find(([, s]) => s === slug);
  return hit ? hit[0] : null;
}
