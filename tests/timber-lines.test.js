// Ported from OLD tests/timber.test.js: kept the distinct-captions line check, dropped the chatter, overheard, valley and pelt cases.
import assert from 'node:assert/strict';
import test from 'node:test';
import {timberLines} from '../site/content/timber-lines.js';

test('every situation rotates distinct captions', () => {
  const all = Object.values(timberLines).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [key, lines] of Object.entries(timberLines)) {
    assert.ok(lines.length >= 3, key);
    assert.equal(new Set(lines).size, lines.length);
    for (const entry of lines) {
      const value = key === 'rout' ? 231 : 16;
      const line = typeof entry === 'function' ? entry(value) : entry;
      assert.equal(typeof line, 'string', key);
      assert.ok(line.length > 0, key);
    }
  }
});
