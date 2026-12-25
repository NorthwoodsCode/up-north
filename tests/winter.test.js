// Ported from OLD tests/winter.test.js: kept the forecast and the clock; waiting trimmed (the mission, shot and old progress() equality
// are replaced by save() equality: waiting changes nothing but the clock). Added the bad-clock-blob test. The squall-sprint case
// lives in tests/travel.test.js. Dropped the smoke, deer and shadow cases (render work or M2a).
import test from 'node:test';
import assert from 'node:assert/strict';
import {clear, register} from '../site/sim/registry.js';
import {load, save, step} from '../site/sim/state.js';
import {clockSubsystem} from '../site/sim/clock.js';
import {clockText, conditions, cycle, firstLight, forecast, waitUntil, winterTime} from '../site/sim/winter.js';
import {reload, world} from './fixture.js';

function clockWorld() {
  clear();
  register(clockSubsystem);
  return world();
}

test('the forecast stays chronological and predicts the weather across midnight and the cycle boundary', () => {
  const s = clockWorld();
  for (const m of [0, 330, 450, 569.999, 570, 719.99, 720, 990, 1320, 1439.99, 2159.999, 4319.85]) {
    let last = m;
    const choices = forecast(m);
    assert.ok(choices.length >= 4);
    for (const {at, label} of choices) {
      winterTime(s, m);
      assert.ok(at > last && at <= m + 1440);
      assert.ok(waitUntil(s, at));
      assert.equal(s.sky.label, label);
      assert.equal(clockText(s.minutes), clockText(at));
      last = at;
    }
  }
  assert.equal(conditions(720).label, 'Clear');
  assert.equal(conditions(2160).label, 'Squall');
  assert.equal(conditions(1320).label, 'Aurora');
  assert.equal(clockText(cycle), '00:00');
});

test('the clock advances with active play, wraps, survives saves and defaults safely for older saves', () => {
  const s = clockWorld();
  step(s, {}, 3);
  assert.ok(Math.abs(s.minutes - firstLight - 6) < 1e-6);
  winterTime(s, cycle - 1);
  step(s, {}, 1);
  assert.ok(Math.abs(s.minutes - 1) < 1e-6);
  assert.equal(reload(s).minutes, s.minutes);
  assert.equal(world().minutes, firstLight);
});

test('a blob without a clock entry, or with a bad one, defaults to first light', () => {
  const s = clockWorld();
  const blob = JSON.parse(JSON.stringify(save(s)));
  delete blob.clock;
  assert.equal(load(blob).minutes, firstLight);
  for (const minutes of [undefined, null, '1', NaN, Infinity, -1, cycle]) {
    assert.equal(load({...blob, clock: {minutes}}).minutes, firstLight);
  }
});

test('waiting cannot bypass a jump and refuses a past, distant or invalid time', () => {
  const s = clockWorld();
  s.vertical = 1;
  assert.ok(!waitUntil(s, 570));
  s.vertical = 0;
  assert.ok(!waitUntil(s, s.minutes - 1));
  assert.ok(!waitUntil(s, s.minutes + 1441));
  assert.ok(!waitUntil(s, NaN));
  const elapsed = s.time;
  const before = save(s);
  assert.ok(waitUntil(s, 570));
  assert.equal(s.time, elapsed);
  assert.deepEqual(save(s), {...before, clock: {...before.clock, minutes: 570}});
  assert.equal(s.message, clockText(570) + ' · ' + s.sky.label);
  assert.ok(!waitUntil(s, 570));
});
