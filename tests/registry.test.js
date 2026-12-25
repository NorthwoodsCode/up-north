// New for M1: subsystem registry validation, registration order, duplicate ids and clear.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register, subsystems, clear} from '../site/sim/registry.js';

test('register keeps order and returns copies of the list', t => {
  t.after(clear);
  clear();
  register({id: 'a'});
  register({id: 'b', init() {}, save() {}, load() {}, step() {}});
  assert.deepEqual(subsystems().map(sub => sub.id), ['a', 'b']);
  subsystems().pop();
  assert.equal(subsystems().length, 2);
});

test('register rejects bad ids, bad hooks and duplicates', t => {
  t.after(clear);
  clear();
  assert.throws(() => register(null));
  assert.throws(() => register({}));
  assert.throws(() => register({id: ''}));
  assert.throws(() => register({id: 7}));
  assert.throws(() => register({id: 'x', step: 'no'}));
  assert.throws(() => register({id: 'x', init: 1}));
  register({id: 'x'});
  assert.throws(() => register({id: 'x'}), /duplicate/);
  assert.equal(subsystems().length, 1);
});

test('clear empties the registry', () => {
  register({id: 'gone'});
  clear();
  assert.deepEqual(subsystems(), []);
});
