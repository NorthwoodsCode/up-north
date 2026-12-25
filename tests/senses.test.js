// New at M2a: scent freshness and fading, scent cleanup, the westerly wind and its drift, the downwind cone, and save round trips.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, reload} from './fixture.js';
import {step} from '../site/sim/state.js';
import {layScent, scentAge, scentStrength, visionClass, windAt, downwind, freshestScent} from '../site/sim/senses.js';
import {conditions} from '../site/sim/winter.js';

test('a scent is fresh before four minutes and old after', () => {
  const s = world();
  const point = layScent(s, 1, 2);
  assert.equal(point.laid, s.time);
  assert.equal(visionClass(scentAge(point, point.laid + 234)), 'fresh');
  assert.equal(visionClass(scentAge(point, point.laid + 246)), 'old');
});

test('scent age is real minutes of sim time and strength halves every six of them', () => {
  assert.equal(scentStrength(0), 1);
  assert.ok(Math.abs(scentStrength(6) - .5) < 1e-12);
  assert.ok(Math.abs(scentStrength(12) - .25) < 1e-12);
  assert.ok(Math.abs(scentAge({laid: 10}, 370) - 6) < 1e-12);
  assert.ok(Math.abs(scentStrength(scentAge({laid: 0}, 360)) - .5) < 1e-12);
});

test('the step drops points older than six half-lives and keeps newer ones', () => {
  const s = world();
  layScent(s, 0, 0, 'old');
  s.time += 40 * 60;
  layScent(s, 1, 1, 'new');
  step(s, {}, 1);
  assert.deepEqual(s.scents.map(p => p.by), ['new']);
});

test('wind stays within thirty degrees of westerly and carries the sky strength', () => {
  const sky = {};
  for (let minutes = 0; minutes < 4320; minutes += 10) {
    const w = windAt(minutes, conditions(minutes, sky));
    assert.ok(Math.abs(w.dir - Math.PI / 2) <= Math.PI / 6 + 1e-9, 'minute ' + minutes);
    assert.equal(w.strength, sky.wind);
  }
});

test('the wind is continuous across the three-day wrap', () => {
  const sky = {wind: 1};
  assert.ok(Math.abs(windAt(4320, sky).dir - windAt(0, sky).dir) < 1e-9);
});

test('the step keeps s.wind current', () => {
  const s = world();
  step(s, {}, .1);
  const expected = windAt(s.minutes, s.sky);
  assert.ok(Math.abs(s.wind.dir - expected.dir) < 1e-9);
  assert.equal(s.wind.strength, s.sky.wind);
});

test('downwind holds east of the wolf in a westerly and fails west of it', () => {
  const westerly = {dir: Math.PI / 2, strength: 8};
  const wolf = {x: 0, z: 0};
  assert.equal(downwind(westerly, wolf, {x: 10, z: 1}), true);
  assert.equal(downwind(westerly, wolf, {x: -10, z: 0}), false);
  assert.equal(downwind(westerly, wolf, {x: 0, z: 10}), false);
});

test('scents survive save and reload, and the freshest is found by owner', () => {
  const s = world();
  layScent(s, 3, 4);
  s.time += 60;
  layScent(s, 5, 6);
  layScent(s, 7, 8, 'walker');
  const t = reload(s);
  assert.deepEqual(t.scents, s.scents);
  assert.equal(freshestScent(t, 'birch').x, 5);
  assert.equal(freshestScent(t, 'walker').x, 7);
  assert.equal(freshestScent(t, 'nobody'), null);
});
