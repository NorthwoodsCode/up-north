// Ported from OLD tests/downtown.test.js: the first case only (both spans connect the banks with level, clear, dry approaches, and
// the tower and Grand lot layout), now on the tests/fixture.js world. The prop-clearance case and the lot-layout case are new for M1.
// Dropped: the roam-driven Stewart walk, the sedan tour and the old-save recovery cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {streetAt, westSpans, lots, squareHalf, cityStreets} from '../site/sim/downtown.js';
import {clearStep} from '../site/sim/navigation.js';
import {current} from '../site/sim/travel.js';
import {world} from './fixture.js';
import {blocks, city, ground, regionAt, createTile, cellSize} from '../site/sim/region.js';
import {deckY, deckHalf, bridges, onDeck} from '../site/sim/waystations.js';

test('both downtown spans connect the banks with level, clear approaches', () => {
  for (const span of westSpans) {
    const s = world(1, {at: span});
    for (let x = span.x - deckHalf - 4; x <= span.x + deckHalf + 4; x += 0.5) {
      assert.ok(streetAt(x, span.z), `street at ${x}, ${span.z}`);
      assert.ok(clearStep(s, x, span.z, 1.3), `clear step at ${x}, ${span.z}`);
      assert.ok(!current(x, span.z), `no current at ${x}, ${span.z}`);
      assert.ok(Math.abs(ground(x, span.z) - deckY) < 0.15, `deck height at ${x}, ${span.z}`);
    }
    for (let x = span.x - deckHalf; x <= span.x + deckHalf; x += 2) {
      assert.ok(onDeck(x, span.z), `deck at ${x}`);
      assert.equal(ground(x, span.z), deckY);
    }
  }
  const tower = blocks.find((p) => p.high);
  const grand = blocks.find((p) => p.lot === 'grand');
  assert.ok(tower.x > westSpans[1].x + deckHalf && tower.x < city.x && tower.z < city.z);
  assert.equal(grand.z, city.z);
  assert.ok(grand.x - grand.w - city.x >= 30);
});

test('no generated prop stands on a bridge approach or inside a street', () => {
  for (const span of bridges) {
    const cx = Math.round(span.x / cellSize);
    const cz = Math.round(span.z / cellSize);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const prop of createTile(cx + dx, cz + dz).props) {
          assert.ok(!(Math.abs(prop.x - span.x) < 39 && Math.abs(prop.z - span.z) < 7), `prop on ${span.name}`);
          assert.ok(!streetAt(prop.x, prop.z, 7 + prop.r), `prop on a street at ${prop.x}, ${prop.z}`);
        }
      }
    }
  }
});

test('the lots form a downtown of named frontages around the square', () => {
  assert.equal(lots.length, 26);
  assert.equal(blocks.length, lots.length);
  assert.equal(lots.filter((p) => p.high).length, 1);
  for (const lot of blocks) {
    assert.ok(lot.w > 0 && lot.d > 0 && lot.h > 0);
    assert.ok(Number.isFinite(lot.y));
    const insideSquare = Math.abs(lot.x - city.x) < lot.w + squareHalf && Math.abs(lot.z - city.z) < lot.d + squareHalf;
    assert.ok(!insideSquare, `lot at ${lot.x}, ${lot.z} stays off the square`);
  }
  assert.equal(regionAt(city), 'The 400 Block');
  assert.ok(cityStreets.some((p) => p.name === 'Stewart Avenue'));
});
