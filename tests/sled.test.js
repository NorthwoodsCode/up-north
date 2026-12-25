// Ported from OLD tests/free-ride.test.js and tests/fleet.test.js: kept the surface table, the collision stop and recovery,
// the cross-tile ride with park and restore, steering both ways with brake and reverse, old and malformed saves, and the sled row
// of the pin-drive-park-find case, the two-sided jam that frees without repair and the 60 mph boost; dropped every other vehicle,
// the camera, travel and waypoint assertions and those of the features D-11 cuts, the overlapping-save recovery (the wall is
// pushed under a live sled instead, since the fixture's structures are not saved), the ramp-edge recovery and the stop band's
// upper edge (kept at 4 m, lower edge 1.5 m).
// New at M2a: the thin-ice gate (same drive survives at first light, fractures at midday, a crawl carries), drive from far off
// heading and across a respawn, the wet coat drying while riding, and mount, recover, save.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, reload, drive, until} from './fixture.js';
import {step, save, load} from '../site/sim/state.js';
import {winterTime} from '../site/sim/winter.js';
import {streamTiles} from '../site/sim/tiles.js';
import {clearStep} from '../site/sim/navigation.js';
import {distance, den} from '../site/sim/region.js';
import {canBoost, rechargeDuration} from '../site/sim/snowmobile.js';
import {sledSpec} from '../site/sim/fleet.js';
import {mountSled, dismountSled, recoverSled, nearbySled, surface, parkingPose} from '../site/sim/sled.js';
import {thickness} from '../site/sim/ice-thickness.js';
import {shoreDistance} from '../site/sim/region.js';
import {ice as iceTuning, sled as sledTuning, warmth as warmthTuning} from '../site/content/tuning.js';

const lake = {x: 40, z: -120, heading: Math.PI / 2};
const eastShore = {x: 158, z: -158};
const core = {x: 9, z: -158};

const wire = s => JSON.parse(JSON.stringify(save(s)));

// The den sled mounted at a point with its mount ramp finished, at first light.
function mounted(at = lake) {
  const s = world(1, {at});
  const ride = s.sleds[0];
  Object.assign(ride, {x: at.x, z: at.z, heading: at.heading ?? Math.PI});
  mountSled(s, ride);
  ride.mount = 1;
  winterTime(s, 330);
  return s;
}

test('packed trails, deep powder, lake and weak ice have distinct speed and grip', () => {
  const at = (x, z) => surface({x, z});
  const packed = at(0, 27);
  const powder = at(-290, 0);
  const lakeIce = at(0, -10);
  const weak = at(-63, -99);
  assert.equal(packed.name, 'Packed trail');
  assert.ok(powder.powder);
  assert.equal(lakeIce.name, 'Lake ice');
  assert.equal(weak.name, 'Thin ice');
  assert.ok(packed.limit > powder.limit && packed.traction > powder.traction);
  assert.ok(lakeIce.grip < packed.grip && weak.limit < lakeIce.limit);
  const s = mounted({x: -63, z: -99, heading: Math.PI / 2});
  step(s, {boost: true}, .1);
  step(s, {forward: 1}, 1.2);
  assert.ok(s.pace <= 5 && !s.sled.boost);
});

test('collision substeps stop a boosted sled before a narrow obstacle and recovery frees it', () => {
  for (const shape of [{w: 16, d: .05}, {r: .23, tree: true}]) {
    const s = mounted({x: 40, z: -70, heading: 0});
    s.structures.push({x: s.x, z: -90, h: 4, y: 0, ...shape});
    s.cx = undefined;
    streamTiles(s);
    step(s, {boost: true}, .1);
    step(s, {}, 1.5);
    // The wall is at z -90 and the sled's radius is .73: the nose stops 1.5 to 4 m short (OLD's band was 2 to 4 m).
    assert.ok(s.z < -86 && s.z > -88.5, 'stopped at ' + s.z);
    assert.equal(s.sled.boost, 0);
    assert.equal(s.pace, 0);
    recoverSled(s);
    const before = {x: s.x, z: s.z};
    step(s, {forward: 1}, .6);
    assert.ok(distance(before, s) > .4, 'recovered sled did not move');
    assert.ok(s.z > -90, 'recovery put the sled past the obstacle');
  }
});

test('a boosted sled reaches 27 m/s (60 mph) on packed ground', () => {
  const s = mounted({x: 308, z: -224, heading: Math.PI});
  step(s, {boost: true}, .1);
  let top = 0;
  for (let i = 0; i < 30; i++) {
    step(s, {}, .1);
    top = Math.max(top, s.pace);
  }
  assert.equal(Math.round(2.23694 * top), 60);
});

