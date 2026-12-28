// Ported from OLD tests/mechanics.test.js: kept the slow-frame-sequence quality case, dropped every other mechanics case.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { graphics } from '../site/sim/quality.js';

test('only adaptive quality changes during a slow frame sequence', () => {
  const auto = graphics('Auto', true);
  const fixed = graphics('Ultra', true);
  for (let now = 50; now <= 2150; now += 80) {
    auto.sample(now, true);
    fixed.sample(now, true);
  }
  assert.equal(auto.label, 'Potato');
  assert.equal(fixed.label, 'Ultra');
  assert.ok(auto.fps > 10 && auto.fps < 15);
});

test('a phone-sized viewport is compact and takes the medium tier on hardware, which is not light', () => {
  const had = 'innerWidth' in globalThis;
  const width = globalThis.innerWidth;
  globalThis.innerWidth = 390;
  try {
    const phone = graphics('Auto', false);
    assert.equal(phone.compact, true);
    assert.equal(phone.tier, 2);
    assert.equal(phone.light, false);
  } finally {
    if (had) {
      globalThis.innerWidth = width;
    } else {
      delete globalThis.innerWidth;
    }
  }
  assert.equal(graphics('Auto', false).compact, false);
});
