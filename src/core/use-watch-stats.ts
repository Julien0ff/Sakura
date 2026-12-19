'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAniList } from '@/core/api/anilist';
import { useAuth } from '@/core/auth';
import { useAppStore, useHydrated, type EpisodeProgress } from '@/core/store';
import { tmdbIdOf } from '@/lib/cartoons';
import { supabase } from '@/lib/supabase';
import { watchedEpisodes, type WatchedEpisode } from '@/lib/watch-stats';

const PAGE = 1000;

/** Every position of the account: the device only keeps the 500 most recent (store › saveProgress). */
async function accountProgress(uid: string): Promise<Record<string, EpisodeProgress>> {
  const out: Record<string, EpisodeProgress> = {};
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!
      .from('episode_progress')
      .select('anime_id, season, episode, time, duration, updated_at')
      .eq('user_id', uid)
      .order('anime_id')
      .order('season')
      .order('episode')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const d of data) out[`${d.anime_id}:${d.season}:${d.episode}`] = { time: d.time, duration: d.duration, updatedAt: Date.parse(d.updated_at) };
    if (data.length < PAGE) return out;
  }
}

export interface WatchStats {
  ready: boolean;
  /** The account could not be read: only what this device knows. */
  partial: boolean;
  episodes: WatchedEpisode[];
}

/** Episodes watched on every device (signed in), or on this one. */
export function useWatchStats(): WatchStats {
  const hydrated = useHydrated();
  const { user, loading } = useAuth();
  const local = useAppStore((s) => s.progress);
  const { data: remote, isLoading, isError } = useQuery({
    queryKey: ['watch-stats', user?.id],
    enabled: !!user && !!supabase,
    queryFn: () => accountProgress(user!.id),
  });
  const episodes = useMemo(() => {
    const all = { ...remote };
    for (const [k, p] of Object.entries(local)) if (!all[k] || p.updatedAt > all[k].updatedAt) all[k] = p;
    return watchedEpisodes(all);
  }, [remote, local]);
  return { ready: hydrated && !loading && !isLoading, partial: isError, episodes };
}

export interface AnimeInfo {
  title: string;
  cover: string | null;
  color: string | null;
  genres: string[];
}

const INFO_QUERY = `
  query ($ids: [Int]) {
    Page(page: 1, perPage: 50) {
      media(id_in: $ids, type: ANIME) { id title { romaji english } coverImage { extraLarge color } genres }
    }
  }
`;

type Media = { id: number; title: { romaji?: string; english?: string }; coverImage?: { extraLarge?: string; color?: string | null }; genres?: string[] };

const GENRES_FR: Record<string, string> = {
  Adventure: 'Aventure',
  Comedy: 'Comédie',
  Drama: 'Drame',
  Fantasy: 'Fantastique',
  Horror: 'Horreur',
  'Mahou Shoujo': 'Magical girl',
  Music: 'Musique',
  Mystery: 'Mystère',
  Psychological: 'Psychologique',
  'Sci-Fi': 'Science-fiction',
  'Slice of Life': 'Tranche de vie',
  Sports: 'Sport',
  Supernatural: 'Surnaturel',
};

async function fetchInfo(ids: number[]): Promise<Record<number, AnimeInfo>> {
  const out: Record<number, AnimeInfo> = {};
  const anime = ids.filter((id) => id > 0);
  const chunks = Array.from({ length: Math.ceil(anime.length / 50) }, (_, i) => anime.slice(i * 50, i * 50 + 50));
  // allSettled: a refused request leaves some titles out, never the whole page.
  await Promise.allSettled([
    ...chunks.map(async (chunk) => {
      const res = await fetchAniList(INFO_QUERY, { ids: chunk });
      for (const m of (res?.Page?.media ?? []) as Media[]) {
        out[m.id] = {
          title: m.title.english || m.title.romaji || 'Sans titre',
          cover: m.coverImage?.extraLarge ?? null,
          color: m.coverImage?.color ?? null,
          genres: (m.genres ?? []).map((g) => GENRES_FR[g] ?? g),
        };
      }
    }),
    // « Séries animées » come from TMDB (negative ids).
    ...ids
      .filter((id) => id < 0)
      .slice(0, 20)
      .map(async (id) => {
        const res = await fetch(`/api/tmdb/tv/${tmdbIdOf(id)}?language=fr-FR`);
        if (!res.ok) return;
        const d = (await res.json()) as { name?: string; poster_path?: string | null };
        out[id] = { title: d.name ?? 'Sans titre', cover: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : null, color: null, genres: [] };
      }),
  ]);
  return out;
}

/** Titles, covers and genres (the positions only carry ids). Titles already saved on the device win. */
export function useAnimeInfo(ids: number[]): { info: Record<number, AnimeInfo>; loading: boolean } {
  const history = useAppStore((s) => s.history);
  const watchlist = useAppStore((s) => s.watchlist);
  const wanted = ids.slice(0, 200);
  const { data, isLoading } = useQuery({
    queryKey: ['watch-stats-info', wanted],
    enabled: wanted.length > 0,
    staleTime: 60 * 60 * 1000,
    queryFn: () => fetchInfo(wanted),
  });
  const info = useMemo(() => {
    const out: Record<number, AnimeInfo> = { ...data };
    for (const a of [...history, ...watchlist]) {
      const known = out[a.id];
      out[a.id] = { title: a.title || known?.title || 'Sans titre', cover: a.cover || known?.cover || null, color: a.color ?? known?.color ?? null, genres: known?.genres ?? [] };
    }
    return out;
  }, [data, history, watchlist]);
  return { info, loading: isLoading };
}
