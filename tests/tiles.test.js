// New for M1: the streamed window, the solids list, eviction and re-streaming, and the fixture groups that are solid.
// The fixture registers the walker before the tiles subsystem; tiles.js needs a position to stream around.
import test from 'node:test';
import assert from 'node:assert/strict';
import {world, teleport, reload} from './fixture.js';
import {clearStep} from '../site/sim/navigation.js';
import {cellSize} from '../site/sim/region.js';
import {cabins} from '../site/sim/waystations.js';
import {barns} from '../site/sim/habitats.js';

test('a new world streams 25 tiles and indexes every solid', () => {
  const s = world();
  assert.equal(s.tiles.size, 25);
  assert.equal(s.collisionIndex.count, s.solids.length);
});

test('moving three cells evicts the old window and re-streams equal tiles', () => {
  const s = world();
  const first = new Map(s.tiles);
  teleport(s, {x: 3 * cellSize, z: 22});
  assert.equal(s.tiles.size, 25);
  assert.equal(s.tiles.has('-2,1'), false, 'old column should be evicted');
  for (const [key, tile] of s.tiles) if (first.has(key)) assert.equal(tile, first.get(key), `${key} should be the cached tile`);
  const dropped = new Map(first);
  for (const key of s.tiles.keys()) dropped.delete(key);
  teleport(s, {x: 0, z: 22});
  for (const [key, tile] of s.tiles) {
    if (dropped.has(key)) assert.deepEqual(tile, dropped.get(key), `${key} regenerated differently`);
  }
});

test('a structure crossing the window boundary is in the solids', () => {
  const s = world();
  const reach = 2.5 * cellSize;
  // A footprint whose centre is outside the 5x5 window but whose edge reaches into it.
  let found = null;
  for (const o of s.structures) {
    if (!o.w || o.w < 1) continue;
    const cx = Math.round(o.x / cellSize) - 3;
    const gap = Math.abs(o.x - cx * cellSize);
    if (gap > reach && gap <= reach + o.w) {
      found = {o, cx};
      break;
    }
  }
  assert.ok(found, 'no structure straddles a window edge');
  teleport(s, {x: found.cx * cellSize, z: found.o.z});
  assert.ok(s.solids.includes(found.o), 'a structure crossing the boundary should be solid');
});

test('cabins and barns are solid at their centres', () => {
  const s = world();
  const cabin = cabins[0];
  teleport(s, {x: cabin.x + 10, z: cabin.z});
  assert.equal(clearStep(s, cabin.x, cabin.z, .3), false);
  const barn = barns[0];
  teleport(s, {x: barn.x + 10, z: barn.z});
  assert.equal(clearStep(s, barn.x, barn.z, .3), false);
});

test('a reload re-streams the window at the loaded position', () => {
  const s = teleport(world(), {x: 200, z: 100});
  const back = reload(s);
  assert.equal(back.tiles.size, 25);
  assert.equal(back.cx, Math.round(back.x / cellSize));
  assert.equal(back.collisionIndex.count, back.solids.length);
});
