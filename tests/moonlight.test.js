// Tests for render/moonlight.js: landscape() asks skyAt only on cache misses, requires it with props, and the light helpers stay finite.
import test from 'node:test';
import assert from 'node:assert/strict';
import {woodsLight} from '../site/render/moonlight.js';
import {skyAt} from '../site/render/light.js';

const props = [{tree: true, x: 3, z: -4, h: 9}, {tree: true, x: -6, z: 8, h: 12}, {tree: false, x: 1, z: 1, h: 1}];

test('landscape calls skyAt only on cache misses across repeated frames at one minute', () => {
  const light = woodsLight();
  let calls = 0;
  const counting = minutes => {
    calls++;
    return skyAt(minutes);
  };
  // Minute 600 is daytime: the projection moves, so two half-hour maps (600 and 630) are built once each: 2 calls in all.
  for (let frame = 0; frame < 30; frame++) {
    light.landscape(props, 0, 0, 600, counting);
  }
  assert.equal(calls, 2);
  light.landscape(props, 0, 0, 600, counting);
  assert.equal(calls, 2);
  light.dispose();
});

test('landscape throws a clear error when props is given without skyAt', () => {
  const light = woodsLight();
  assert.throws(() => light.landscape(props, 0, 0, 600), /moonlight\.landscape needs skyAt when props is given/);
  light.landscape(null, 0, 0, 600);
  light.dispose();
});

test('woodsLight uniforms and the shadow mix are finite for a sample', () => {
  const light = woodsLight();
  light.landscape(props, 0, 0, 615, skyAt);
  assert.ok(Number.isFinite(light.uniforms.shadowMix.value));
  assert.ok(light.uniforms.shadowMix.value > 0 && light.uniforms.shadowMix.value < 1);
  assert.ok(light.uniforms.canopyBounds.value.toArray().every(Number.isFinite));
  assert.equal(typeof light.uniforms.exploring.value, 'boolean');
  light.dispose();
});
