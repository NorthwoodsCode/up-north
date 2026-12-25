// New for M2a: the white wolf's modes on the fixture: still, breadcrumb follow with the 54 m snap, refuse on thin ice (the dark lead and
// the pond centre), notice and scout (12 m ahead, waiting for a walker who stands still).
import test, {afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {world, teleport, hike, until, reload} from './fixture.js';
import {step, save, load} from '../site/sim/state.js';
import {setMode, noticeTarget, scoutToward, iceRefused} from '../site/sim/companion.js';
import {thickness} from '../site/sim/ice-thickness.js';
import {winterTime, firstLight} from '../site/sim/winter.js';
import {prison, den, distance} from '../site/sim/region.js';
import {pace, ice, companion as companionTuning} from '../site/content/tuning.js';
import {thinIceZones} from '../site/content/thin-ice.js';

const lead = thinIceZones.find(zone => zone.name === 'dark lead');
const southOfLead = {x: lead.x, z: lead.z + 22};

// A test can set a watcher; it runs after every step the helpers take (the minimum thickness under her, the modes she passes through).
let watcher = null;
afterEach(() => {
  watcher = null;
});

function goTo(s, target, maxSteps = 400) {
  for (let i = 0; i < maxSteps && distance(s, target) > 1.5; i++) {
    hike(s, target, 1);
    watcher?.(s);
  }
  assert.ok(distance(s, target) <= 1.5, `walker never reached ${target.x}, ${target.z}`);
}

function settle(s, seconds = 6) {
  for (let i = 0; i < seconds * 10; i++) {
    step(s, {}, .1);
    watcher?.(s);
  }
}

const thicknessUnder = s => thickness(s.companion.x, s.companion.z, s.minutes, s.sky);

// Watch the wolf: the thinnest ice she has stood on and the modes she has been in, in order.
function watch(s) {
  const record = {thinnest: Infinity, modes: [s.companion.mode]};
  watcher = t => {
    record.thinnest = Math.min(record.thinnest, thicknessUnder(t));
    if (record.modes.at(-1) !== t.companion.mode) {
      record.modes.push(t.companion.mode);
    }
  };
  return record;
}

// The walker crosses the dark lead on a straight line and a little beyond, with the wolf following.
function crossLead(s) {
  const beyond = {x: lead.x, z: lead.z - 16};
  for (let i = 0; i < 400 && distance(s, beyond) > 1.5; i++) {
    step(s, {forward: 1, yaw: Math.atan2(beyond.x - s.x, s.z - beyond.z)}, .1);
    watcher?.(s);
  }
  settle(s, 10);
  return beyond;
}

test('she starts still at the ice hollow, facing south', () => {
  const s = world();
  assert.equal(s.companion.mode, 'still');
  assert.ok(distance(s.companion, prison) < 2.5);
  assert.ok(Math.abs(s.companion.heading - Math.PI) < 1e-9);
  settle(s, 3);
  assert.equal(s.companion.x, prison.x + 2.1);
});

test('still, she turns to face a walker within 12 m', () => {
  const s = teleport(world(), {x: prison.x + 8, z: prison.z + 8});
  settle(s, 2);
  const toward = Math.atan2(s.x - s.companion.x, s.companion.z - s.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(toward - s.companion.heading), Math.cos(toward - s.companion.heading))) < .05);
});

test('still, a walker 14 m away does not turn her', () => {
  const s = world();
  const from = {x: s.companion.x, z: s.companion.z};
  teleport(s, {x: from.x + 14, z: from.z});
  settle(s, 2);
  assert.ok(distance(s, s.companion) > companionTuning.stillFacingRange);
  assert.ok(Math.abs(s.companion.heading - Math.PI) < 1e-9, 'she turned to ' + s.companion.heading);
});

test('following, she trails the walker along a hike and ends within 3 m of him', () => {
  const s = teleport(world(), {x: prison.x, z: prison.z + 10});
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  goTo(s, {x: prison.x, z: prison.z + 50});
  settle(s, 8);
  assert.equal(s.companion.mode, 'follow');
  assert.ok(distance(s, s.companion) < 3, `she is ${distance(s, s.companion)} m away`);
});

