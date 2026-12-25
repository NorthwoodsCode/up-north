// Ported from OLD tests/drift.test.js: kept the sled row of every case (rest and reverse cannot start a slide, the powered drift,
// countersteer, diagonal hold, the ice slide, boost cut-out and the clearing events, thin ice keeps the original controls);
// dropped the pickup, ATV, sedan and aircraft, rail and equipment cases, and the snow-track assertion (tracks are cut).
// Loosened or moved: the diagonal hold asserts a speed above 11 (OLD: 13, on a pickup), the thin-ice case rolls at 4 m/s (OLD: 8), the
// ice pose is the lake at (40, -120) (OLD: a frozen stretch at (0, -75)), and the brake case holds the brake input for 1.5 s (OLD sent
// a one-shot brake action).
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, reload} from './fixture.js';
import {step} from '../site/sim/state.js';
import {driftLabel} from '../site/sim/drift.js';
import {mountSled, recoverSled, dismountSled} from '../site/sim/sled.js';
import {winterTime} from '../site/sim/winter.js';

const corner = {forward: 1, right: 1, drift: true};
// A wide packed-road clearing (the Packed trail surface all along a drift) and the lake ice, both clear of solids.
const clearing = {x: 308, z: -224, heading: Math.PI};
// The lake pose replaces OLD's ice pose, which lay on ground this world no longer has.
const lake = {x: 40, z: -120, heading: Math.PI / 2};

// A mounted sled at a point, heading as given, with the given speed; the clock sits at first light, a clear morning.
function rolling(speed = 13, at = clearing) {
  const s = world(1, {at});
  const ride = s.sleds[0];
  Object.assign(ride, {x: at.x, z: at.z, heading: at.heading});
  mountSled(s, ride);
  ride.mount = 1;
  ride.pace = Math.abs(speed);
  ride.speed = speed;
  winterTime(s, 330);
  return s;
}

test('holding drift in a straight line, at rest or in reverse cannot start a slide', () => {
  const s = rolling(0);
  const ride = s.sled;
  step(s, {drift: true, right: 1}, .4);
  assert.equal(ride.pace, 0);
  assert.equal(driftLabel(ride), 'Reach 12 mph');
  step(s, {...corner, forward: -1}, .8);
  assert.ok(ride.speed < 0);
  assert.equal(driftLabel(ride), 'Drive forward');
  assert.ok(!ride.drifting && !ride.slide);
  step(s, {brake: true}, .6);
  step(s, {drift: true, forward: 1}, 1.4);
  assert.ok(ride.pace > 8);
  assert.equal(driftLabel(ride), 'Steer to drift');
  assert.ok(!ride.drifting && !ride.slide);
});

test('powered drift carries speed and exits without a sudden change of course', () => {
  const s = rolling();
  const ride = s.sled;
  step(s, corner, 1.2);
  assert.ok(ride.speed > 10 && ride.slip < -.5 && ride.slip > -.8, 'slip ' + ride.slip + ' speed ' + ride.speed);
  assert.ok(ride.drifting && ride.slide.metres > 9);
  assert.match(driftLabel(ride), /° · \d+ m/);
  const course = ride.heading + ride.slip;
  step(s, {forward: 1}, .2);
  assert.ok(!ride.driftHeld && !ride.drifting);
  assert.ok(Math.abs(ride.heading + ride.slip - course) < .42);
  assert.ok(ride.slip < -.09 && ride.slip > -.4);
  step(s, {forward: 1}, .45);
  assert.ok(Math.abs(ride.slip) < .03);
  assert.match(driftLabel(ride), /^Drift \d+ m$/);
  step(s, {}, 1.3);
  assert.equal(driftLabel(ride), undefined);
});

test('countersteering catches the tail and links a second bend without resetting distance', () => {
  const s = rolling();
  const ride = s.sled;
  step(s, corner, 1.2);
  const start = ride.slide.metres;
  step(s, {...corner, right: -1}, .3);
  assert.ok(Math.abs(ride.slip) < .12);
  step(s, {...corner, right: -1}, .46);
  assert.ok(ride.slip > .5 && ride.slide.metres > start + 6);
  assert.ok(s.yaw > ride.heading);
});

test('holding the stick diagonally sustains the slide, lifting off slows it, ice takes longer to grip', () => {
  const touch = rolling();
  const coast = rolling();
  const road = rolling();
  const ice = rolling(13, lake);
  step(touch, {drift: true, right: Math.SQRT1_2, forward: Math.SQRT1_2}, 1.2);
  step(coast, {drift: true, right: 1}, 1.2);
  // OLD asserted above 13 on a pickup; the sled holds about 12 under the drift's throttle shaping, so the bound is 11.
  assert.ok(touch.sled.speed > 11 && coast.sled.speed < 9, touch.sled.speed + ' ' + coast.sled.speed);
  assert.ok(touch.sled.slip < -.38);
  for (const s of [road, ice]) {
    step(s, corner, 1.2);
  }
  assert.equal(road.sled.surface.name, 'Packed trail');
  assert.equal(ice.sled.surface.name, 'Lake ice');
  assert.ok(ice.sled.slip < road.sled.slip - .08, ice.sled.slip + ' vs ' + road.sled.slip);
  for (const s of [road, ice]) {
    step(s, {}, .25);
  }
  assert.ok(ice.sled.slip < road.sled.slip - .1);
});

test('boost cuts out on entry and stopping, recovering, dismounting and reloading clear the slide', () => {
  for (const key of ['brake', 'recover', 'interact', 'reload']) {
    const s = rolling();
    const ride = s.sled;
    step(s, {boost: true}, .1);
    step(s, {}, .1);
    assert.ok(ride.boost, key);
    step(s, corner, .7);
    assert.ok(ride.slide.metres > 4 && !ride.boost && ride.recharge, key);
    if (key === 'reload') {
      const back = reload(s);
      assert.equal(back.sled.type, 'sled');
      assert.ok(!back.sled.slide && !back.sled.drifting && !back.sled.pace);
    } else if (key === 'brake') {
      // OLD's one-shot brake action is a held brake here, with a 1.5 s settle for the sled to stop.
      step(s, {brake: true}, .1);
      assert.ok(!ride.drifting, key);
      step(s, {brake: true}, 1.5);
      assert.ok(!ride.slide && !ride.driftHeld && !ride.drifting && !ride.pace, key);
    } else {
      if (key === 'recover') {
        recoverSled(s);
      } else {
        dismountSled(s);
      }
      assert.ok(!ride.slide && !ride.driftHeld && !ride.drifting && !ride.pace, key);
    }
  }
});

test('thin ice keeps the original controls, with no drift', () => {
  // OLD rolled a pickup at 8 m/s; the sled's thin-ice speed cap is 5, so the roll starts at 4.
  const s = rolling(4, {x: -63, z: -99, heading: Math.PI / 2});
  step(s, corner, .1);
  assert.equal(s.sled.surface.name, 'Thin ice');
  assert.ok(!s.sled.drifting && s.sled.speed <= 5);
});
