// New for M1: the three-day cycle yields every sky label, wind stays in range, day follows the sun and the clock text pads.
import test from 'node:test';
import assert from 'node:assert/strict';
import {clockText, conditions, cycle, firstLight} from '../site/sim/winter.js';

test('over the cycle the sky shows Clear, Snow, Squall and Aurora, with wind between 6 and 41', () => {
  const seen = new Set();
  for (let minutes = 0; minutes < cycle; minutes += 10) {
    const sky = conditions(minutes);
    seen.add(sky.label);
    assert.ok(Number.isInteger(sky.wind) && sky.wind >= 6 && sky.wind <= 41, `wind ${sky.wind} at ${minutes}`);
  }
  for (const label of ['Clear', 'Snow', 'Squall', 'Aurora']) assert.ok(seen.has(label), label);
});

test('day is dark at midnight and full at noon, and first light on day 1 is not a squall', () => {
  assert.equal(conditions(0).day, 0);
  assert.equal(conditions(720).day, 1);
  assert.notEqual(conditions(1440 + firstLight).label, 'Squall');
});

test('clockText pads hours and minutes', () => {
  assert.equal(clockText(0), '00:00');
  assert.equal(clockText(65), '01:05');
  assert.equal(clockText(1439), '23:59');
  assert.equal(clockText(1440 + 9), '00:09');
});
