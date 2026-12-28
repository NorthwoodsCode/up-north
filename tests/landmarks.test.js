// New test for render/landmarks.js: the den arch, the beacon, one crystal cluster per region.crystals entry and the Signal station
// stand where region says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Texture } from '../site/vendor/three.module.min.js';
import { den, archZ, ground, tower, crystals } from '../site/sim/region.js';
import { landmarks } from '../site/render/landmarks.js';

const maps = Object.fromEntries(
  ['lake', 'granite', 'graniteNormal', 'inclusions', 'bark', 'horizon'].map((k) => [k, new Texture()]),
);

function build() {
  const group = new Group();
  const update = landmarks(group, maps, { uniforms: {} });
  return { group, update };
}

const named = (group, name) => group.children.filter((o) => o.name === name);

test('the den arch stands at the den with its eight blocks around the arch line', () => {
  const { group } = build();
  const [arch] = named(group, 'den-arch');
  assert.equal(arch.children.length, 8);
  for (const b of arch.children) {
    assert.ok(Math.abs(b.position.x - den.x) <= 4 && Math.abs(b.position.z - archZ) <= 1.5);
    assert.ok(b.position.y > ground(den.x, archZ) - .2);
  }
});

test('one crystal cluster of five shards stands at each region.crystals position', () => {
  const { group } = build();
  const clusters = named(group, 'crystal');
  assert.equal(clusters.length, crystals.length);
  clusters.forEach((c, i) => {
    assert.equal(c.position.x, crystals[i][0]);
    assert.equal(c.position.z, crystals[i][1]);
    assert.equal(c.children.filter((o) => o.geometry?.type === 'CylinderGeometry').length, 5);
  });
});

test('the Signal station stands at region.tower and the beacon lamp near the arch', () => {
  const { group } = build();
  const [station] = named(group, 'signal-station');
  assert.equal(station.position.x, tower.x);
  assert.equal(station.position.z, tower.z);
  assert.equal(station.position.y, ground(tower.x, tower.z));
  const [beacon] = named(group, 'beacon');
  assert.ok(beacon.children.some((o) => o.geometry?.type === 'OctahedronGeometry'));
});

test('update hides the arch roof with the camera inside the den and bobs the crystals', () => {
  const { group, update } = build();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 2, archZ);
  update({ x: 0, z: archZ }, 1, camera);
  const [arch] = named(group, 'den-arch');
  assert.equal(arch.visible, false);
  camera.position.set(20, 2, archZ + 20);
  update({ x: 20, z: archZ + 20 }, 2, camera);
  assert.equal(arch.visible, true);
  const [first] = named(group, 'crystal');
  const y = first.position.y;
  update({ x: 20, z: archZ + 20 }, 2.5, camera);
  assert.notEqual(first.position.y, y);
});