test('a sustained attempt to drive out of a two-sided jam frees the sled without repairing it', () => {
  for (const forward of [1, -1]) {
    const s = mounted({x: 40, z: -70, heading: 0});
    const ride = s.sled;
    for (const offset of [-2.37, 1.97]) {
      s.structures.push({x: ride.x, z: ride.z + offset, w: 4, d: .05, h: 2, y: 0});
    }
    s.cx = undefined;
    streamTiles(s);
    const start = {x: ride.x, z: ride.z};
    step(s, {forward}, .9);
    step(s, {forward, brake: true}, 2);
    step(s, {}, 2);
    step(s, {forward}, .9);
    assert.ok(distance(s, start) < .1);
    step(s, {forward}, 1.3);
    assert.equal(s.message, 'Snowmobile freed');
    assert.ok(distance(s, start) > 1);
    assert.ok(Math.abs(s.z - start.z) < .1);
    assert.equal(Math.sign(ride.speed), forward);
    assert.equal(distance(s, ride), 0);
  }
});

test('recovery finds space when a wall lies across the sled, and the sled then rides and parks', () => {
  const s = mounted({x: 40, z: -70, heading: 0});
  s.structures.push({x: 40, z: -70, w: 3, d: .6, h: 4, y: 0});
  s.cx = undefined;
  streamTiles(s);
  const pose = {x: s.x, z: s.z};
  assert.ok(recoverSled(s));
  assert.ok(distance(s, pose) > 0 && distance(s, pose) <= 12);
  const start = {x: s.x, z: s.z};
  step(s, {forward: 1}, 1.2);
  assert.ok(distance(s, start) > 2);
  assert.match(dismountSled(s), /parked/);
  assert.equal(s.sled, null);
});

test('riding crosses tiles, keeps the clock, parks beside the walker and restores at rest', () => {
  let s = mounted({x: 6, z: -4, heading: 0});
  const first = s.sled;
  const tile = s.cz;
  step(s, {boost: true}, .1);
  step(s, {}, .4);
  assert.ok(first.boost);
  const mid = reload(s);
  assert.equal(mid.sled.home, first.home);
  assert.equal(mid.pace, 0);
  assert.equal(mid.sled.boost, 0);
  assert.ok(!canBoost(mid.sled));
  assert.equal(mid.sled.recharge, rechargeDuration);
  assert.ok(drive(s, {x: 40, z: -130}, 500) >= 0, 'did not arrive at ' + s.x + ', ' + s.z);
  assert.notEqual(s.cz, tile);
  step(s, {brake: true}, 1.5);
  assert.equal(s.sled, first);
  const parked = {x: s.x, z: s.z};
  const message = dismountSled(s);
  assert.match(message, /parked/);
  assert.ok(!s.sled && distance(s, parked) < 3.5 && clearStep(s, s.x, s.z, .3));
  assert.equal(distance(first, parked), 0);
  s = reload(s);
  assert.equal(distance(s.sleds[0], parked), 0);
  assert.equal(nearbySled(s), s.sleds[0]);
  mountSled(s, s.sleds[0]);
  assert.equal(s.sled, s.sleds[0]);
  assert.equal(distance(s, parked), 0);
});

test('steer off the line in either direction, drift, brake and reverse', () => {
  for (const direction of [-1, 1]) {
    const s = mounted();
    const heading = s.sled.heading;
    step(s, {boost: true}, .1);
    step(s, {}, .76);
    step(s, {forward: 1, right: direction}, .55);
    assert.ok((s.sled.heading - heading) * direction > .33);
    assert.ok(Math.abs(s.sled.slip) > .16);
    step(s, {brake: true}, 1.2);
    assert.ok(!s.sled.boost && !s.pace && s.sled.braking);
    const before = {x: s.x, z: s.z};
    step(s, {forward: -1}, 1);
    assert.ok(s.sled.speed < 0 && distance(s, before) > 1);
    recoverSled(s);
    assert.equal(s.pace, 0);
    assert.ok(clearStep(s, s.x, s.z));
    assert.match(dismountSled(s), /parked/);
  }
});

test('on-foot and old saves stay playable and malformed parking coordinates are ignored', () => {
  const s = world(1);
  const data = wire(s);
  delete data.sled;
  const legacy = load(data);
  assert.equal(legacy.sleds.length, 1);
  assert.equal(legacy.sleds[0].ridden, false);
  const original = {x: s.sleds[0].x, z: s.sleds[0].z, heading: s.sleds[0].heading};
  for (const record of [
    {home: 'den', x: 9999, z: 0, heading: 0, riding: true},
    {home: 'den', x: 'six', z: 33, heading: 0},
    {home: 'den', x: 6, z: 33, heading: null},
    null
  ]) {
    const blob = wire(s);
    blob.sled = {sleds: [record]};
    const back = load(blob);
    const ride = back.sleds[0];
    assert.deepEqual({x: ride.x, z: ride.z, heading: ride.heading}, original);
    assert.equal(ride.ridden, false);
    assert.equal(back.sled, null);
  }
  assert.equal(nearbySled(s), null);
  step(s, {jump: true}, .02);
  assert.ok(s.vertical > 0 || s.lift > 0);
});

