// Pure parts of shell/boot.js without a DOM: the subsystem order equals the fixture's, the dt clamp, the two still presets and the
// pinned aurora and dawn minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SUBSYSTEMS, STILLS, AURORA_MINUTE, DAWN_MINUTE, MAX_DT, clampDt, qualityMode, createBootState, registerSubsystems
} from '../site/shell/boot.js';
import { subsystems } from '../site/sim/registry.js';
import { skyAt } from '../site/render/light.js';
import { cycle, conditions } from '../site/sim/winter.js';

test('the subsystems are registered in the order the fixture uses', () => {
  const source = fs.readFileSync(new URL('./fixture.js', import.meta.url), 'utf8');
  const fixtureOrder = [...source.matchAll(/register\((\w+)\);/g)].map((match) => match[1]);
  const bootOrder = SUBSYSTEMS.map((sub) => sub.id);
  assert.equal(fixtureOrder.length, 8);
  assert.deepEqual(bootOrder, ['clock', 'position', 'tiles', 'senses', 'warmth', 'sled', 'companion', 'deer']);
  assert.deepEqual(fixtureOrder, ['clockSubsystem', 'walkerSubsystem', 'tilesSubsystem', 'sensesSubsystem', 'warmthSubsystem',
    'sledSubsystem', 'companionSubsystem', 'deerSubsystem']);
  registerSubsystems();
  assert.deepEqual(subsystems().map((sub) => sub.id), bootOrder);
});

test('the dt clamp holds a stalled frame to a tenth of a second and ignores bad values', () => {
  assert.equal(MAX_DT, .1);
  assert.equal(clampDt(.016), .016);
  assert.equal(clampDt(5), .1);
  assert.equal(clampDt(0), 0);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(NaN), 0);
});

test('the quality parameter names a tier or falls back to Auto', () => {
  assert.equal(qualityMode('High'), 'High');
  assert.equal(qualityMode('Potato'), 'Potato');
  assert.equal(qualityMode('high'), 'Auto');
  assert.equal(qualityMode(null), 'Auto');
});

test('the aurora minute is the first strongest aurora of the cycle', () => {
  let best = -1;
  let first = -1;
  for (let minute = 0; minute < cycle; minute++) {
    const aurora = skyAt(minute).aurora;
    if (aurora > best) {
      best = aurora;
      first = minute;
    }
  }
  assert.equal(first, AURORA_MINUTE);
  assert.ok(best > .99);
});

test('the dawn minute is the first clear sunrise of the cycle', () => {
  let first = -1;
  for (let minute = 0; minute < cycle; minute++) {
    const sky = conditions(minute);
    if (sky.sunY > .02 && sky.snow < .05 && sky.gold > .8) {
      first = minute;
      break;
    }
  }
  assert.equal(first, DAWN_MINUTE);
  assert.equal(conditions(DAWN_MINUTE).label, 'Clear');
});

test('the dawn still is a clear sunrise at spawn facing south and the explore still is the aurora night', () => {
  assert.deepEqual(STILLS.dawn, { minutes: DAWN_MINUTE, x: 0, z: 22, yaw: 0 });
  assert.deepEqual(STILLS.explore, { minutes: AURORA_MINUTE, x: 0, z: 22, yaw: 0 });
  const dawn = createBootState('dawn');
  assert.equal(dawn.x, 0);
  assert.equal(dawn.z, 22);
  assert.equal(dawn.yaw, 0);
  assert.ok(Math.abs(dawn.minutes - DAWN_MINUTE) < 1);
  assert.ok(dawn.sky.sunY > 0 && dawn.sky.snow < .05 && dawn.sky.gold > .8);
  const night = createBootState('explore');
  assert.ok(night.sky.aurora > .95);
  assert.ok(night.props !== undefined, 'the one step streams the tiles');
});
