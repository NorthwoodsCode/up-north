// Ported from OLD tests/expedition.test.js and tests/winter.test.js (Appendix D wrongly places both deer cases in backcountry.test.js):
// kept the quiet-approach and snow-softening assertions; dropped the loud-event alarm, the interact prompt and the waypoint.
// New: the wind gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, teleport, reload} from './fixture.js';
import {step} from '../site/sim/state.js';
import {winterTime} from '../site/sim/winter.js';
import {distance, shoreDistance} from '../site/sim/region.js';
import {clearStep} from '../site/sim/navigation.js';
import {nearestHerd, observe, createHerds, herdRanges} from '../site/sim/deer.js';
import {sightings, sightingStep} from '../site/sim/sightings.js';
import {hardwood} from '../site/sim/habitats.js';

const eastward = Math.PI / 2;

// Wording used throughout: the wolf upwind of the herd (her scent carries to it) bolts it; from its downwind side it does not.
// Puts the walker `gap` metres from the herd on the upwind side (west of it, the wind blows from her to it) or the downwind side (east).
function approachFrom(s, herd, side, gap) {
  teleport(s, {x: herd.x + (side === 'upwind' ? -gap : gap), z: herd.z});
  s.yaw = side === 'upwind' ? eastward : -eastward;
}

// Runs the walker up at 40 m (out of every range), then drops her at `gap` with that speed so travel.js reports it as s.pace.
function moving(s, herd, side, gap, input) {
  approachFrom(s, herd, side, 40);
  step(s, {...input, yaw: s.yaw}, .4);
  approachFrom(s, herd, side, gap);
  step(s, {...input, yaw: s.yaw}, .1);
}

function settled(seed = 1) {
  const s = world(seed);
  winterTime(s, 720);
  step(s, {}, .1);
  return s;
}

test('quiet approach from the downwind side of the herd logs a herd once, sudden movement scatters it', () => {
  const s = settled();
  const buck = nearestHerd(s);
  assert.equal(buck.buck, true);
  winterTime(s, 720);
  approachFrom(s, buck, 'downwind', 12);
  step(s, {}, .1);
  // Starts 12 m out (beyond the 10 m spook range) and walks in slowly, so only the sight range can alarm it.
  step(s, {forward: 1, walk: true, yaw: s.yaw}, 2);
  assert.equal(buck.mode, 'alert');
  assert.ok(distance(s, buck) < 8.5);
  s.stamina = .2;
  // Observing restores stamina to 1, limited by the warmth cap (staminaCap is 1 at full warmth).
  observe(s, buck);
  assert.equal(s.stamina, Math.min(1, s.staminaCap ?? 1));
  assert.ok(s.stamina > .9);
  assert.equal(s.sightings.size, 1);
  assert.equal(nearestHerd(s) === buck, false);
  assert.deepEqual(reload(s).sightings, s.sightings);
  const fast = settled();
  const target = fast.deer[0];
  approachFrom(fast, target, 'downwind', 12);
  step(fast, {forward: 1, sprint: true, yaw: fast.yaw}, .6);
  assert.equal(target.mode, 'flee');
});

test('snow softens a trotting wolf upwind of the herd but a howl still scatters both deer', () => {
  for (const [at, state] of [[570, 'alert'], [720, 'flee']]) {
    const s = settled();
    const herd = s.deer[0];
    winterTime(s, at);
    moving(s, herd, 'upwind', 8.4, {forward: .9});
    assert.equal(herd.mode, state);
    s.howl = s.time;
    step(s, {}, .1);
    assert.ok(s.deer.slice(0, 2).every(d => d.mode === 'flee'));
  }
});

test('the wolf upwind of the herd (her scent carries to it) bolts it at 9 m; from its downwind side it does not', () => {
  const modes = {};
  for (const side of ['upwind', 'downwind']) {
    const s = settled();
    const herd = s.deer[0];
    moving(s, herd, side, 9, {forward: .73});
    modes[side] = herd.mode;
  }
  assert.equal(modes.upwind, 'flee');
  assert.equal(modes.downwind, 'alert');
});

test('a close or running walker alarms a herd whatever the wind', () => {
  for (const [gap, pace, mode] of [[3, 1, 'flee'], [12, 8, 'flee'], [12, 4, 'alert']]) {
    const s = settled();
    const herd = s.deer[0];
    moving(s, herd, 'downwind', gap, {forward: pace / 5.5, sprint: pace > 6});
    assert.equal(herd.mode, mode);
  }
});

test('herds stay placed on clear ground and regenerate from the seed', () => {
  const s = settled();
  for (const herd of s.deer) {
    teleport(s, {x: herd.home.x + 20, z: herd.home.z});
    step(s, {}, .1);
    assert.equal(herd.placed, true);
    assert.ok(clearStep(s, herd.x, herd.z, .3), 'herd ' + herd.id);
    assert.ok(shoreDistance(herd.x, herd.z) > -4 || herd.mode !== 'wander');
  }
  assert.equal(createHerds().length, herdRanges.length * 2);
  assert.equal(JSON.stringify(reload(s).deer.map(d => [d.x, d.z])), JSON.stringify(createHerds().map(d => [d.x, d.z])));
});

test('a habitat animal flushes only when the wolf is upwind of it (her scent carries to it) or within sight range', () => {
  const grouse = {...sightings.find(p => p.species === hardwood.animal)};
  const results = {};
  for (const [label, dx] of [['wolf upwind', -4.2], ['wolf downwind', 4.2], ['close', 3]]) {
    const s = settled();
    const bird = {...grouse, home: {x: grouse.x, z: grouse.z}};
    s.x = bird.x + dx;
    s.z = bird.z;
    sightingStep(s, bird, distance(s, bird), .1);
    results[label] = Boolean(bird.flight);
  }
  assert.deepEqual(results, {'wolf upwind': true, 'wolf downwind': false, close: true});
});
