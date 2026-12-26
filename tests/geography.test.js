// Ported from OLD tests/geography.test.js: kept the community-data and projection case, dropped the journey, lakeland and roads cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {communities, project} from '../site/content/geography.js';

test('the north-up projection preserves local scale and Wisconsin community bearings', () => {
  const origin = {...communities.wausau, x: 0, z: 0};
  assert.equal(communities.weston.gnis, 1761601); // Marathon County
  assert.deepEqual(project(communities.weston, origin, 1000), {x: 58, z: 68});
  assert.deepEqual(project(communities.hatley, origin, 1000), {x: 206, z: 72});
  assert.deepEqual(project(communities['marathon-city'], origin, 1000), {x: -149, z: 30});
  assert.equal(new Set(Object.values(communities).map(p => p.gnis)).size, 15);
  assert.ok(communities.minocqua.lat > communities.rhinelander.lat);
});
