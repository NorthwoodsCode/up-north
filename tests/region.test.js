// Golden test of the region base: ground, terrain height, shore distance and region names at 20 Wausau points recorded from OLD.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ground, terrainHeight, shoreDistance, regionAt, inBounds, createTile, cellSize, radius,
  den, prison, tower, lake, city, mountain
} from '../site/sim/region.js';

const golden = JSON.parse(fs.readFileSync(new URL('./golden/region.json', import.meta.url), 'utf8'));

test('the golden file holds 20 rows', () => {
  assert.equal(golden.rows.length, 20);
});

test('ground, terrain height, shore distance and region match the recorded OLD values', () => {
  for (const row of golden.rows) {
    assert.ok(Math.abs(ground(row.x, row.z) - row.ground) <= 1e-9, `ground at ${row.name}`);
    assert.ok(Math.abs(terrainHeight(row.x, row.z) - row.terrain) <= 1e-9, `terrain at ${row.name}`);
    assert.ok(Math.abs(shoreDistance(row.x, row.z) - row.shore) <= 1e-9, `shore at ${row.name}`);
    assert.equal(regionAt({x: row.x, z: row.z}), row.region, `region at ${row.name}`);
  }
});

test('the Wausau coordinate frame is unchanged (D-10)', () => {
  assert.deepEqual([den.x, den.z, den.name], [0, 30, 'Pack den']);
  assert.deepEqual([prison.x, prison.z, prison.name], [0, -26, 'Ice hollow']);
  assert.deepEqual([tower.x, tower.z], [38, -12]);
  assert.deepEqual([lake.x, lake.z], [9, -158]);
  assert.deepEqual([city.x, city.z], [176, -336]);
  assert.deepEqual([mountain.x, mountain.z], [-204, -308]);
});

test('the world is the 1000 metre Wausau square', () => {
  assert.equal(radius, 500);
  for (const [x, z] of [[-500, -500], [500, -500], [-500, 500], [500, 500], [0, 0]]) {
    assert.ok(inBounds(x, z), `${x}, ${z} is inside`);
  }
  for (const [x, z] of [[-500.1, 0], [500.1, 0], [0, -500.1], [0, 500.1]]) {
    assert.ok(!inBounds(x, z), `${x}, ${z} is outside`);
  }
});

test('a tile is deterministic and every prop has a finite height inside its cell', () => {
  const first = createTile(0, 0);
  assert.deepEqual(createTile(0, 0), first);
  assert.deepEqual(first.props, [], 'the den lane is kept clear');
  let total = 0;
  for (const [cx, cz] of [[0, 0], [3, -2], [-4, 5], [6, 4], [-6, -6]]) {
    const tile = createTile(cx, cz);
    assert.deepEqual(createTile(cx, cz), tile);
    for (const prop of [...tile.props, ...tile.cover]) {
      total += 1;
      assert.ok(Number.isFinite(prop.y), 'finite y');
      assert.ok(Math.abs(prop.x - tile.x) <= cellSize / 2 && Math.abs(prop.z - tile.z) <= cellSize / 2, 'inside the cell');
    }
  }
  assert.ok(total > 20);
});
