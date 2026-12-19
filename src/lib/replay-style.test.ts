import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, persona, replayStyle, timeFacts } from './replay-style.ts';
import type { Summary } from './watch-stats.ts';

const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('every palette stays readable', () => {
  for (const t of THEMES) {
    for (const c of t.grounds) {
      assert.ok(contrast(c.ink, c.bg) >= 7, `${t.id} ${c.bg} ink ${contrast(c.ink, c.bg).toFixed(1)}`);
      assert.ok(contrast(c.accent, c.bg) >= 3, `${t.id} ${c.bg} accent ${contrast(c.accent, c.bg).toFixed(1)}`);
    }
  }
});

test('replayStyle: same viewer, same replay; viewers get different ones', () => {
  const look = (id: string) => {
    const s = replayStyle(id, { seconds: 200_000, bestDay: null }, 'soir');
    return JSON.stringify([s.theme.id, s.ground(0).bg, s.ground(1).bg, s.text]);
  };
  assert.equal(look('user-a:2026'), look('user-a:2026'));
  const all = new Set(Array.from({ length: 500 }, (_, i) => look(`user-${i}:2026`)));
  assert.ok(all.size >= 498, `${all.size} / 500`);
  const themes = new Set(Array.from({ length: 200 }, (_, i) => replayStyle(`user-${i}`, { seconds: 1, bestDay: null }, 'nuit').theme.id));
  assert.equal(themes.size, THEMES.length);
});

test('timeFacts: only comparisons that hold', () => {
  assert.ok(timeFacts(3600).every((t) => !/\d/.test(t)));
  assert.deepEqual(timeFacts(10 * 3600), ['Autant que 5 films.']);
  assert.ok(timeFacts(56 * 3600).includes('De quoi faire 4 vols Paris–Tokyo.'));
});

test('persona comes from the data', () => {
  const s = (p: Partial<Summary>): Summary => ({ seconds: 100, episodes: 4, finished: 1, activeDays: 2, streak: 1, bestDay: null, anime: [], hours: [], ...p });
  assert.equal(persona(s({ bestDay: { at: 0, seconds: 1, episodes: 10 } }), 'soir').name, 'Cœur de marathon');
  assert.equal(persona(s({ streak: 9 }), 'soir').why, '9 jours d’affilée avec un épisode.');
  assert.equal(persona(s({}), 'nuit').name, 'Âme nocturne');
  const anime = [70, 20, 10].map((seconds, animeId) => ({ animeId, seconds, episodes: 1 }));
  assert.equal(persona(s({ anime }), 'soir').why, '70 % de votre temps pour un seul anime.');
});