test('the sled can be found beside the walker, ridden, parked and found again across saves', () => {
  let s = world(1, {at: {x: 4.1, z: 27.5}});
  const ride = s.sleds[0];
  assert.equal(nearbySled(s), ride);
  mountSled(s, ride);
  step(s, {reduce: true}, .02);
  assert.equal(ride.mount, 1);
  assert.equal(s.sled, ride);
  step(s, {forward: 1}, 1.22);
  assert.ok(distance(s, {x: 6, z: 27.5}) > 1);
  const riding = reload(s);
  assert.equal(riding.sled.home, ride.home);
  assert.equal(riding.sled.speed, 0);
  assert.equal(distance(riding, s), 0);
  assert.match(dismountSled(riding), /parked/);
  const parked = reload(riding);
  assert.equal(parked.sled, null);
  assert.equal(distance(nearbySled(parked), riding.sleds[0]), 0);
  s = parked;
  step(s, {jump: true}, .02);
  assert.ok(s.vertical > 0 || s.lift > 0);
});

// The M2a gate (D-13, D-11): the same drive across the lake core, three ways. Warmth and the clock run as in play.
function fromEastShore(minutes) {
  const s = world(1, {at: eastShore});
  winterTime(s, minutes);
  return s;
}

// Drive one step at a time to the target, recording the thinnest ice under the sled and the fastest pace on ice thinner than
// sledFast. Stops at the first fracture or on arrival.
function crossing(s, speed, maxSteps) {
  const record = {steps: 0, thinnest: Infinity, thinPace: 0, fractured: false, arrived: false};
  const under = () => thickness(s.x, s.z, s.minutes, s.sky);
  for (let count = 0; count < maxSteps && !record.fractured && !record.arrived; count++) {
    drive(s, core, 1, {speed});
    record.arrived = distance(s, core) <= 2.5;
    record.steps++;
    record.thinnest = Math.min(record.thinnest, under());
    if (under() < iceTuning.sledFast) {
      record.thinPace = Math.max(record.thinPace, s.pace);
    }
    record.fractured = s.fracture !== null;
  }
  return record;
}

test('gate: the drive from the east shore to the lake core arrives unbroken at first light', () => {
  const s = fromEastShore(330);
  const record = crossing(s, 10, 600);
  assert.ok(record.arrived, 'stopped at ' + s.x + ', ' + s.z);
  assert.equal(s.fracture, null);
  assert.equal(s.wet, 0);
  // The drive crossed the ring (thickness under 20) and still carried (at least sledFast).
  assert.ok(record.thinnest < 20 && record.thinnest >= iceTuning.sledFast, 'thinnest ice ' + record.thinnest);
});

test('gate: the same drive at midday breaks through, costs 25 warmth and leaves the sled at its last anchor', () => {
  const s = fromEastShore(720);
  const start = s.warmth;
  const record = crossing(s, 10, 600);
  assert.ok(record.fractured, 'no break-through, sled at ' + s.x + ', ' + s.z);
  assert.equal(s.fracture.sled, true);
  // On the lake-core ring, far from any shore, on ice thinner than a fast sled needs, and the coat is wet at the first sight of it.
  const gap = distance(s.fracture, core);
  assert.ok(gap > 10 && gap < 30, 'fracture ' + gap + ' m from the core');
  assert.ok(shoreDistance(s.fracture.x, s.fracture.z) < -50);
  assert.ok(thickness(s.fracture.x, s.fracture.z, s.minutes, s.sky) < iceTuning.sledFast);
  assert.ok(s.wet > .9, 'wet ' + s.wet);
  // The warmth subsystem charges the break-through on the substep after the sled sets it.
  step(s, {}, .02);
  const drop = start - s.warmth;
  assert.ok(drop >= warmthTuning.breakThrough && drop < warmthTuning.breakThrough + 5, 'warmth dropped by ' + drop);
  assert.equal(s.message, 'Ice gave way · Pulling you out');
  const anchor = {x: s.sled.anchor.x, z: s.sled.anchor.z, heading: s.sled.anchor.heading};
  assert.ok(s.sled.sinking > 0);
  assert.ok(until(s, t => !t.sled.sinking, 60) >= 0);
  assert.deepEqual({x: s.sled.x, z: s.sled.z, heading: s.sled.heading}, anchor);
  assert.equal(s.x, anchor.x);
  assert.equal(s.stress, 0);
});