test('she never leaves her spot while the walker is closer than 1.4 m', () => {
  const s = world();
  setMode(s, 'follow');
  s.x = s.companion.x + 1;
  s.z = s.companion.z;
  const before = {x: s.companion.x, z: s.companion.z};
  settle(s, 2);
  assert.deepEqual({x: s.companion.x, z: s.companion.z}, before);
});

test('the snap: a walker teleported 80 m away leaves her within the snap distance after one step', () => {
  const s = teleport(world(), {x: 0, z: 10});
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  settle(s, 1);
  teleport(s, {x: 0, z: 10 + 80});
  step(s, {}, .1);
  assert.ok(distance(s, s.companion) <= pace.snap, `she is ${distance(s, s.companion)} m away`);
});

test('she waits when the walker stops and resumes when he walks on', () => {
  const s = teleport(world(), {x: 0, z: 22});
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  goTo(s, {x: 0, z: -10});
  settle(s, 10);
  const stopped = {x: s.companion.x, z: s.companion.z};
  settle(s, 3);
  assert.ok(distance(stopped, s.companion) < .05, 'she kept walking while he stood');
  goTo(s, {x: 0, z: -20});
  settle(s, 6);
  assert.ok(distance(stopped, s.companion) > 5, 'she did not resume');
  assert.ok(distance(s, s.companion) < 3);
});

test('at midday she refuses the dark lead, stopping on carrying ice before it', () => {
  const s = teleport(world(), southOfLead);
  winterTime(s, 720);
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  crossLead(s);
  assert.equal(s.companion.mode, 'refuse');
  assert.ok(thicknessUnder(s) >= ice.companionRefuse, `she stands on ${thicknessUnder(s)} cm`);
  assert.ok(s.companion.z > lead.z, 'she is not on the near side of the lead');
  assert.ok(s.companion.safe);
});

test('she returns to following when the walker comes back around the lead on carrying ice', () => {
  const s = teleport(world(), southOfLead);
  winterTime(s, 720);
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  const record = watch(s);
  crossLead(s);
  assert.equal(s.companion.mode, 'refuse');
  const around = {x: lead.x + 24, z: lead.z - 8};
  goTo(s, around);
  goTo(s, {x: lead.x + 14, z: lead.z + 14});
  goTo(s, {x: lead.x + 6, z: lead.z + 22});
  settle(s, 12);
  assert.equal(s.companion.mode, 'follow');
  assert.ok(distance(s, s.companion) < 4, `she is ${distance(s, s.companion)} m away`);
  assert.ok(thicknessUnder(s) >= ice.companionRefuse);
  // She never stood on ice she refuses, and she went through refuse before she followed again.
  assert.ok(record.thinnest >= ice.companionRefuse, `she stood on ${record.thinnest} cm`);
  assert.ok(record.modes.indexOf('refuse') >= 0 && record.modes.indexOf('follow', record.modes.indexOf('refuse')) > 0, record.modes.join());
});

test('at first light she refuses the pond centre, skirts it and rejoins the walker on the far shore', () => {
  const pond = thinIceZones.find(zone => zone.name === 'pond centre');
  const s = teleport(world(), {x: 0, z: 22});
  winterTime(s, firstLight);
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  const record = watch(s);
  let refusedAt = null;
  let steps = 0;
  // The walker jogs the straight line from spawn to the ice hollow, across the pond centre.
  for (; steps < 400 && distance(s, prison) > 1.5; steps++) {
    step(s, {forward: 1, yaw: Math.atan2(prison.x - s.x, s.z - prison.z)}, .1);
    watcher(s);
    if (s.companion.mode === 'refuse' && !refusedAt) {
      refusedAt = {x: s.companion.x, z: s.companion.z};
    }
  }
  assert.ok(distance(s, prison) <= 1.5, 'the walker did not cross the pond');
  assert.ok(refusedAt, 'she never refused');
  assert.ok(refusedAt.z > pond.z, `she refused at z ${refusedAt.z}, past the pond centre at ${pond.z}`);
  let rejoin = 0;
  while (rejoin < 600 && !(s.companion.mode === 'follow' && distance(s, s.companion) < 3)) {
    step(s, {}, .1);
    watcher(s);
    rejoin++;
  }
  assert.ok(rejoin < 600, `she is ${distance(s, s.companion)} m away in ${s.companion.mode}`);
  assert.ok(record.modes.includes('refuse') && record.modes.at(-1) === 'follow', record.modes.join());
  assert.ok(record.thinnest >= ice.companionRefuse, `she stood on ${record.thinnest} cm`);
});

