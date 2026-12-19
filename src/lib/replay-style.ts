/**
 * What makes each viewer's replay their own: palette, order of the colors, wording and « profil ».
 * The same seed (account + year) always gives the same replay. Pure module, testable with `node --test`.
 */
import type { Summary } from './watch-stats.ts';

// ───────── Seeded draw ─────────
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32: a small, well-spread generator (0 ≤ n < 1). */
export function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── Palettes ─────────
/** One flat screen color with its text color and its accent (figures, petals, bars). */
export interface Ground {
  bg: string;
  ink: string;
  accent: string;
}

export interface ReplayTheme {
  id: string;
  grounds: [Ground, Ground, Ground];
}

/** Flat colors only. Contrast (ink ≥ 7, accent ≥ 3 on its ground) is checked by the tests. */
export const THEMES: ReplayTheme[] = [
  { id: 'hanami', grounds: [g('#F7C9D8', '#4A1230', '#B3134F'), g('#5C1636', '#FFE9F0', '#FF9DBF'), g('#FFF3EE', '#4A1230', '#D6336C')] },
  { id: 'yozakura', grounds: [g('#141B3C', '#EEF0FF', '#FF9DBF'), g('#FFB7CE', '#1A2048', '#3B3FA0'), g('#2A3470', '#EEF0FF', '#FFC3D6')] },
  { id: 'matcha', grounds: [g('#DDE7C4', '#23351C', '#46702A'), g('#2C4424', '#F0F6E2', '#F5A9BF'), g('#F6F3E4', '#2C4424', '#B83A63')] },
  { id: 'umi', grounds: [g('#0E4658', '#E8F7FA', '#FFC2A1'), g('#CDE9EC', '#0D3B4C', '#0F6E84'), g('#F9E4D8', '#0D3B4C', '#B4472A')] },
  { id: 'momiji', grounds: [g('#FBE3CC', '#4A1A12', '#B93A1A'), g('#3B1410', '#FFE8DA', '#FF9A6B'), g('#8C2413', '#FFF4EA', '#FFC98A')] },
  { id: 'fuji', grounds: [g('#D9CDF2', '#2E1C5A', '#6A3FB5'), g('#36215F', '#F1EBFF', '#F7B5D0'), g('#F6F0FB', '#2E1C5A', '#A63A86')] },
  { id: 'sumi', grounds: [g('#F2EFE8', '#1B1B1D', '#C4274B'), g('#1B1B1D', '#F4F1EA', '#FF8FB1'), g('#8E1835', '#FFF3F5', '#FFC2D0')] },
  { id: 'yuzu', grounds: [g('#F6CF4B', '#3A2A05', '#8A3B12'), g('#3D2E0A', '#FFF5D6', '#F6CF4B'), g('#FFF6DC', '#3A2A05', '#A8480F')] },
];

function g(bg: string, ink: string, accent: string): Ground {
  return { bg, ink, accent };
}

const ORDERS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;

// ───────── Wording ─────────
const INTRO = ['Votre année sur SAKURA', 'Place au générique', 'Retour sur vos épisodes', 'Votre année, sans passer l’opening', 'Précédemment, dans votre année'];
const TIME_BEFORE = ['Vous avez passé', 'Au compteur', 'Cette année, c’était', 'Temps passé devant vos animes', 'En tout, vous avez regardé'];
const FIRST = ['L’anime de votre année', 'Celui que vous n’avez pas lâché', 'Votre numéro un', 'Votre valeur sûre', 'Tête d’affiche'];
const TOP = ['Vos animes les plus regardés', 'Votre classement', 'Votre programme de l’année', 'Ceux qui ont compté'];
const GENRE = ['Votre genre, c’est', 'Vous revenez toujours vers', 'Votre terrain préféré', 'S’il fallait n’en garder qu’un'];
const RECORD = ['Votre plus grosse journée', 'Le record de l’année', 'Votre jour le plus anime'];
/** Only for a day that was really long. */
const LONG_RECORD = ['Ce jour-là, vous n’avez pas compté', 'Une journée bien remplie'];
const END = ['Fin de saison', 'Votre année', 'Générique de fin', 'À l’année prochaine'];
const NEXT = ['Suivant', 'Et ensuite ?', 'La suite', 'Continuer'];
const PARTS = {
  matin: ['Un épisode avec le petit-déjeuner.', 'Avant tout le monde.', 'Le réveil a du bon.'],
  'après-midi': ['Les meilleures pauses durent 24 minutes.', 'La sieste attendra.', 'Le bon moment pour un épisode.'],
  soir: ['La journée se finit sur un générique.', 'Le rendez-vous d’après dîner.', 'Lumières éteintes, épisode lancé.'],
  nuit: ['« Encore un et je dors. »', 'Le réveil vous en veut encore.', 'La ville dort, pas vous.'],
} as const;

