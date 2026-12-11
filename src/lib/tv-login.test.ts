import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTvRelay, tvRedirectUrl, tvRelayPath } from './tv-login.ts';

const ID = '0b8f2a3c-1d2e-4f50-8a9b-0c1d2e3f4a5b';

test('tvRedirectUrl goes through the desktop bounce route', () => {
  assert.equal(tvRedirectUrl('https://sakura.example', ID), `https://sakura.example/auth/app?tv=${ID}`);
});

test('tvRelayPath moves the code to the fragment, round-trips with parseTvRelay', () => {
  const path = tvRelayPath(new URLSearchParams(`tv=${ID}&code=abc-123`));
  assert.equal(path, `/auth/tv#id=${ID}&c=abc-123`);
  assert.deepEqual(parseTvRelay(path!.slice(path!.indexOf('#'))), { id: ID, kind: 'signin', code: 'abc-123', error: null });
});

test('tvRelayPath forwards provider errors and ignores non-TV or bad ids', () => {
  const path = tvRelayPath(new URLSearchParams(`tv=${ID}&error=access_denied&error_description=Refus`));
  assert.deepEqual(parseTvRelay(path!.split('#')[1]), { id: ID, kind: 'signin', code: null, error: 'Refus' });
  assert.equal(tvRelayPath(new URLSearchParams('code=abc')), null);
  assert.equal(tvRelayPath(new URLSearchParams('tv=../../x&code=abc')), null);
  assert.equal(parseTvRelay('#id=nope&c=1'), null);
});

test('Discord link from the TV app: the id comes back in state', () => {
  const path = tvRelayPath(new URLSearchParams(`code=xyz&state=tv-${ID}`));
  assert.equal(path, `/auth/tv#id=${ID}&k=discord&c=xyz`);
  assert.deepEqual(parseTvRelay(path!.split('#')[1]), { id: ID, kind: 'discord', code: 'xyz', error: null });
  assert.equal(tvRelayPath(new URLSearchParams('code=xyz&state=random')), null);
});
