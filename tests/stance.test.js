// New test for render/stance.js groundPose on a fresh rig at the spawn on the real ground: the root sits in the band of the four paw
// samples, the heading turns the root, the gait length grows with pace, and reduced motion keeps the same transform.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundPose } from '../site/render/stance.js';
import { bodyScale } from '../site/render/wolf/motion.js';
import { ground } from '../site/sim/region.js';
import { freshRig } from './fixture-rig.js';

const spawn = { x: 0, z: 22 };

function stand(rig, extra = {}, reduce = false, t = 3.2) {
  groundPose(rig, { ...spawn, heading: 0, pace: 0, lift: 0, phase: 0, turn: 0, ...extra }, t, bodyScale, reduce);
  return rig.root;
}

function transform(root) {
  return [root.position.x, root.position.y, root.position.z, root.rotation.x, root.rotation.y, root.rotation.z, root.scale.x];
}

test('root height stays inside the band of the four paw samples', () => {
  const root = stand(freshRig());
  // Heading 0 faces -z, so forward f is -z and side r is +x; the samples are the four paws.
  const paws = [[.75, .34], [.75, -.34], [-1, .34], [-1, -.34]].map(([f, r]) => ground(spawn.x + bodyScale * r, spawn.z - bodyScale * f));
  const low = Math.min(...paws) - .009;
  const high = Math.max(...paws) - .009;
  assert.ok(root.position.y >= low - 1e-9 && root.position.y <= high + 1e-9, `${low} <= ${root.position.y} <= ${high}`);
  assert.equal(root.scale.x, bodyScale);
});

test('rotation.y follows the heading', () => {
  for (const heading of [0, 1.1, -2.4]) {
    const root = stand(freshRig(), { heading });
    assert.ok(Math.abs(root.rotation.y - (Math.PI / 2 - heading)) < 1e-9, `heading ${heading}`);
    assert.equal(root.rotation.order, 'YZX');
  }
  const a = stand(freshRig(), { heading: 0 }).rotation.y;
  const b = stand(freshRig(), { heading: 1 }).rotation.y;
  assert.ok(Math.abs(a - b - 1) < 1e-9);
});

test('the gait length scales with pace', () => {
  const rig = freshRig();
  const lengths = [];
  const pose = rig.pose;
  rig.pose = (...args) => {
    lengths.push(args[6].length);
    return pose(...args);
  };
  stand(rig, { pace: 0 });
  stand(rig, { pace: 7 });
  stand(rig, { pace: 9 });
  assert.equal(lengths.length, 3);
  assert.ok(lengths[0] < lengths[1] && lengths[1] < lengths[2], lengths.join(', '));
  assert.ok(Math.abs(lengths[0] - 2.32 / bodyScale) < 1e-9);
  assert.ok(Math.abs(lengths[2] - 4.426 / bodyScale) < 1e-9);
});

test('reduce gives the same transform', () => {
  for (const extra of [{}, { pace: 6, heading: .7 }, { lift: .4, turn: .2 }]) {
    assert.deepEqual(transform(stand(freshRig(), extra, true)), transform(stand(freshRig(), extra, false)));
  }
});

test('a missing field counts as zero and every transform is finite', () => {
  const rig = freshRig();
  groundPose(rig, { x: 0, z: 22, heading: 0 }, 1);
  assert.ok(transform(rig.root).every(Number.isFinite));
  assert.ok(Math.abs(rig.root.position.y - (ground(0, 22) - .009)) < 1);
});

test('reduce stills the idle ear motion', () => {
  const still = freshRig();
  const live = freshRig();
  const rest = freshRig();
  stand(still, {}, true, 1.3);
  stand(rest, {}, true, 7.9);
  stand(live, {}, false, 1.3);
  const earY = (rig) => rig.ears.map(({ ear }) => ear.rotation.y);
  assert.notDeepEqual(earY(live), earY(still));
  assert.deepEqual(earY(still), earY(rest), 'reduce gives the same ears at any time');
});