/** A comparison that is true for this viewer's hours. */
export function timeFacts(seconds: number): string[] {
  const h = seconds / 3600;
  const n = (x: number) => Math.round(x).toLocaleString('fr-FR');
  const out: string[] = [];
  if (h >= 48) out.push(`Soit ${n(h / 24)} jours entiers.`);
  if (h >= 28) out.push(`De quoi faire ${n(h / 14)} vols Paris–Tokyo.`);
  if (h >= 6) out.push(`Autant que ${n(h / 2)} films.`);
  if (h < 6) out.push('Peu d’épisodes, mais bien choisis.', 'Un début prometteur.', 'La suite s’annonce bien.');
  return out;
}

export interface Persona {
  name: string;
  /** Why: always a figure from the viewer's own year. */
  why: string;
}

/** « Profil » of the year: the most remarkable trait of the data, not a draw. */
export function persona(s: Summary, part: keyof typeof PARTS): Persona {
  const n = s.anime.length;
  const share = s.seconds ? (s.anime[0]?.seconds ?? 0) / s.seconds : 0;
  if (s.bestDay && s.bestDay.episodes >= 8) return { name: 'Cœur de marathon', why: `${s.bestDay.episodes} épisodes en une seule journée.` };
  if (s.streak >= 7) return { name: 'Force tranquille', why: `${s.streak} jours d’affilée avec un épisode.` };
  if (n >= 3 && share >= 0.5) return { name: 'Cœur fidèle', why: `${Math.round(share * 100)} % de votre temps pour un seul anime.` };
  if (n >= 12) return { name: 'Âme voyageuse', why: `${n} animes différents cette année.` };
  if (part === 'nuit') return { name: 'Âme nocturne', why: 'C’est la nuit que vous regardez le plus.' };
  if (part === 'matin') return { name: 'Âme matinale', why: 'C’est le matin que vous regardez le plus.' };
  if (s.episodes >= 5 && s.finished / s.episodes >= 0.9) return { name: 'Jusqu’au générique', why: `${s.finished} épisodes terminés sur ${s.episodes} lancés.` };
  return { name: 'Regard curieux', why: n > 1 ? `${n} animes lancés cette année.` : 'Un anime, et toute la place pour la suite.' };
}

export interface ReplayStyle {
  theme: ReplayTheme;
  /** Color of the nth screen. */
  ground: (screen: number) => Ground;
  text: {
    intro: string;
    timeBefore: string;
    timeAfter: string;
    first: string;
    top: string;
    genre: string;
    moment: string;
    record: string;
    end: string;
    next: string;
  };
}

export function replayStyle(seed: string, s: Pick<Summary, 'seconds' | 'bestDay'>, part: keyof typeof PARTS): ReplayStyle {
  const random = seededRandom(hashSeed(seed));
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const theme = pick(THEMES);
  const order = pick(ORDERS);
  return {
    theme,
    ground: (i) => theme.grounds[order[i % 3]],
    text: {
      intro: pick(INTRO),
      timeBefore: pick(TIME_BEFORE),
      timeAfter: pick(timeFacts(s.seconds)),
      first: pick(FIRST),
      top: pick(TOP),
      genre: pick(GENRE),
      moment: pick(PARTS[part]),
      record: pick((s.bestDay?.seconds ?? 0) >= 2 * 3600 ? [...RECORD, ...LONG_RECORD] : RECORD),
      end: pick(END),
      next: pick(NEXT),
    },
  };
}

/** Account id, or the first episode of the year without one: stable while the year goes on. */
export const replaySeed = (userId: string | null | undefined, year: number, first?: { animeId: number; season: number; episode: number }) =>
  `${userId ?? `${first?.animeId}:${first?.season}:${first?.episode}`}:${year}`;
