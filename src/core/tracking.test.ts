import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BLOCKS, isFinalEpisode, listFromSlug, mergeVisibility, nextStatusOnWatched, normalizeBlocks, readTop, topAdd, topMove, topRemove, topResize } from './tracking.ts';
import { isTrophy } from '../lib/trophies.ts';

test('autoComplete: releasing anime never completes', () => {
  assert.equal(isFinalEpisode({ anilistStatus: 'RELEASING', tmdbSeasons: [{ season_number: 1, episode_count: 12 }], season: 1, episode: 12 }), false);
});

test('autoComplete: last episode of last season', () => {
  const tmdbSeasons = [{ season_number: 1, episode_count: 12 }, { season_number: 2, episode_count: 13 }];
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons, season: 2, episode: 13 }), true);
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons, season: 1, episode: 12 }), false);
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons, season: 2, episode: 12 }), false);
});

test('autoComplete: specials season is ignored', () => {
  const tmdbSeasons = [{ season_number: 0, episode_count: 5 }, { season_number: 1, episode_count: 12 }];
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons, season: 1, episode: 12 }), true);
});

test('autoComplete: no tmdb seasons uses anilist episodes', () => {
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons: [], anilistEpisodes: 24, season: 1, episode: 24 }), true);
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons: [], anilistEpisodes: 24, season: 1, episode: 23 }), false);
  assert.equal(isFinalEpisode({ anilistStatus: 'FINISHED', tmdbSeasons: [], anilistEpisodes: null, season: 1, episode: 1 }), false);
});

test('nextStatusOnWatched keeps completed', () => {
  assert.equal(nextStatusOnWatched('completed'), 'completed');
  assert.equal(nextStatusOnWatched('dropped'), 'dropped');
  assert.equal(nextStatusOnWatched('watching'), 'watching');
  assert.equal(nextStatusOnWatched(null), 'watching');
  assert.equal(nextStatusOnWatched('planned'), 'watching');
  assert.equal(nextStatusOnWatched('paused'), 'watching');
});

test('normalizeBlocks repairs input', () => {
  const out = normalizeBlocks([{ id: 'planned', visible: true }, { id: 'bogus', visible: true }]);
  assert.deepEqual(out[0], { id: 'planned', visible: true });
  assert.equal(out.length, DEFAULT_BLOCKS.length);
  assert.ok(!out.some((b) => (b.id as string) === 'bogus'));
  assert.deepEqual(out.slice(1).map((b) => b.id), DEFAULT_BLOCKS.filter((b) => b.id !== 'planned').map((b) => b.id));
  assert.deepEqual(normalizeBlocks('garbage'), DEFAULT_BLOCKS);
  assert.deepEqual(normalizeBlocks({ blocks: [{ id: 'stats', visible: false }] })[0], { id: 'stats', visible: false });
});

test('normalizeBlocks: a new block lands next to its neighbour (top after stats, before favorite)', () => {
  const out = normalizeBlocks([{ id: 'stats', visible: true }, { id: 'favorite', visible: false }, { id: 'completed', visible: true }]);
  assert.deepEqual(out.slice(0, 3).map((b) => b.id), ['stats', 'top', 'favorite']);
  assert.equal(out[1].visible, true);
  assert.equal(DEFAULT_BLOCKS[1].id, 'top');
});

test('readTop is lenient', () => {
  assert.deepEqual(readTop(undefined), { size: 10, ids: [] });
  assert.deepEqual(readTop({ size: 7, ids: [1, 1, 'x', 2, 2.5] }), { size: 10, ids: [1, 2] });
  assert.deepEqual(readTop({ size: 3, ids: [1, 2, 3, 4] }), { size: 3, ids: [1, 2, 3] });
  assert.deepEqual(readTop({ size: 100, ids: [-5] }), { size: 100, ids: [-5] });
});

test('top editing', () => {
  const full = { size: 3 as const, ids: [1, 2, 3] };
  assert.deepEqual(topAdd(full, 4), full);
  assert.deepEqual(topAdd({ size: 3, ids: [1] }, 1), { size: 3, ids: [1] });
  assert.deepEqual(topAdd({ size: 3, ids: [1] }, 9), { size: 3, ids: [1, 9] });
  assert.deepEqual(topRemove(full, 2), { size: 3, ids: [1, 3] });
  assert.deepEqual(topMove(full, 0, -1), full);
  assert.deepEqual(topMove(full, 2, 1), full);
  assert.deepEqual(topMove(full, 1, -1), { size: 3, ids: [2, 1, 3] });
  const ten = { size: 10 as const, ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
  assert.deepEqual(topResize(ten, 3), { size: 3, ids: [1, 2, 3] });
  assert.deepEqual(topResize(full, 50), { size: 50, ids: [1, 2, 3] });
});

test('mergeVisibility keeps what the patch leaves out', () => {
  const blocks = normalizeBlocks(undefined);
  const top = { size: 5 as const, ids: [7] };
  assert.deepEqual(mergeVisibility({ blocks, top }, { blocks: blocks.slice().reverse() }).top, top);
  assert.deepEqual(mergeVisibility({ blocks }, { top }).blocks, blocks);
  assert.deepEqual(mergeVisibility(null, { top }), { blocks: DEFAULT_BLOCKS, top });
});

test('list slugs', () => {
  assert.equal(listFromSlug('termines'), 'completed');
  assert.equal(listFromSlug('top'), 'top');
  assert.equal(listFromSlug('stats'), null);
  assert.equal(listFromSlug('x'), null);
});

test('isTrophy threshold and overrides', () => {
  assert.equal(isTrophy(1, 150000), true);
  assert.equal(isTrophy(1, 149999), false);
  assert.equal(isTrophy(1, null), false);
});
