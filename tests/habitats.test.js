// Ported from OLD tests/habitats.test.js: kept the scenery windows and their repeatability, the pins on land, reaching every pin on foot
// from the den, footing through travel (pace and braking at each habitat centre) and the pine-row grid.
// The barn and forest-prop geometry, the footing-constant values and the wildlife start-position cases are new for M1.
// Dropped: eviction and reload of tiles (moved to tests/tiles.test.js); the wildlife, outfit, journal, woodland and valley cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ground, regionAt, distance, createTile, cellSize, den} from '../site/sim/region.js';
import {
  trails, birch, feeder, cedar, hardwood, pine, bog, farm, crag, bonusSpecies, forestProps, habitats, habitatAt, barns
} from '../site/sim/habitats.js';
import {wildlife} from '../site/sim/waystations.js';
import {clearStep} from '../site/sim/navigation.js';
import {travel} from '../site/sim/travel.js';
import {hike, world} from './fixture.js';

function tilesAround(site) {
  const cx = Math.round(site.x / cellSize);
  const cz = Math.round(site.z / cellSize);
  const tiles = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      tiles.push(createTile(cx + dx, cz + dz));
    }
  }
  return tiles;
}

test('forest and wetland scenery is generated in every habitat window and is repeatable', () => {
  const seen = new Set();
  for (const site of trails) {
    if (site !== feeder) {
      assert.equal(regionAt(site), site.name);
    }
    const tiles = tilesAround(site);
    assert.equal(tiles.length, 25);
    assert.deepEqual(tilesAround(site), tiles);
    for (const tile of tiles) {
      for (const prop of [...tile.props, ...tile.cover]) {
        seen.add(prop.kind);
      }
    }
  }
  for (const kind of ['oak', 'maple', 'leaves', 'cedar', 'tamarack', 'cattails', 'birch', 'pine', 'granite', 'sapling']) {
    assert.ok(seen.has(kind), kind);
  }
  const rows = tilesAround(pine).flatMap((tile) => tile.props).filter((prop) => prop.kind === 'pine');
  assert.ok(rows.length > 170);
  for (const prop of rows) {
    for (const coord of [prop.x, prop.z]) {
      assert.ok(Math.abs(coord * 6 / cellSize - Math.round(coord * 6 / cellSize - 0.5) - 0.5) < 1e-9);
    }
  }
});

test('the eight wildlife pins sit on land and answer to their own region name', () => {
  assert.equal(trails.length, 8);
  assert.equal(bonusSpecies.length, 8);
  for (const site of trails) {
    assert.ok(ground(site.x, site.z) >= 0, site.name);
    if (site.habitat) {
      assert.equal(habitatAt(site.x, site.z), site, site.name);
    }
  }
  assert.equal(habitatAt(feeder.x, feeder.z), undefined);
  assert.equal(habitatAt(0, -200), undefined);
  assert.ok(habitats.length > trails.filter((site) => site.habitat).length);
});

test('footing factors keep their recorded values', () => {
  assert.equal(hardwood.grip, 1.18);
  assert.equal(crag.grip, 0.69);
  assert.equal(pine.speed, 1.08);
  assert.equal(cedar.speed, 0.84);
  assert.equal(bog.speed, 0.76);
  assert.ok(bog.speed < cedar.speed && cedar.speed < 1 && pine.speed > 1);
  assert.equal(birch.speed, undefined);
  assert.equal(birch.grip, undefined);
});

test('barns and forest props stand on finite ground near their farm', () => {
  assert.ok(barns.length >= 2);
  for (const barn of barns) {
    assert.ok(Number.isFinite(ground(barn.x, barn.z)));
    assert.ok(habitats.some((site) => site.habitat === 'farm' && distance(site, barn) <= 10.01));
  }
  assert.ok(forestProps.length >= barns.length + 2);
  for (const prop of forestProps) {
    assert.ok(Number.isFinite(ground(prop.x, prop.z)), prop.fixture);
    assert.ok(prop.w > 0 && prop.d > 0 && prop.h > 0, prop.fixture);
  }
  assert.equal(barns[0].x, farm.x);
  assert.equal(barns[0].z, farm.z - 10);
});

test('every wildlife start is inside the world on finite ground', () => {
  for (const animal of wildlife) {
    assert.ok(Math.abs(animal.x) <= 500 && animal.z >= -500 && animal.z <= 500, animal.species);
    assert.ok(Number.isFinite(ground(animal.x, animal.z)), animal.species);
  }
});

test('every habitat pin can be reached on foot from the den', () => {
  for (const site of trails) {
    const s = world(1, {at: den});
    const steps = hike(s, site, 1200, {sprint: true, arrive: 3});
    assert.notEqual(steps, -1, site.name);
    assert.ok(distance(s, site) <= 3, site.name);
    assert.ok(clearStep(s, site.x, site.z), site.name);
  }
});

// A minimal walking state: just the fields travel reads, placed on streamed land.
function standingAt(site) {
  return {
    x: site.x, z: site.z, y: ground(site.x, site.z), yaw: 0, vx: 0, vz: 0, stamina: 1, tired: false, lift: 0, vertical: 0,
    stress: 0, impact: 0, skid: 0, wet: 0, coatSnow: .21, sky: {snow: 0, storm: 0, sheltered: false}, relay: {lit: false}, time: 0
  };
}

test('footing changes traction and speed through travel at each habitat centre', () => {
  const brake = site => {
    const s = standingAt(site);
    s.vx = 4;
    travel(s, {}, .1);
    return s.vx;
  };
  assert.ok(brake(hardwood) < brake(birch));
  assert.ok(brake(crag) > brake(birch));
  const pace = site => {
    const s = standingAt(site);
    const slope = (ground(s.x + 2, s.z) - ground(s.x - 2, s.z)) / 4;
    travel(s, {right: 1}, .1);
    return s.vx / (1 - (slope > 0 ? .44 : .22) * slope);
  };
  assert.ok(pace(pine) > pace(birch) && pace(cedar) < pace(birch) && pace(bog) < pace(cedar));
});
