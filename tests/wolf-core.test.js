// Wolf core (pose, motion, head, anatomy, model, cinema): each module imports in Node, and the lifted helpers match values recorded
// from OLD before the port (D-70), kept in tests/golden/old-values.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as pose from '../site/render/wolf/pose.js';
import * as motion from '../site/render/wolf/motion.js';
import * as model from '../site/render/wolf/model.js';

const recorded = JSON.parse(fs.readFileSync(new URL('./golden/old-values.json', import.meta.url), 'utf8')).motion;
const TOLERANCE = 1e-12;

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < TOLERANCE, `${label}: ${actual} vs ${expected}`);
}

test('each wolf core module imports under Node without a DOM', async () => {
  for (const name of ['pose', 'motion', 'head', 'anatomy', 'model', 'cinema']) {
    const module = await import(`../site/render/wolf/${name}.js`);
    assert.ok(Object.keys(module).length > 0, name);
  }
});

test('ease and mix match the recorded OLD values at 20 sample points', () => {
  assert.equal(recorded.ease.length, 20);
  assert.equal(recorded.mix.length, 20);
  for (const [from, to, t, value] of recorded.ease) {
    near(motion.ease(from, to, t), value, `ease at ${t}`);
  }
  for (const [from, to, t, value] of recorded.mix) {
    near(motion.mix(from, to, t), value, `mix at ${t}`);
  }
});

test('obstaclePose on a plain run matches the recorded OLD values at 10 sample times', () => {
  assert.equal(recorded.obstaclePose.length, 10);
  for (const { time, value } of recorded.obstaclePose) {
    const actual = pose.obstaclePose({ time, jumpAt: -Infinity, jumpPeak: -Infinity, stunt: null });
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(value).sort(), `keys at ${time}`);
    for (const key of Object.keys(value)) {
      near(actual[key], value[key], `${key} at ${time}`);
    }
  }
});

test('course constants and timing helpers match the recorded OLD values', () => {
  near(pose.duration, recorded.duration, 'duration');
  assert.deepEqual(pose.lanes, recorded.lanes);
  assert.deepEqual(pose.crossings, recorded.crossings);
  near(motion.openingLength, recorded.openingLength, 'openingLength');
  near(motion.gallopRate, recorded.gallopRate, 'gallopRate');
  near(motion.bodyScale, recorded.bodyScale, 'bodyScale');
  near(motion.restingJaw, recorded.restingJaw, 'restingJaw');
  assert.equal(recorded.plateDelay.length, 8);
  recorded.plateDelay.forEach((value, index) => {
    near(motion.plateDelay(index), value, `plateDelay ${index}`);
  });
});

test('decodeModel rejects a buffer without the glTF magic', () => {
  assert.throws(() => model.decodeModel(new ArrayBuffer(32)), /Invalid Timber asset/);
});

test('decodeModel rejects a buffer under 20 bytes', () => {
  assert.throws(() => model.decodeModel(new ArrayBuffer(10)), /Invalid Timber asset/);
});
