// The light chain: every render module of it imports in Node, shadowRay is finite, bounded and continuous over the whole cycle and
// matches values recorded from OLD before the port (D-70) at 12 sample minutes, applyLight fills the uniforms, skyAt equals conditions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../site/vendor/three.module.min.js';
import {conditions, cycle, firstLight} from '../site/sim/winter.js';
import {shadowRay} from '../site/render/winter-light.js';
import {applyLight, shadowRayFor, skyAt} from '../site/render/light.js';
import {shadowUniforms} from '../site/render/optics.js';

const recordedRays = JSON.parse(fs.readFileSync(new URL('./golden/old-values.json', import.meta.url), 'utf8')).light.rays;
// Measured over the cycle every 10 minutes: |x| tops out at 2.69 and |z| at 2.77 (the 0.31 elevation floor); the largest step between
// samples is 2.34, at minute 1030 where the low sun hands the shadow back to the moon. These bounds are loose on purpose.
const RAY_BOUND = 4;
const STEP_BOUND = 2.6;

function liftedUniforms() {
  return {
    ...shadowUniforms(),
    climate: {value: new T.Vector4()},
    aurora: {value: 0},
    sunRay: {value: new T.Vector3()},
    weather: {value: new T.Vector2(7, 7)}
  };
}

test('every module of the light chain imports under Node', async () => {
  for (const name of ['light', 'winter-light', 'moonlight', 'optics', 'environment', 'ice']) {
    const module = await import(`../site/render/${name}.js`);
    assert.ok(Object.keys(module).length > 0, name);
  }
});

test('shadowRay over the 4320-minute cycle is finite, bounded and continuous', () => {
  let last = null;
  let largest = 0;
  for (let minutes = 0; minutes <= cycle; minutes += 10) {
    const ray = shadowRay(conditions(minutes));
    assert.ok(Number.isFinite(ray.x) && Number.isFinite(ray.z), `finite at ${minutes}`);
    assert.ok(Math.abs(ray.x) <= RAY_BOUND && Math.abs(ray.z) <= RAY_BOUND, `bounded at ${minutes}`);
    if (last) {
      largest = Math.max(largest, Math.hypot(ray.x - last.x, ray.z - last.z));
    }
    last = ray;
  }
  assert.ok(largest <= STEP_BOUND, `largest step ${largest}`);
});

test('shadowRayFor reads the state sky', () => {
  const s = {sky: skyAt(330)};
  assert.deepEqual(shadowRayFor(s), shadowRay(conditions(330)));
});

test('a state without s.sky gets the sky for its minutes (or first light) in shadowRayFor and applyLight', () => {
  for (const s of [{minutes: 330, time: 3}, {time: 3}]) {
    const sky = skyAt(s.minutes ?? firstLight);
    assert.deepEqual(shadowRayFor(s), shadowRay(sky));
    for (const reduce of [false, true]) {
      const bare = liftedUniforms();
      const full = liftedUniforms();
      applyLight(bare, s, reduce);
      applyLight(full, {sky, time: s.time}, reduce);
      for (const name of ['climate', 'sunRay', 'weather']) {
        assert.deepEqual(bare[name].value.toArray(), full[name].value.toArray(), name);
      }
      assert.equal(bare.aurora.value, full.aurora.value);
    }
  }
});

test('the ray points where OLD pointed (minute 330 and 11 others)', () => {
  assert.equal(recordedRays.length, 12);
  for (const [minutes, x, z] of recordedRays) {
    const now = shadowRay(conditions(minutes));
    assert.ok(Math.abs(x - now.x) < 1e-12, `x at ${minutes}`);
    assert.ok(Math.abs(z - now.z) < 1e-12, `z at ${minutes}`);
  }
});

test('applyLight writes climate, aurora, sunRay and weather; reduced motion zeroes the weather time', () => {
  const s = {sky: skyAt(480), time: 12.5};
  const uniforms = liftedUniforms();
  applyLight(uniforms, s, false);
  const {day, gold, snow, storm, aurora} = s.sky;
  assert.deepEqual(uniforms.climate.value.toArray(), [day, gold, snow, storm]);
  assert.equal(uniforms.aurora.value, aurora);
  assert.ok(Math.abs(uniforms.sunRay.value.length() - 1) < 1e-9);
  assert.equal(uniforms.weather.value.x, 12.5);
  assert.ok(uniforms.weather.value.y > 0);

  const calm = liftedUniforms();
  applyLight(calm, s, true);
  assert.equal(calm.weather.value.x, 0);
  assert.equal(calm.weather.value.y, 0);
  assert.deepEqual(calm.climate.value.toArray(), [day, gold, snow, storm]);
});

test('skyAt equals conditions and fills the object it is given', () => {
  for (const minutes of [0, 330, 700, 1500, 4000]) {
    assert.deepEqual(skyAt(minutes), conditions(minutes));
  }
  const out = {};
  assert.equal(skyAt(500, out), out);
  assert.equal(out.day, conditions(500).day);
});
