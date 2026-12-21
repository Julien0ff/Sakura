import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buckets, dayPart, formatWatchTime, inYear, openReplayYear, replayClosesAt, replayReminderDue, summarize, watchedEpisodes } from './watch-stats.ts';

const at = (y: number, m: number, d: number, h = 20) => new Date(y, m - 1, d, h).getTime();
const p = (time: number, updatedAt: number, duration = 1400) => ({ time, duration, updatedAt });

const list = watchedEpisodes({
  '10:1:1': p(1400, at(2026, 12, 1)),
  '10:1:2': p(1390, at(2026, 12, 2)),
  '10:1:3': p(600, at(2026, 12, 3)),
  '-5:2:1': p(1400, at(2026, 12, 3, 23)),
  '10:1:4': p(5, at(2026, 12, 4)), // opened by mistake
  '7:1:1': p(9999, at(2025, 12, 31, 23)), // position past the end: capped
});

test('watchedEpisodes: keys, cap at the duration, misclicks dropped, oldest first', () => {
  assert.equal(list.length, 5);
  assert.deepEqual(list[0], { animeId: 7, season: 1, episode: 1, seconds: 1400, at: at(2025, 12, 31, 23), finished: true });
  assert.equal(list.at(-1)?.animeId, -5);
});

test('summarize: totals, streak, best day, ranking', () => {
  const s = summarize(inYear(list, 2026));
  assert.equal(s.seconds, 1400 + 1390 + 600 + 1400);
  assert.equal(s.episodes, 4);
  assert.equal(s.finished, 3);
  assert.equal(s.activeDays, 3);
  assert.equal(s.streak, 3);
  assert.equal(s.bestDay?.seconds, 2000);
  assert.deepEqual(s.anime.map((a) => a.animeId), [10, -5]);
  assert.equal(dayPart(s.hours), 'soir');
  assert.equal(summarize([]).bestDay, null);
});

test('summarize: a streak crosses the new year and breaks on a missed day', () => {
  const l = watchedEpisodes({ '1:1:1': p(100, at(2025, 12, 31)), '1:1:2': p(100, at(2026, 1, 1)), '1:1:3': p(100, at(2026, 1, 3)) });
  assert.equal(summarize(l).streak, 2);
});

test('buckets: 7 / 30 days, 12 months, every month since the start', () => {
  const now = new Date(2026, 11, 3, 23, 30);
  const week = buckets(list, 'week', now);
  assert.equal(week.length, 7);
  assert.equal(week[6].seconds, 2000);
  assert.equal(week[6].episodes, 2);
  assert.equal(buckets(list, 'month', now).length, 30);
  const year = buckets(list, 'year', now);
  assert.equal(year.length, 12);
  assert.equal(year[11].episodes, 4);
  assert.equal(buckets(list, 'all', now).length, 13);
  assert.equal(buckets([], 'all', now).length, 1);
});

test('replay: open from 20 December to 1 January 23:59, closed the rest of the year', () => {
  assert.equal(openReplayYear(new Date(2026, 11, 19, 23, 59)), null);
  assert.equal(openReplayYear(new Date(2026, 11, 20)), 2026);
  assert.equal(openReplayYear(new Date(2026, 11, 31, 23, 59)), 2026);
  assert.equal(openReplayYear(new Date(2027, 0, 1, 23, 59, 59)), 2026);
  assert.equal(openReplayYear(new Date(2027, 0, 2)), null);
  assert.equal(openReplayYear(new Date(2027, 5, 1)), null);
  assert.equal(replayClosesAt(2026).getTime(), new Date(2027, 0, 2).getTime());
});

test('replay reminders: one week before the end (26 Dec), then 3 days before (30 Dec)', () => {
  assert.equal(replayReminderDue(new Date(2026, 11, 25, 23, 59)), null);
  assert.deepEqual(replayReminderDue(new Date(2026, 11, 26)), { year: 2026, id: '2026-7d', daysLeft: 7 });
  assert.deepEqual(replayReminderDue(new Date(2026, 11, 29, 23)), { year: 2026, id: '2026-7d', daysLeft: 4 });
  assert.deepEqual(replayReminderDue(new Date(2026, 11, 30)), { year: 2026, id: '2026-3d', daysLeft: 3 });
  assert.deepEqual(replayReminderDue(new Date(2027, 0, 1, 12)), { year: 2026, id: '2026-3d', daysLeft: 1 });
  assert.equal(replayReminderDue(new Date(2027, 0, 2)), null);
});

test('formatWatchTime', () => {
  assert.equal(formatWatchTime(48 * 60), '48 min');
  assert.equal(formatWatchTime(3600), '1 h');
  assert.equal(formatWatchTime(12 * 3600 + 300), '12 h 05');
});
