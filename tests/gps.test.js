// Ported from OLD tests/gps.test.js: kept the den-to-station route, the minimap range and zoom limits, and the sled-trail and thin-ice
// directions, all on the tests/fixture.js world (D-52). Dropped: the north atlas projection; the pin save, reload and
// clear-on-arrival behaviour (waypoints are not in the state yet, deferred to the step table at M4a); the vehicle approach and
// prompt cases; the river-current and bridge replan case; and the Weston streets leg.
import test from 'node:test';
import assert from 'node:assert/strict';
import {gpsPath} from '../site/sim/gps.js';
import {clearStep} from '../site/sim/navigation.js';
import {distance, den, tower} from '../site/sim/region.js';
import {onThinIce} from '../site/sim/travel.js';
import {thinIceZones} from '../site/content/thin-ice.js';
import {thickness} from '../site/sim/ice-thickness.js';
import {ice} from '../site/content/tuning.js';
import {ridingTrail} from '../site/content/sled-trails.js';
import {teleport, world} from './fixture.js';
import {autoRange, zoomRange, minRange, maxRange} from '../site/sim/minimap.js';

test('GPS routes from the den to the Signal station and leaves the scent trail untouched', () => {
  const s = world(1, {at: den});
  const path = gpsPath(s, tower);
  assert.ok(path.length > 0);
  assert.ok(path.every(q => clearStep(s, q.x, q.z)));
  assert.equal(gpsPath(s, tower), path);
  assert.equal(s.path, undefined);
  assert.ok(distance(path.at(-1), tower) < 3.5);
});

test('minimap widens at speed, tightens near parked sleds and limits manual zoom', () => {
  const parked = {x: 12, z: 22};
  const s = {x: 0, z: 22, pace: 0, sleds: [parked]};
  assert.ok(autoRange(s, parked) < autoRange(s, null));
  s.sled = {x: 0, z: 22};
  const stopped = autoRange(s, null);
  s.pace = 25;
  assert.ok(autoRange(s, null) > stopped);
  assert.ok(zoomRange(stopped, 1) < stopped);
  assert.ok(zoomRange(stopped, -1) > stopped);
  assert.equal(zoomRange(minRange, 1), minRange);
  assert.equal(zoomRange(maxRange, -1), maxRange);
});

test('live directions follow the sled trail and detour around thin ice', () => {
  const s = world(1, {at: {x: 0, z: 27}});
  s.sled = {x: 0, z: 27, radius: .95};
  for (const [from, goal, check] of [
    [{x: 0, z: 27}, {x: 10, z: 151}, p => ridingTrail(p)],
    [{x: 10, z: 151}, {x: 0, z: 27}, p => ridingTrail(p)],
    [{x: -63, z: -82}, {x: -63, z: -116}, p => !onThinIce({...p, minutes: s.minutes, sky: s.sky})]
  ]) {
    teleport(s, from);
    s.sled = {...s.sled, x: from.x, z: from.z};
    for (let i = 0; i < 50 && distance(s, goal) > 4; i++) {
      const leg = gpsPath(s, goal).slice(0, 7);
      assert.ok(leg.length && leg.every(check), JSON.stringify(leg));
      teleport(s, leg.at(-1));
      s.sled = {...s.sled, x: s.x, z: s.z};
    }
    assert.ok(distance(s, goal) <= 4);
  }
});

test('a sled route at midday keeps off ice too thin for a fast sled and so stays out of the dark lead', () => {
  const lead = thinIceZones.find(zone => zone.name === 'dark lead');
  const s = world(1, {at: {x: 9, z: -80}});
  s.minutes = 720;
  s.sled = {x: 9, z: -80, radius: .95};
  const path = gpsPath(s, {x: 9, z: -128});
  assert.ok(path.length > 0);
  // Only the lead's core is thin enough to fracture a fast sled; its rim is as thick as open ice.
  for (const q of path) {
    assert.ok(thickness(q.x, q.z, 720) >= ice.sledFast, JSON.stringify(q));
  }
  assert.ok(path.every(q => distance(q, lead) > 5));
  assert.ok(distance(path.at(-1), {x: 9, z: -128}) < 6);
});
