// Tests the pure helpers of render/world.js (renderer detection, companion range, buffer ratio, travel hold, walker pose record) and that
// the module imports in Node with no DOM; the WebGL path itself is covered by tests/e2e/explore.spec.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isSoftwareRenderer, companionVisible, bufferRatio, travelling, lastMoved, walkerPose, wantsLite, companionRange, travelHold,
  createWorld}
  from '../site/render/world.js';

test('software renderers are told from hardware by name', () => {
  for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15, 256 bits)',
    'Mesa software rasterizer']) assert.equal(isSoftwareRenderer(name), true, name);
  for (const name of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060, OpenGL 4.5)', 'Apple M2', '', undefined]) {
    assert.equal(isSoftwareRenderer(name), false, String(name));
  }
});

test('the companion shows within range of the walker and not without a companion', () => {
  const s = {x: 0, z: 0};
  assert.equal(companionVisible(s), false);
  assert.equal(companionVisible({...s, companion: {x: companionRange - 1, z: 0}}), true);
  assert.equal(companionVisible({...s, companion: {x: companionRange + 1, z: 0}}), false);
  assert.equal(companionVisible({...s, companion: {x: 30, z: 40}}), true);
});

test('the buffer ratio respects the floor, the cap and the pixel budget', () => {
  assert.equal(bufferRatio(1e9, 800, 600, 1, false), 1.45);
  assert.equal(bufferRatio(1e9, 800, 600, 1, true), 1);
  assert.equal(bufferRatio(1e9, 800, 600, 3, false), 1.6);
  assert.equal(bufferRatio(480000, 1600, 1200, 2, false), .5);
});

test('travel holds the buffer briefly after the walker stops and never in a still', () => {
  assert.equal(lastMoved({time: 5, pace: 3, lift: 0}, 1), 5);
  assert.equal(lastMoved({time: 5, pace: 0, lift: .2}, 1), 5);
  assert.equal(lastMoved({time: 5, pace: 0, lift: 0}, 4), 4);
  assert.equal(lastMoved({time: 1, pace: 0, lift: 0}, 4), -1, 'a clock that ran back resets');
  assert.equal(travelling({time: 5}, 5 - travelHold / 2), true);
  assert.equal(travelling({time: 5}, 5 - travelHold - .01), false);
  assert.equal(travelling({time: 5}, 5, true), false);
});

test('the walker pose record fills missing fields with 0 and takes the heading, or the yaw without one', () => {
  const out = walkerPose({x: 3, z: -4, yaw: 1.5, pace: 2});
  assert.deepEqual(out, {x: 3, z: -4, heading: 1.5, pace: 2, lift: 0, phase: 0, turn: 0, impact: 0, skid: 0, stamina: 1});
  assert.equal(walkerPose({heading: .4, yaw: 1.5}).heading, .4);
  assert.equal(walkerPose({}, out), out);
  assert.equal(out.heading, 0);
});

test('the lite model is wanted on the light tiers and on phones', () => {
  assert.equal(wantsLite({light: false, compact: false}), false);
  assert.equal(wantsLite({light: true, compact: false}), true);
  assert.equal(wantsLite({light: false, compact: true}), true);
});

test('createWorld throws before loading anything when WebGL is missing', async () => {
  const canvas = {getContext: () => null};
  await assert.rejects(createWorld(canvas), {message: 'WebGL unavailable'});
});
