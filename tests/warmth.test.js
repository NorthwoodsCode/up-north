// New at M2a: warmth drain in the open and in lee (lee slows the drain; the lit den restores), the break-through cost, gentle winter,
// the stamina cap and saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, reload} from './fixture.js';
import {step} from '../site/sim/state.js';
import {winterTime} from '../site/sim/winter.js';
import {drainRate, restoreRate, litShelter} from '../site/sim/warmth.js';
import {warmth} from '../site/content/tuning.js';

// Clear midday (minute 720: full daylight, no storm). The clock is pinned there and shelter is set by hand each step,
// because the clock re-derives both; the drain rates are per second of sim time, so "minutes" below are real minutes of play.
function midday(sheltered, at = {x: 200, z: 0}) {
  const s = world(1, {at});
  const pin = () => {
    winterTime(s, 720);
    s.sky.sheltered = sheltered;
    s.sky.check = Infinity;
  };
  pin();
  return {s, pin};
}

function minutesToZero(sheltered, setup = () => {}) {
  const {s, pin} = midday(sheltered);
  setup(s);
  const start = s.time;
  while (s.warmth > 0 && s.time - start < 3600) {
    pin();
    step(s, {}, .5);
  }
  return (s.time - start) / 60;
}

const within = (value, target) => Math.abs(value - target) <= target * .1;

test('the open rate is a hundred in six minutes and the lee rate a hundred in fifteen, with no storm term', () => {
  const {s} = midday(false);
  assert.ok(Math.abs(drainRate(s) - 100 / 360) < 1e-12);
  s.sky.storm = 1;
  assert.ok(Math.abs(drainRate(s) - 100 / 360) < 1e-12);
  s.sky.sheltered = true;
  assert.ok(Math.abs(drainRate(s) - 100 / 900) < 1e-12);
  assert.ok(Math.abs(restoreRate(s) - warmth.daylightPerMinute / 60) < 1e-12);
});

// Measured at M2a: 6.825 minutes in the open and 21.433 in lee at a clear midday, daylight's two a minute included.
test('net of daylight, a clear midday in the open takes about 6.8 minutes to reach zero', () => {
  const minutes = minutesToZero(false);
  assert.ok(within(minutes, 6.8), 'minutes ' + minutes);
});

test('net of daylight, a clear midday in lee takes about 21 minutes to reach zero', () => {
  const minutes = minutesToZero(true);
  assert.ok(within(minutes, 21.4), 'minutes ' + minutes);
});

test('a wet coat doubles the drain and gentle winter halves it', () => {
  const {s} = midday(false);
  const base = drainRate(s);
  s.wet = 1;
  assert.ok(Math.abs(drainRate(s) - base * 2) < 1e-12);
  s.wet = 0;
  s.gentle = true;
  assert.ok(Math.abs(drainRate(s) - base / 2) < 1e-12);
  const minutes = minutesToZero(false, t => {
    t.gentle = true;
  });
  assert.ok(minutes > 2 * 6.8, 'minutes ' + minutes);
});

test('the lit den restores about ten a minute plus daylight', () => {
  const {s, pin} = midday(true, {x: 0, z: 30});
  assert.equal(litShelter(s), true);
  s.warmth = 10;
  pin();
  const rate = drainRate(s);
  step(s, {}, .5);
  const perMinute = (s.warmth - 10) / .5 * 60;
  assert.ok(Math.abs(perMinute - (10 + warmth.daylightPerMinute - rate * 60)) < .6, 'per minute ' + perMinute);
  assert.ok(perMinute > 0);
});

test('daylight adds its two a minute and none at night', () => {
  const {s} = midday(true);
  assert.ok(Math.abs(restoreRate(s) * 60 - warmth.daylightPerMinute) < 1e-9);
  winterTime(s, 60);
  assert.equal(s.sky.day, 0);
  assert.equal(restoreRate(s), 0);
});

// After the same break-through, lee only slows the drain (warmth still falls) and the lit den is what restores it.
test('after a break-through, lee ends higher than the open and the lit den higher than both', () => {
  const ends = {};
  for (const [label, sheltered, at] of [['open', false, {x: 200, z: 0}], ['lee', true, {x: 200, z: 0}], ['den', true, {x: 0, z: 30}]]) {
    const {s, pin} = midday(sheltered, at);
    s.fracture = {x: s.x, z: s.z, time: s.time};
    for (let i = 0; i < 120; i++) {
      pin();
      step(s, {}, .5);
    }
    ends[label] = s.warmth;
  }
  assert.ok(ends.lee > ends.open, JSON.stringify(ends));
  assert.ok(ends.den > ends.lee, JSON.stringify(ends));
  assert.ok(ends.lee < 75, 'lee alone does not restore: ' + ends.lee);
});

test('a break-through costs twenty-five once', () => {
  const {s, pin} = midday(true);
  s.warmth = 80;
  s.fracture = {x: s.x, z: s.z, time: s.time};
  pin();
  step(s, {}, .01);
  const after = s.warmth;
  assert.ok(Math.abs(after - 55) < .5, 'warmth ' + after);
  pin();
  step(s, {}, .01);
  assert.ok(s.warmth > after - .1, 'charged again: ' + s.warmth);
});

test('low warmth caps stamina at the floor and slows the sprint', () => {
  const {s, pin} = midday(true);
  s.warmth = 20;
  s.stamina = 1;
  pin();
  step(s, {}, .01);
  assert.equal(s.staminaCap, .3);
  assert.equal(s.stamina, .3);
  assert.ok(Math.abs(s.sprintFactor - .76) < .01);
});

test('warmth survives save and reload', () => {
  const s = world();
  s.warmth = 42;
  s.gentle = true;
  const t = reload(s);
  assert.equal(t.warmth, 42);
  assert.equal(t.gentle, true);
});
