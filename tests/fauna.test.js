// New test for render/fauna.js on the fixture world: deer herds and habitat animals draw as instances, the nearest herds first, and
// nothing draws beyond range.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../site/vendor/three.module.min.js';
import { drawFauna, drawRange, maxDeer } from '../site/render/fauna.js';
import { ravenFlock } from '../site/render/wildlife.js';
import { forestAnimal } from '../site/render/forest-fauna.js';
import { sightings, visibleAnimal } from '../site/sim/sightings.js';
import { distance } from '../site/sim/region.js';
import { world, teleport } from './fixture.js';

function meshes() {
  const parent = new T.Group();
  const update = drawFauna(parent);
  const [shapes, bone, bodies, shadows] = parent.children;
  return { parent, update, shapes, bone, bodies, shadows };
}

const habitatIn = (s) => sightings.filter((p) => distance(s, p) <= drawRange && visibleAnimal(s, p)).length;

test('the herds in range draw as one body and one shadow each', () => {
  const s = world(1, { at: { x: 0, z: 22 } });
  const deerIn = s.deer.filter((p) => distance(s, p) <= drawRange).length;
  assert.ok(deerIn > 0, 'the spawn has herds in range');
  const { update, parent, bodies, shadows, shapes, bone } = meshes();
  assert.equal(parent.children.length, 4);
  update(s);
  assert.equal(bodies.count, Math.min(maxDeer, deerIn));
  assert.equal(shadows.count, bodies.count + habitatIn(s));
  assert.ok(shapes.count > bodies.count * 20, `${shapes.count} shapes`);
  assert.ok(bone.count > 0);
  assert.ok([shapes, bone, bodies, shadows].every((m) => m.visible));
  assert.ok(shapes.count <= shapes.instanceMatrix.count && bone.count <= bone.instanceMatrix.count);
});

test('nothing draws beyond range', () => {
  const s = world(1);
  teleport(s, { x: -450, z: 450 });
  assert.equal(s.deer.filter((p) => distance(s, p) <= drawRange).length, 0);
  const { update, shapes, bone, bodies, shadows } = meshes();
  update(s);
  for (const m of [shapes, bone, bodies, shadows]) {
    assert.equal(m.count, 0);
    assert.equal(m.visible, false);
  }
});

test('a herd steps out of range and its instance goes with it', () => {
  const s = world(1, { at: { x: 12, z: 12 } });
  const { update, bodies } = meshes();
  update(s);
  const before = bodies.count;
  assert.ok(before >= 2);
  for (const p of s.deer.filter((d) => d.id === 0)) {
    p.x += 200;
  }
  update(s);
  assert.equal(bodies.count, before - 2);
});

test('the nearest herds are kept when more than the cap are in range', () => {
  const s = world(1, { at: { x: 0, z: 22 } });
  const crowd = s.deer.map((p, i) => ({ ...p, x: 3 + i, z: 22 }));
  s.deer = crowd;
  const { update, bodies } = meshes();
  update(s);
  assert.equal(bodies.count, maxDeer);
});

test('habitat animals draw where the sightings put them, and the pine animal only at night', () => {
  const spots = sightings.filter((p) => visibleAnimal({ minutes: 12 * 60 }, p)).map((p) => ({ x: p.x, z: p.z }));
  const day = world(1);
  for (const at of spots) {
    teleport(day, at);
    day.minutes = 12 * 60;
    const { update, shadows } = meshes();
    update(day);
    assert.ok(shadows.count >= 1, `an animal at ${at.x}, ${at.z}`);
  }
  const pine = sightings.find((p) => !visibleAnimal({ minutes: 12 * 60 }, p));
  assert.ok(pine);
  const night = world(1);
  teleport(night, { x: pine.x, z: pine.z });
  const probe = meshes();
  night.minutes = 12 * 60;
  probe.update(night);
  const noon = probe.shadows.count;
  night.minutes = 22.5 * 60;
  probe.update(night);
  assert.equal(probe.shadows.count, noon + 1);
});

test('reduce draws the same instances still', () => {
  const s = world(1, { at: { x: 12, z: 12 } });
  s.time = 12.3;
  const live = meshes();
  const still = meshes();
  live.update(s, false);
  still.update(s, true);
  assert.equal(live.shapes.count, still.shapes.count);
  assert.equal(live.bodies.count, still.bodies.count);
});

test('forestAnimal draws each habitat species through the primitives it is given', () => {
  for (const p of sightings) {
    const calls = { oval: 0, link: 0 };
    forestAnimal({ ...p, heading: 0, lift: 0, phase: 0, pace: 0 }, 1, false, () => calls.oval++, () => calls.link++);
    assert.ok(calls.oval + calls.link > 5, p.species);
  }
});

test('ravenFlock adds eight ravens that show only for the first 4.6 seconds', () => {
  const track = new T.Group();
  const fly = ravenFlock(track);
  const [birds] = track.children;
  assert.equal(birds.count, 8);
  fly(-1, 0, 0, 0, 1);
  assert.equal(birds.visible, false);
  fly(1, 0, 0, 0, 1);
  assert.equal(birds.visible, true);
  fly(4.6, 0, 0, 0, -1);
  assert.equal(birds.visible, false);
});
