// New test for render/camera.js: followCamera on a plain state at the spawn facing south sits behind (+z of) the walker, above the
// ground, looking toward her; a building behind her shortens the arm; the spring eases the arm back out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../site/vendor/three.module.min.js';
import { followCamera, cameraArm } from '../site/render/camera.js';
import { ground } from '../site/sim/region.js';

const plain = (extra = {}) => ({ x: 0, z: 22, yaw: 0, time: 0, structures: [], ...extra });
const lens = (aspect = 16 / 9) => new T.PerspectiveCamera(57, aspect, .1, 2000);
const wall = (z, extra = {}) => ({ x: 0, z, w: 3, d: .5, y: ground(0, z), h: 12, ...extra });

test('the camera sits behind and above the walker and looks toward her', () => {
  const camera = lens();
  const s = plain();
  followCamera(camera, s);
  assert.ok(camera.position.z > s.z + 3.7, `z ${camera.position.z}`);
  assert.ok(Math.abs(camera.position.x - s.x) < 1e-9);
  assert.ok(camera.position.y > ground(camera.position.x, camera.position.z) + .4);
  assert.ok(camera.position.y > ground(s.x, s.z) + 1);
  const direction = camera.getWorldDirection(new T.Vector3());
  assert.ok(direction.z < -.9, `looking ${direction.toArray()}`);
  const toward = new T.Vector3(s.x - camera.position.x, ground(s.x, s.z) + 1 - camera.position.y, s.z - camera.position.z).normalize();
  assert.ok(direction.dot(toward) > .98);
  assert.equal(camera.far, 1640);
  assert.equal(camera.fov, 57);
});

test('a narrow screen widens the field and pulls the camera further back', () => {
  const wide = lens();
  const tall = lens(.5);
  followCamera(wide, plain());
  followCamera(tall, plain());
  assert.equal(tall.fov, 68);
  assert.ok(tall.position.z > wide.position.z);
});

test('yaw swings the arm round the walker and zoom lengthens it', () => {
  const south = cameraArm(plain(), 5.9);
  const east = cameraArm(plain({ yaw: Math.PI / 2 }), 5.9);
  assert.ok(Math.abs(south.z - 1) < 1e-9 && Math.abs(east.x + 1) < 1e-9);
  const near = lens();
  const far = lens();
  followCamera(near, plain());
  followCamera(far, plain({ zoom: 1.5 }));
  assert.ok(far.position.z > near.position.z);
});

test('a building behind the walker shortens the arm', () => {
  const open = cameraArm(plain(), 5.9);
  const walled = cameraArm(plain({ structures: [wall(27.6)] }), 5.9);
  assert.ok(walled.length < open.length, `${walled.length} < ${open.length}`);
  assert.ok(walled.length > 3.8);
  const near = cameraArm(plain({ structures: [wall(25.4)] }), 5.9);
  assert.ok(near.length < 3.8, 'a close wall keeps the arm short');
  assert.ok(near.rise > 0);
  const aside = cameraArm(plain({ structures: [wall(27.6, { x: 30 })] }), 5.9);
  assert.equal(aside.length, open.length);
});

test('the spring eases the arm out after cover clears', () => {
  const s = plain({ structures: [wall(27.6)] });
  const camera = lens();
  followCamera(camera, s);
  const covered = camera.position.z;
  s.structures = [];
  s.time = .1;
  followCamera(camera, s);
  const easing = camera.position.z;
  s.time = 5;
  followCamera(camera, s);
  const open = camera.position.z;
  assert.ok(covered < easing && easing < open, `${covered} < ${easing} < ${open}`);
  const fresh = lens();
  followCamera(fresh, plain());
  assert.ok(Math.abs(fresh.position.z - open) < .01);
});

test('missing optional fields count as zero, one and empty', () => {
  const camera = lens();
  followCamera(camera, { x: 0, z: 22, yaw: 0, time: 0 });
  assert.ok(camera.position.toArray().every(Number.isFinite));
});
