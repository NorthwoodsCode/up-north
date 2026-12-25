// New for M1: walking speed, sprint and walk, habitat speed, ice grip and the one-shot thin-ice caption; the wading case is kept from
// OLD. The squall case from OLD tests/winter.test.js is present here (sprint effort against a westerly, and the shelter pair).
import test from 'node:test';
import assert from 'node:assert/strict';
import {travel, weakIce, current} from '../site/sim/travel.js';
import {blocks} from '../site/sim/region.js';
import {riverX} from '../site/sim/waystations.js';
import {inShelter} from '../site/sim/winter.js';

const walker = (x, z, extra = {}) => ({
  x, z, yaw: 0, vx: 0, vz: 0, stamina: 1, tired: false, lift: 0, vertical: 0, stress: 0, impact: 0, skid: 0, wet: 0,
  coatSnow: .21, sky: {snow: 0, storm: 0, sheltered: false}, relay: {lit: false}, time: 0, ...extra
});

function walk(s, input, seconds, dt = .02) {
  const messages = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const said = travel(s, input, dt);
    if (said) messages.push(said);
    s.time += dt;
  }
  return messages;
}

const travelled = (s, from) => Math.hypot(s.x - from.x, s.z - from.z);

test('walking forward for two seconds covers about eleven metres on flat snow', () => {
  const s = walker(0, 70);
  walk(s, {forward: 1}, 2);
  const metres = travelled(s, {x: 0, z: 70});
  assert.ok(metres > 8 && metres < 12, String(metres));
  assert.ok(s.z < 70);
});

test('sprint is faster and walk is slower than the default pace', () => {
  const run = input => {
    const s = walker(0, 70);
    walk(s, input, 1.5);
    return travelled(s, {x: 0, z: 70});
  };
  const normal = run({forward: 1});
  assert.ok(run({forward: 1, sprint: true}) > normal);
  assert.ok(run({forward: 1, walk: true}) < normal);
});

test('a habitat speed factor applies at its centre', () => {
  const plain = walker(0, 70);
  walk(plain, {forward: 1}, 1);
  const slow = walker(-147, 13);
  walk(slow, {forward: 1}, 1);
  assert.ok(travelled(slow, {x: -147, z: 13}) < travelled(plain, {x: 0, z: 70}) * .95);
  const fast = walker(88, 238);
  walk(fast, {forward: 1}, 1);
  assert.ok(travelled(fast, {x: 88, z: 238}) > travelled(plain, {x: 0, z: 70}) * 1.02);
});

test('wading the river is slower than the bank and wets the coat', () => {
  const z = -400;
  const x = riverX(z) + 2.8 * Math.sin(z * .33);
  assert.ok(current(x, z));
  const wading = walker(x, z);
  walk(wading, {forward: 1}, 1);
  assert.equal(wading.wet, 1);
  const bank = walker(0, 70);
  walk(bank, {forward: 1}, 1);
  assert.ok(travelled(wading, {x, z}) < travelled(bank, {x: 0, z: 70}) * .8);
});

test('on ice the grip is lower so a turn skids', () => {
  const turnOn = (x, z) => {
    const s = walker(x, z);
    walk(s, {forward: 1, sprint: true}, 1.5);
    const speed = Math.hypot(s.vx, s.vz);
    let skid = 0;
    for (let i = 0; i < 6; i++) {
      travel(s, {forward: -1}, .02);
      skid = Math.max(skid, s.skid);
    }
    return {skid, kept: Math.hypot(s.vx, s.vz) / speed};
  };
  const ground = turnOn(0, 70);
  const lake = turnOn(9, -120);
  assert.equal(ground.skid, 0);
  assert.ok(lake.skid > 0);
  assert.ok(lake.kept > ground.kept);
});

test('the first step onto the weak ice returns the thin-ice caption once', () => {
  const [{x, z}] = weakIce;
  const s = walker(x, z);
  assert.deepEqual(walk(s, {forward: 1, walk: true}, .2), ['Thin ice · Slow down or jump']);
  assert.deepEqual(walk(s, {forward: 1, walk: true}, .2), []);
});

test('a westerly squall changes sprint effort, and upwind cover protects the walker', () => {
  const sprint = (right, sheltered = false) => {
    const s = walker(9, -158, {sky: {snow: 1, storm: 1, sheltered: false}, solids: sheltered ? [{tree: true, x: 3, z: -158, h: 9}] : []});
    s.sky.sheltered = inShelter(s);
    assert.equal(s.sky.sheltered, sheltered);
    for (let i = 0; i < 40; i++) travel(s, {right, sprint: true}, 1 / 90);
    return s.stamina;
  };
  const calm = (() => {
    const s = walker(9, -158);
    for (let i = 0; i < 40; i++) travel(s, {right: -1, sprint: true}, 1 / 90);
    return s.stamina;
  })();
  assert.ok(sprint(-1) < calm);
  assert.ok(sprint(1) > calm);
  assert.equal(sprint(-1, true), calm);

  const block = blocks[0];
  const behind = walker(block.x + block.w + 2, block.z, {solids: [block]});
  assert.ok(inShelter(behind));
  const front = walker(block.x - block.w - 2, block.z, {solids: [block]});
  assert.ok(!inShelter(front));
});
