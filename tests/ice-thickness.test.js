// New for M1, extended at M2a: the hourly thickness table over the three-day cycle is pinned, with its first-light and squall extremes,
// the dip-based thin ice (weak patch, lake-core field, dark lead) and the load limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {thickness, onIce, carries, loadLimit} from '../site/sim/ice-thickness.js';
import {ice} from '../site/content/tuning.js';
import {firstLight} from '../site/sim/winter.js';
import {den, shoreDistance} from '../site/sim/region.js';
import {thinIceZones, dipAt} from '../site/content/thin-ice.js';
import {thicknessTable, goldenPath} from '../tools/thickness-table.mjs';

const golden = JSON.parse(readFileSync(goldenPath, 'utf8'));
const table = thicknessTable();
const core = {x: 9, z: -158};
const peak = Math.max(...table.map(row => row.open));
const trough = Math.min(...table.map(row => row.open));

test('the regenerated table equals the golden table', () => {
  assert.equal(table.length, 72);
  assert.deepEqual(table, golden);
});

test('open ice is thickest at first light after a clear night', () => {
  const rows = table.filter(row => row.open === peak);
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.equal(row.minutes % 1440, firstLight);
    const index = table.indexOf(row);
    assert.ok(['Clear', 'Aurora'].includes(row.label));
    // Fronts cross the valley every nine hours, so the longest clear stretch at an hourly step is three rows.
    for (let back = 1; back <= 2; back++) assert.ok(['Clear', 'Aurora'].includes(table.at(index - back).label), String(back));
  }
});

test('open ice is thinnest at midday in a squall', () => {
  const rows = table.filter(row => row.open === trough);
  assert.ok(rows.length > 0);
  for (const row of rows) {
    const clock = row.minutes % 1440;
    assert.ok(clock >= 660 && clock <= 780, String(clock));
    assert.equal(row.label, 'Squall');
  }
});

test('the weak-ice centre never carries a walker and open ice at first light carries a crawling sled', () => {
  for (const row of table) assert.ok(row.thin < ice.walkerBreak, String(row.minutes));
  for (const row of table.filter(r => r.minutes % 1440 === firstLight)) assert.ok(row.open >= ice.sledCrawl, String(row.minutes));
});

test('the edge of the weak patch lies between the centre and open ice', () => {
  for (const row of table) assert.ok(row.edge > row.thin && row.edge <= row.open + .01, String(row.minutes));
});

test('onIce is true at the lake core and false at the den', () => {
  assert.equal(onIce(core.x, core.z), true);
  assert.equal(onIce(den.x, den.z), false);
});

test('carries agrees with thickness against the thresholds', () => {
  const loads = {walker: ice.walkerBreak, sledFast: ice.sledFast, sledCrawl: ice.sledCrawl, companion: ice.companionRefuse};
  for (const row of table) {
    for (const [load, limit] of Object.entries(loads)) {
      assert.equal(carries(core.x, core.z, row.minutes, load), thickness(core.x, core.z, row.minutes) >= limit);
    }
  }
});

const approach = {x: 31, z: -158};
const lead = thinIceZones.find(zone => zone.name === 'dark lead');
const midday = 720;

test('the weak patch floors at the thin centre at every row', () => {
  for (const row of table) assert.equal(row.thin, ice.thinCentre, String(row.minutes));
});

test('at first light the approach carries a fast sled, at midday it carries only a crawling sled', () => {
  assert.ok(carries(approach.x, approach.z, firstLight, 'sledFast'));
  assert.ok(thickness(approach.x, approach.z, firstLight) >= ice.sledFast);
  assert.ok(!carries(approach.x, approach.z, midday, 'sledFast'));
  assert.ok(carries(approach.x, approach.z, midday, 'sledCrawl'));
});

test('the dark lead carries the companion at first light and refuses it at midday', () => {
  assert.ok(thickness(lead.x, lead.z, firstLight) >= ice.companionRefuse);
  assert.ok(thickness(lead.x, lead.z, midday) < ice.companionRefuse);
  assert.equal(loadLimit('companion'), ice.companionRefuse);
});

test('the lake-core field never digs deeper than 6 cm along the east approach', () => {
  for (let x = 160; x >= core.x; x--) assert.ok(dipAt(x, core.z) <= 6, String(x));
});

test('every thin-ice zone centre is open water', () => {
  for (const zone of thinIceZones) assert.ok(shoreDistance(zone.x, zone.z) < 0, zone.name);
});

test('the pond centre is below the walker and companion limits at every golden row while the open pond stays at the open value', () => {
  for (const row of table) {
    assert.ok(thickness(0, 1, row.minutes) < ice.walkerBreak, 'centre ' + row.minutes);
    assert.ok(thickness(0, 1, row.minutes) < ice.companionRefuse, 'centre ' + row.minutes);
    assert.equal(thickness(0, 12, row.minutes), thickness(core.x, core.z, row.minutes), 'south rim ' + row.minutes);
    assert.equal(thickness(0, -10, row.minutes), thickness(core.x, core.z, row.minutes), 'north rim ' + row.minutes);
  }
});
