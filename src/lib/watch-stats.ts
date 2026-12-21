/**
 * Watch time and yearly replay, computed from the playback positions already saved per episode
 * (store `progress` / table `episode_progress`). Pure module (no imports) so `node --test` can load it.
 *
 * Each episode counts once, for the position reached, on the day it was last watched: a rewatch
 * isn't added, and an episode spread over two days belongs to the second one.
 */

export interface WatchedEpisode {
  animeId: number;
  season: number;
  episode: number;
  /** Position reached, in seconds. */
  seconds: number;
  /** Epoch ms of the last playback. */
  at: number;
  /** Past 90 % (same rule as the rest of the site). */
  finished: boolean;
}

type Progress = { time: number; duration: number; updatedAt: number };

/** Opened by mistake: not counted. */
const MIN_SECONDS = 30;

export function watchedEpisodes(progress: Record<string, Progress>): WatchedEpisode[] {
  const out: WatchedEpisode[] = [];
  for (const [key, p] of Object.entries(progress)) {
    const [animeId, season, episode] = key.split(':').map(Number);
    const seconds = p.duration > 0 ? Math.min(p.time, p.duration) : p.time;
    if (!animeId || !Number.isFinite(seconds) || seconds < MIN_SECONDS) continue;
    out.push({ animeId, season, episode, seconds, at: p.updatedAt, finished: p.duration > 0 && p.time / p.duration >= 0.9 });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Local midnight of a date. */
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** Local calendar day, comparable across DST changes. */
const dayNumber = (ms: number) => {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

export type Period = 'week' | 'month' | 'year' | 'all';

export interface Bucket {
  start: number;
  /** Exclusive. */
  end: number;
  seconds: number;
  episodes: number;
}

/** Bars of a period: days (7 / 30 last days) or months (this year / every month since the first episode). */
export function buckets(list: WatchedEpisode[], period: Period, now = new Date()): Bucket[] {
  const edges: number[] = [];
  if (period === 'week' || period === 'month') {
    const days = period === 'week' ? 7 : 30;
    const today = dayStart(now);
    for (let i = days - 1; i >= -1; i--) edges.push(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i).getTime());
  } else {
    const first = new Date(list[0]?.at ?? now.getTime());
    const from = period === 'year' ? new Date(now.getFullYear(), 0, 1) : new Date(first.getFullYear(), first.getMonth(), 1);
    const last = period === 'year' ? new Date(now.getFullYear(), 12, 1) : new Date(now.getFullYear(), now.getMonth() + 1, 1);
    for (let d = from; d <= last; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) edges.push(d.getTime());
  }
  const out = edges.slice(0, -1).map((start, i) => ({ start, end: edges[i + 1], seconds: 0, episodes: 0 }));
  for (const e of list) {
    const b = out.find((x) => e.at >= x.start && e.at < x.end);
    if (!b) continue;
    b.seconds += e.seconds;
    b.episodes += 1;
  }
  return out;
}

export interface AnimeTotal {
  animeId: number;
  seconds: number;
  episodes: number;
}

export interface Summary {
  seconds: number;
  /** Episodes started (30 s or more). */
  episodes: number;
  finished: number;
  activeDays: number;
  /** Longest run of consecutive days. */
  streak: number;
  bestDay: { at: number; seconds: number; episodes: number } | null;
  /** Most watched first. */
  anime: AnimeTotal[];
  /** Seconds per hour of the day (0–23), device time. */
  hours: number[];
}

export function summarize(list: WatchedEpisode[]): Summary {
  const days = new Map<number, { at: number; seconds: number; episodes: number }>();
  const anime = new Map<number, AnimeTotal>();
  const hours = new Array<number>(24).fill(0);
  let seconds = 0;
  for (const e of list) {
    seconds += e.seconds;
    hours[new Date(e.at).getHours()] += e.seconds;
    const n = dayNumber(e.at);
    const day = days.get(n) ?? { at: e.at, seconds: 0, episodes: 0 };
    day.seconds += e.seconds;
    day.episodes += 1;
    days.set(n, day);
    const a = anime.get(e.animeId) ?? { animeId: e.animeId, seconds: 0, episodes: 0 };
    a.seconds += e.seconds;
    a.episodes += 1;
    anime.set(e.animeId, a);
  }
  let streak = 0;
  let run = 0;
  let prev = NaN;
  for (const n of [...days.keys()].sort((a, b) => a - b)) {
    run = n === prev + 1 ? run + 1 : 1;
    prev = n;
    streak = Math.max(streak, run);
  }
  let bestDay: Summary['bestDay'] = null;
  for (const d of days.values()) if (!bestDay || d.seconds > bestDay.seconds) bestDay = d;
  return {
    seconds,
    episodes: list.length,
    finished: list.filter((e) => e.finished).length,
    activeDays: days.size,
    streak,
    bestDay,
    anime: [...anime.values()].sort((a, b) => b.seconds - a.seconds),
    hours,
  };
}

export const between = (list: WatchedEpisode[], start: number, end: number) => list.filter((e) => e.at >= start && e.at < end);
export const inYear = (list: WatchedEpisode[], year: number) => between(list, new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime());

/** When viewers watch: the part of the day with the most time. */
export function dayPart(hours: number[]): 'matin' | 'après-midi' | 'soir' | 'nuit' {
  const sum = (from: number, to: number) => hours.slice(from, to).reduce((a, b) => a + b, 0);
  const parts = [
    ['matin', sum(6, 12)],
    ['après-midi', sum(12, 18)],
    ['soir', sum(18, 24)],
    ['nuit', sum(0, 6)],
  ] as const;
  return parts.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** « 12 h 05 », « 48 min ». */
export function formatWatchTime(seconds: number): string {
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h.toLocaleString('fr-FR')} h ${String(m).padStart(2, '0')}` : `${h.toLocaleString('fr-FR')} h`;
}

// ───────── Replay ─────────
/** The year's replay opens on 20 December and closes at the end of 1 January, every year. */
export const REPLAY_MONTH = 11;
export const REPLAY_DAY = 20;

export const replayOpensAt = (year: number) => new Date(year, REPLAY_MONTH, REPLAY_DAY);
/** First instant it is closed: 2 January 00:00 of the next year. */
export const replayClosesAt = (year: number) => new Date(year + 1, 0, 2);

/** Year whose replay is open now (page, home card, stats link), or null outside the window. */
export function openReplayYear(now = new Date()): number | null {
  const y = now.getFullYear();
  if (now >= replayOpensAt(y)) return y;
  return now < replayClosesAt(y - 1) ? y - 1 : null;
}

const DAY_MS = 86_400_000;

/** Reminder popup before the replay closes: from 7 days left, then again from 3 days left. */
export function replayReminderDue(now = new Date()): { year: number; id: string; daysLeft: number } | null {
  const year = openReplayYear(now);
  if (year == null) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((replayClosesAt(year).getTime() - today.getTime()) / DAY_MS);
  if (daysLeft > 7) return null;
  return { year, id: `${year}-${daysLeft <= 3 ? 3 : 7}d`, daysLeft };
}

/** localStorage: year of the last replay opened (its reminders then stay quiet). */
export const REPLAY_VIEWED_KEY = 'replayViewed';
/** localStorage: id of the last reminder shown (`2026-7d`, `2026-3d`). */
export const REPLAY_REMINDER_KEY = 'replayReminderSeen';
