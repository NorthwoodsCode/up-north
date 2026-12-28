// New for M1: the walker's world-edge clamp, bounded loading and the relay flags it owns until the relay subsystem at M4b.
// M3a: the gait (stride, phase, heading, turn) advances with movement, from sim/gait.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, teleport, reload} from './fixture.js';
import {step, load, save} from '../site/sim/state.js';
import {inBounds, northEdge, radius} from '../site/sim/region.js';

const edges = [
  {name: 'east', from: {x: 470, z: 0}, yaw: Math.PI / 2, onEdge: s => s.x === radius},
  {name: 'west', from: {x: -470, z: 0}, yaw: -Math.PI / 2, onEdge: s => s.x === -radius},
  {name: 'south', from: {x: 0, z: 470}, yaw: Math.PI, onEdge: s => s.z === radius},
  {name: 'north', from: {x: 0, z: -470}, yaw: 0, onEdge: s => s.z === northEdge}
];

for (const edge of edges) {
  test(`sprinting ${edge.name} for ten seconds stops at the world edge`, () => {
    const s = teleport(world(), edge.from);
    for (let i = 0; i < 100; i++) step(s, {forward: 1, sprint: true, yaw: edge.yaw}, .1);
    assert.ok(inBounds(s.x, s.z), `left the world at ${s.x}, ${s.z}`);
    assert.ok(edge.onEdge(s), `stopped at ${s.x}, ${s.z}`);
  });
}

test('a reload keeps the relay flags', () => {
  const s = world();
  s.relay.lake = true;
  const back = reload(s);
  assert.equal(back.relay.lake, true);
  assert.equal(back.relay.city, false);
  assert.equal(back.relay.lit, false);
});

test('a blob with a position outside the world loads at spawn', () => {
  world();
  const blob = save(world());
  blob.position = {x: radius + 50, z: 10, yaw: 1};
  const s = load(blob);
  assert.equal(s.x, 0);
  assert.equal(s.z, 22);
});

test('a fresh walker has no fracture', () => {
  assert.equal(world().fracture, null);
});

test('the gait advances while the walker moves and the body faces the way it went', () => {
  const s = world(1);
  for (let i = 0; i < 60; i++) step(s, {forward: 1, yaw: 0}, .1);
  assert.ok(s.pace > 1, `pace ${s.pace}`);
  assert.ok(s.stride > 1, `stride ${s.stride}`);
  assert.ok(s.phase > 1, `phase ${s.phase}`);
  assert.ok(Math.abs(s.heading) < .01, `heading ${s.heading}`);
  const phase = s.phase;
  for (let i = 0; i < 40; i++) step(s, {forward: 1, yaw: Math.PI / 2}, .1);
  assert.ok(s.phase > phase, 'the stride goes on');
  assert.ok(s.heading > 1, `the body turned toward the way it moved: ${s.heading}`);
  for (let i = 0; i < 40; i++) step(s, {}, .1);
  const resting = s.phase;
  step(s, {}, .1);
  assert.equal(s.phase, resting, 'a still walker does not stride');
  assert.ok(Math.abs(s.turn) < .01, `the lean settles: ${s.turn}`);
});
