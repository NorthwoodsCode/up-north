// Ported from OLD tests/mechanics.test.js: kept the howl codec cases, dropped the arcade, weapon, ice and wolf cases.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validCall, addNote, payloadInfo, timeline, howlFragment, readHowl} from '../site/sim/howl.js';

test('the relay accepts only one bounded 8-note phrase', () => {
  const call = [];
  for (let i = 0; i < 20; i++) addNote(call, i ? 245 : 0, i % 2 ? 2270 : 42);
  assert.equal(call.length, 8);
  assert.equal(validCall(call), true);
  assert.deepEqual(timeline(call).slice(0, 2), [{offset: 0, length: 60}, {offset: 310, length: 1400}]);
  const invalid = [null, '', [], [...call, call[0]], [[1, 10]], [[0, 1]], [[0, 141]], [[0, 10], [86, 10]], [[0, 6.1]], [[0, 10, 'text']]];
  for (const inval of invalid) {
    assert.equal(validCall(inval), false);
  }
  assert.equal(payloadInfo(call).bytes, Buffer.byteLength(JSON.stringify(call)));
});

test('replay links round trip only valid bounded timing pairs', () => {
  const call = [[0, 6], ...Array.from({length: 7}, () => [85, 140])];
  assert.deepEqual(readHowl(howlFragment(call)), call);
  assert.equal(howlFragment([[0, 12], [20, 45]]), '#howl/000c142d');
  assert.throws(() => howlFragment([]), TypeError);
  const badHashes = ['#howl/', '#howl/000', '#howl/000z', '#howl/0000', '#howl/008d', '#howl/010c', '#howl/000c560a'];
  badHashes.push('#howl/' + '0006'.repeat(9), '#pack/000c');
  for (const hash of badHashes) {
    assert.equal(readHowl(hash), null);
  }
});
