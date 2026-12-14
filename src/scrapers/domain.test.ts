import { test } from 'node:test';
import assert from 'node:assert/strict';
import { movedOrigin } from './domain.ts';

const AS = /https?:\/\/(?:www\.)?anime-sama\.[a-z]{2,}/;

test('movedOrigin: the moving page of anime-sama.to points to anime-sama.tv', () => {
  const html = `<title>Anime-Sama : transfert vers anime-sama.tv</title><p>Anime-Sama déménage</p>
    <script>var TV = 'https://anime-sama.tv'; location.href = 'https://anime-sama.tv/transfert/#' + data; // https://anime-sama.to/</script>`;
  assert.equal(movedOrigin('https://anime-sama.to', 'https://anime-sama.to/transfert/', html, AS), 'https://anime-sama.tv');
});

test('movedOrigin: a plain redirect to another domain of the family', () => {
  assert.equal(movedOrigin('https://anime-sama.tv', 'https://anime-sama.xyz/', '<html>catalogue</html>', AS), 'https://anime-sama.xyz');
});

test('movedOrigin: not moved (same site, www, or a redirect elsewhere)', () => {
  assert.equal(movedOrigin('https://anime-sama.tv', 'https://anime-sama.tv/', '<a href="https://anime-sama.tv/catalogue">', AS), null);
  assert.equal(movedOrigin('https://anime-sama.tv', 'https://www.anime-sama.tv/', '', AS), null);
  assert.equal(movedOrigin('https://anime-sama.tv', 'https://google.com/', '', AS), null);
});
