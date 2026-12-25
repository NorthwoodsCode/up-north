// New for M1, on the tests/fixture.js world (D-52): collision index, clear steps, spawn-to-ice-hollow routing, scent trail cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import {clearStep, route, scentTrail, nearSolids} from '../site/sim/navigation.js';
import {prison} from '../site/sim/region.js';
import {world} from './fixture.js';

const spawn = {x: 0, z: 22};
const walker = (x, z) => world(1, {at: {x, z}});

test('the collision index finds a known tree and clearStep is false inside it and true beside it', () => {
  const s = walker(spawn.x, spawn.z);
  const tree = s.solids.find(o => o.tree && Math.hypot(o.x, o.z - 22) < 60);
  assert.ok(tree);
  assert.ok(nearSolids(s, tree.x, tree.z, 0).includes(tree));
  assert.equal(clearStep(s, tree.x, tree.z), false);
  assert.equal(clearStep(s, tree.x + tree.r + 6, tree.z + 6, .1), true);
  tree.broken = true;
  assert.equal(clearStep(s, tree.x, tree.z, .1), true);
});

test('route from the spawn to the ice hollow stays clear and ends at the goal', () => {
  const s = walker(spawn.x, spawn.z);
  const points = route(s, spawn, prison);
  assert.ok(points.length > 0);
  assert.ok(points.every(p => clearStep(s, p.x, p.z)));
  assert.ok(Math.hypot(points.at(-1).x - prison.x, points.at(-1).z - prison.z) < .8 + 1);
});

test('scentTrail caches within 1.2 s and replans when the goal moves more than 2 m', () => {
  const s = walker(spawn.x, spawn.z);
  const first = scentTrail(s, prison);
  assert.equal(scentTrail(s, prison), first);
  s.time = 1;
  assert.equal(scentTrail(s, prison), first);
  s.time = 1.3;
  assert.notEqual(scentTrail(s, prison), first);
  const again = scentTrail(s, prison);
  const moved = {x: prison.x + 6, z: prison.z};
  assert.notEqual(scentTrail(s, moved), again);
  assert.deepEqual(scentTrail(s, null), []);
});
