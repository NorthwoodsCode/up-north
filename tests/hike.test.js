// The M1 gate: the walker hikes spawn -> ice hollow -> spawn in under 240 steps, never inside a solid, and survives a reload.
// M2a: drive() is real; the stub case became a short lake drive (the sled gates live in tests/sled.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, hike, reload, drive} from './fixture.js';
import {playAct1} from './bot.js';
import {step, load} from '../site/sim/state.js';
import {clearStep} from '../site/sim/navigation.js';
import {prison, den, shoreDistance} from '../site/sim/region.js';
import {firstLight} from '../site/sim/winter.js';

const spawn = {x: 0, z: 22};

test('hike goes spawn -> ice hollow -> spawn in under 240 steps', () => {
  const s = world();
  const out = hike(s, prison, 240);
  assert.ok(out >= 0, `outbound did not arrive, stopped at ${s.x}, ${s.z}`);
  const back = hike(s, spawn, 240);
  assert.ok(back >= 0, `return did not arrive, stopped at ${s.x}, ${s.z}`);
  assert.ok(out + back < 240, `round trip took ${out + back} steps (${out} out, ${back} back)`);
});

test('the walker is never inside a solid and crosses the pond on ice', () => {
  const s = world();
  let onIce = false;
  for (const target of [prison, spawn]) {
    for (let i = 0; i < 240 && Math.hypot(s.x - target.x, s.z - target.z) > 1.5; i++) {
      hike(s, target, 1);
      assert.ok(clearStep(s, s.x, s.z, .3), `inside a solid at ${s.x}, ${s.z}`);
      if (shoreDistance(s.x, s.z) < 0) onIce = true;
    }
  }
  assert.ok(onIce, 'never stood on the pond');
});

test('one second advances the clock by two minutes', () => {
  const s = world();
  const before = s.minutes;
  step(s, {}, 1);
  assert.ok(Math.abs(s.minutes - before - 2) < 1e-6, `minutes moved ${s.minutes - before}`);
});

test('reload mid-hike restores position and clock and the hike completes', () => {
  const s = world();
  hike(s, prison, 40);
  const r = reload(s);
  for (const key of ['x', 'z', 'yaw', 'minutes']) assert.ok(Math.abs(r[key] - s[key]) < 1e-9, `${key} differs`);
  assert.ok(hike(r, prison, 240) >= 0, 'reloaded walker never arrived');
});

test('a blob without position or clock sits at spawn at first light', () => {
  world();
  const s = load({v: 1, seed: 1, time: 0});
  assert.equal(s.x, 0);
  assert.equal(s.z, 22);
  assert.equal(s.minutes, firstLight);
});

test('playAct1 returns the visited names in order', () => {
  const s = world();
  const result = playAct1(s);
  assert.deepEqual(result.visited, [prison.name, den.name]);
  assert.ok(result.steps > 0);
});

test('the clock recomputes shelter on the first step, once the walker has a position', () => {
  const s = world();
  assert.equal(s.sky.check, 0);
  step(s, {}, .1);
  assert.ok(s.sky.check > 0);
  assert.equal(s.sky.sheltered, true); // spawn lies within 10 m of the den
});

test('drive mounts the den sled under the walker and arrives on the lake', () => {
  const s = world(1, {at: {x: 40, z: -120}});
  const steps = drive(s, {x: 40, z: -150}, 300);
  assert.ok(steps >= 0, `the sled did not arrive, stopped at ${s.x}, ${s.z}`);
  assert.ok(s.sled, 'the walker is still mounted');
  assert.equal(s.fracture, null);
});