test('at first light the same crossing does not make her refuse', () => {
  const s = teleport(world(), southOfLead);
  winterTime(s, firstLight);
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  crossLead(s);
  assert.equal(s.companion.mode, 'follow');
  assert.ok(distance(s, s.companion) < 4);
  assert.equal(iceRefused(s, lead.x, lead.z), false);
});

test('notice holds her facing a target for two seconds and then she follows again', () => {
  // East of the pond (x 14), so the walk never meets the pond-centre zone the wolf refuses.
  const s = teleport(world(), {x: 14, z: 10});
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  const target = {x: s.x + 30, z: s.z};
  noticeTarget(s, target, 2);
  assert.equal(s.companion.mode, 'notice');
  for (let i = 0; i < 15; i++) step(s, {forward: 1, yaw: 0}, .1);
  const toward = Math.atan2(target.x - s.companion.x, s.companion.z - target.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(toward - s.companion.heading), Math.cos(toward - s.companion.heading))) < .05);
  assert.equal(s.companion.mode, 'notice');
  for (let i = 0; i < 10; i++) step(s, {forward: 1, yaw: 0}, .1);
  assert.equal(s.companion.mode, 'follow');
  settle(s, 5);
  assert.ok(distance(s, s.companion) < 4);
});

test('scout puts her about 12 m ahead of a walker held still 30 m from the goal, and she resumes when he moves', () => {
  const s = teleport(world(), {x: 14, z: 10});
  s.companion.x = s.x;
  s.companion.z = s.z;
  const goal = {x: 44, z: 10};
  scoutToward(s, goal);
  settle(s, 15);
  assert.ok(distance(s.companion, goal) < distance(s, goal), 'she did not get ahead');
  const gap = distance(s, s.companion);
  assert.ok(gap > pace.distance - 1 && gap <= pace.distance + .2, `she stopped ${gap} m ahead`);
  const waiting = {x: s.companion.x, z: s.companion.z};
  settle(s, 10);
  assert.ok(distance(waiting, s.companion) < .05, 'she kept going while he stood');
  for (let i = 0; i < 30; i++) {
    step(s, {forward: 1, yaw: Math.PI / 2}, .1);
  }
  settle(s, 4);
  assert.ok(distance(waiting, s.companion) > 5, 'she did not resume');
  assert.ok(distance(s, s.companion) <= pace.distance + .2, `she is ${distance(s, s.companion)} m ahead`);
});

test('a zero or negative step leaves every number of hers finite', () => {
  const s = world();
  setMode(s, 'follow');
  step(s, {forward: 1}, 0);
  step(s, {}, .1);
  for (const key of ['x', 'z', 'heading', 'pace', 'phase', 'stride', 'turn']) {
    assert.ok(Number.isFinite(s.companion[key]), `${key} is ${s.companion[key]}`);
  }
});

test('she keeps no copy of the world solids', () => {
  const s = teleport(world(), {x: 14, z: 10});
  setMode(s, 'follow');
  s.companion.x = s.x;
  s.companion.z = s.z + 2;
  goTo(s, {x: 14, z: -4});
  assert.ok(!('solids' in s.companion) && !('collisionIndex' in s.companion));
  assert.ok(JSON.stringify(s.companion).length < 600);
});

test('save and reload keep her position and mode', () => {
  const s = world();
  setMode(s, 'follow');
  s.companion.x = den.x + 3;
  s.companion.z = den.z - 4;
  const back = reload(s);
  assert.ok(Math.abs(back.companion.x - s.companion.x) < 1e-9);
  assert.ok(Math.abs(back.companion.z - s.companion.z) < 1e-9);
  assert.equal(back.companion.mode, 'follow');
});

test('a blob with a bad mode or a position outside the world loads her at the ice hollow, still', () => {
  const blob = save(world());
  blob.companion = {x: 9e9, z: 1, heading: 'north', mode: 'dance'};
  const loaded = load(blob);
  assert.equal(loaded.companion.mode, 'still');
  assert.ok(distance(loaded.companion, prison) < 2.5);
});
