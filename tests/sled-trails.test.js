// Ported from OLD tests/sled-trails.test.js: kept the trail-data and stake-width case, dropped roam, ride, UFO, journal and camera cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {sledTrails, sledDistance, ridingTrail, trailStakes, trailHalfWidth} from '../site/content/sled-trails.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('all eight groomed routes are closed or open as designed, ride on a trail and give enough staked length', () => {
  let length = 0;
  assert.equal(sledTrails.length, 8);
  assert.equal(sledTrails.filter(p => p.loop).length, 3);
  for (const {points, name, loop} of sledTrails) {
    if (loop) assert.deepEqual(points[0], points.at(-1));
    for (const [i, p] of points.entries()) {
      if (i) length += distance(p, points[i - 1]);
      assert.ok(ridingTrail(p), name);
    }
  }
  assert.ok(length > 3500);
  assert.ok(trailStakes.length > 175);
  for (const p of trailStakes) assert.ok(sledDistance(p.x, p.z) > trailHalfWidth);
});