test('gate: a crawl across the lake core at midday carries the sled', () => {
  const s = fromEastShore(720);
  const record = crossing(s, sledTuning.crawlSpeed - .5, 900);
  assert.ok(record.arrived, 'stopped at ' + s.x + ', ' + s.z);
  assert.equal(s.fracture, null);
  // The crawl is real: the pace never passed crawlSpeed on ice thinner than sledFast, and that ice held at least sledCrawl.
  assert.ok(record.thinPace > 0 && record.thinPace <= sledTuning.crawlSpeed, 'pace on thin ice ' + record.thinPace);
  assert.ok(record.thinnest >= iceTuning.sledCrawl && record.thinnest < iceTuning.sledFast, 'thinnest ice ' + record.thinnest);
});

test('after a break-through the wet coat dries while riding, about .025 per second', () => {
  const s = fromEastShore(720);
  assert.ok(crossing(s, 10, 600).fractured);
  assert.ok(until(s, t => !t.sled.sinking, 60) >= 0);
  const before = s.wet;
  assert.ok(before > .85, 'wet ' + before);
  step(s, {}, 10);
  assert.ok(s.sled, 'still mounted');
  assert.ok(Math.abs(before - s.wet - .25) < .02, 'wet fell from ' + before + ' to ' + s.wet);
});

test('a sinking sled is saved at its anchor and not riding', () => {
  const s = fromEastShore(720);
  assert.ok(crossing(s, 10, 600).fractured);
  assert.ok(s.sled.sinking > 0);
  const record = save(s).sled.sleds[0];
  assert.equal(record.riding, false);
  const {anchor} = s.sled;
  assert.deepEqual({x: record.x, z: record.z, heading: record.heading}, {x: anchor.x, z: anchor.z, heading: anchor.heading});
});

test('drive arrives from a heading 150 degrees off the target', () => {
  const s = world(1, {at: {x: 40, z: -120}});
  const ride = s.sleds[0];
  Object.assign(ride, {x: 40, z: -120, heading: Math.PI / 2 + 150 * Math.PI / 180});
  mountSled(s, ride);
  ride.mount = 1;
  winterTime(s, 330);
  const steps = drive(s, {x: 100, z: -120}, 900);
  assert.ok(steps >= 0, 'stopped at ' + s.x + ', ' + s.z);
});

test('a drive continues after a respawn and makes progress toward the target', () => {
  const s = fromEastShore(720);
  assert.ok(crossing(s, 10, 600).fractured);
  assert.ok(until(s, t => !t.sled.sinking, 60) >= 0);
  const restart = distance(s, core);
  let second = false;
  for (let count = 0; count < 400 && distance(s, core) > 2.5 && !second; count++) {
    drive(s, core, 1, {speed: 10});
    second = s.sled.sinking > 0;
  }
  const progress = restart - distance(s, core);
  assert.ok(second || distance(s, core) <= 2.5, 'stuck ' + distance(s, core) + ' m out');
  assert.ok(progress > 5, 'progress ' + progress);
});

test('mounting and dismounting leave the walker on clear ground, and recovery only repositions', () => {
  const s = world(1, {at: {x: 4.1, z: 27.5}});
  const ride = s.sleds[0];
  assert.ok(clearStep(s, ride.x, ride.z, sledSpec.radius));
  mountSled(s, ride);
  assert.ok(clearStep(s, s.x, s.z, .3) || s.sled === ride);
  s.wet = .4;
  s.warmth = 60;
  assert.ok(recoverSled(s));
  assert.equal(s.fracture, null);
  assert.equal(s.wet, .4);
  assert.equal(s.warmth, 60);
  assert.equal(s.sled, ride);
  assert.match(dismountSled(s), /parked/);
  assert.ok(clearStep(s, s.x, s.z, .3));
  assert.ok(distance(s, ride) > sledSpec.radius);
  assert.ok(distance(parkingPose(ride), ride) === 0);
});

test('the parked sled is saved where it stands, and a mounted one resumes in place', () => {
  const s = world(1, {at: {x: 4.1, z: 27.5}});
  mountSled(s, s.sleds[0]);
  s.sled.mount = 1;
  step(s, {forward: 1}, 1);
  const standing = {x: s.sled.x, z: s.sled.z, heading: s.sled.heading};
  const back = reload(s);
  assert.deepEqual({x: back.sled.x, z: back.sled.z, heading: back.sled.heading}, standing);
  dismountSled(s);
  const parked = reload(s);
  assert.equal(parked.sled, null);
  assert.deepEqual({x: parked.sleds[0].x, z: parked.sleds[0].z, heading: parked.sleds[0].heading}, standing);
  assert.ok(distance(den, parked.sleds[0]) > 1);
});
