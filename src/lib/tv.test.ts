import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectTv, isTvUserAgent, resolveTvMode } from './tv.ts';

const phone = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const pc = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

test('TV user agents', () => {
  assert.ok(isTvUserAgent('Mozilla/5.0 (Linux; Android 12; BRAVIA 4K VH2 Build/STT1.211025.001) AppleWebKit/537.36 Chrome/120 Safari/537.36'));
  assert.ok(isTvUserAgent('Mozilla/5.0 (Linux; Android 9; AFTKA Build/PS7633) AppleWebKit/537.36 Chrome/130 Safari/537.36'));
  assert.ok(isTvUserAgent('Mozilla/5.0 (Linux; Android 12; Chromecast Build/STTL.240206.002) AppleWebKit/537.36 Chrome/128 Safari/537.36'));
  assert.ok(isTvUserAgent('Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0 TV Safari/537.36'));
  assert.ok(isTvUserAgent('Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108 Safari/537.36 WebAppManager'));
  assert.ok(isTvUserAgent(`${phone} SakuraTV`));
  assert.ok(!isTvUserAgent(phone));
  assert.ok(!isTvUserAgent(pc));
  assert.ok(!isTvUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile/15E148 Safari/604.1'));
});

test('an Android device with no touch screen and no mouse is a TV box', () => {
  const tablet = 'Mozilla/5.0 (Linux; Android 11; X96Max Plus) AppleWebKit/537.36 Chrome/120 Safari/537.36';
  assert.equal(detectTv({ ua: tablet, maxTouchPoints: 0, finePointer: false }), true);
  assert.equal(detectTv({ ua: tablet, maxTouchPoints: 5, finePointer: false }), false);
  assert.equal(detectTv({ ua: tablet, maxTouchPoints: 0, finePointer: true }), false);
  assert.equal(detectTv({ ua: pc, maxTouchPoints: 0, finePointer: false }), false);
});

test('Settings › Mode TV', () => {
  assert.equal(resolveTvMode('auto', true), true);
  assert.equal(resolveTvMode('auto', false), false);
  assert.equal(resolveTvMode('on', false), true);
  assert.equal(resolveTvMode('off', true), false);
});
