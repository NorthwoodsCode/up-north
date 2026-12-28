// New test for render/terrain.js: terrain() carries typed uniforms, contacts() writes the paw uniforms of a rig, and streamScene builds
// one ground mesh per streamed tile of a fixture world.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Texture, Vector2, Vector3, Vector4 } from '../site/vendor/three.module.min.js';
import { world } from './fixture.js';
import { fullRig } from './fixture-rig.js';
import { terrain, contacts, streamScene } from '../site/render/terrain.js';

const maps = Object.fromEntries(
  ['horizon', 'lake', 'granite', 'graniteNormal', 'inclusions', 'bark', 'needles', 'needleMask', 'fir'].map((k) => [k, new Texture()]),
);
const lighting = { uniforms: {} };

test('terrain() has the uniforms the first act needs, typed', () => {
  const material = terrain(maps, false, {}, { texture: new Texture() }, new Vector2());
  const u = material.uniforms;
  assert.equal(u.wolves.value.length, 2);
  assert.ok(u.wolves.value.every((v) => v instanceof Vector4));
  assert.equal(u.paws.value.length, 8);
  assert.ok(u.paws.value.every((v) => v instanceof Vector3));
  assert.ok(u.mirror.value instanceof Texture);
  assert.equal(u.mirrorWeight.value, 0);
  assert.ok(u.resolution.value instanceof Vector2);
  assert.deepEqual(u.fracture.value.toArray(), [0, 0, 100]);
  assert.equal(u.stress.value, 0);
  assert.ok(u.weak.value.length > 0);
  for (const dropped of ['camp', 'fieldLight', 'rinkOpen', 'stabilized', 'scan', 'wake', 'headlight', 'lightBar']) {
    assert.equal(dropped in u, false, dropped);
  }
  assert.equal(terrain(maps, true, {}, { texture: new Texture() }, new Vector2()).defines.FROSTED, 1);
});

test('contacts() writes the wolf slot and the four paws of a rig', () => {
  const rig = fullRig();
  rig.root.updateMatrixWorld(true);
  const u = terrain(maps, false, {}, { texture: new Texture() }, new Vector2()).uniforms;
  contacts(u, 0, { x: 1, z: 2, heading: 0, lift: 0 }, rig);
  const wolf = u.wolves.value[0];
  assert.equal(wolf.x, 1);
  assert.equal(wolf.y, 2);
  assert.ok(Math.abs(wolf.z) < 1e-9 && Math.abs(wolf.w + 1) < 1e-9);
  for (let j = 0; j < 4; j++) {
    const paw = u.paws.value[j];
    assert.ok(Number.isFinite(paw.x) && Number.isFinite(paw.y), 'paw ' + j);
    assert.ok(paw.z >= 0 && paw.z <= 1);
  }
  contacts(u, 1, { x: 0, z: 0, heading: 0, lift: 1 }, rig);
  assert.ok(Math.abs(u.wolves.value[1].w + 1.17 * 1.71) < 1e-9);
});

test('streamScene adds one ground mesh per tile of the fixture window', () => {
  const s = world(1);
  const group = new Group();
  const land = new Group();
  const focus = new Vector2();
  const material = terrain(maps, true, {}, { texture: new Texture() }, focus);
  const trees = streamScene(group, land, material, maps, true, lighting, focus);
  assert.equal(s.tiles.size, 25);
  trees(s, 1, false);
  assert.equal(land.children.length, 0);
  for (let i = 0; i < 30 && land.children.length < 25; i++) trees(s, 1, true);
  assert.equal(land.children.length, 25);
  assert.ok(land.children.every((m) => m.material === material));
  assert.deepEqual(focus.toArray(), [s.x, s.z]);
  // The tile under the walker is drawn; moving the window disposes tiles that left it.
  assert.ok(land.children.some((m) => m.visible));
  s.x += 96;
  s.tiles = new Map([...s.tiles].slice(0, 5));
  trees(s, 1, false);
  assert.equal(land.children.length, 5);
});
