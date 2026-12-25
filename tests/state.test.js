// New for M1: state creation, ceil(dt * 90) substeps, time, save/load round trip, default keeping and corrupt rejection.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register, clear} from '../site/sim/registry.js';
import {createState, step, save, load} from '../site/sim/state.js';
import {world, until, reload} from './fixture.js';

function probe() {
  clear();
  register({
    id: 'probe',
    init(s) { s.probe = {count: 0, hp: 5}; },
    step(s) { s.probe.count++; },
    save: s => ({hp: s.probe.hp, count: s.probe.count}),
    load(s, data) { s.probe.hp = data.hp; s.probe.count = data.count; }
  });
  register({id: 'second', init(s) { s.second = 'default'; }, load(s, data) { s.second = data; }, save: s => s.second});
}

test('step runs ceil(dt * 90) substeps and advances time by dt', t => {
  t.after(clear);
  probe();
  const s = createState(3);
  assert.equal(s.seed, 3);
  assert.equal(s.loadState, 'fresh');
  step(s, {}, .1);
  assert.equal(s.probe.count, 9);
  assert.ok(Math.abs(s.time - .1) < 1e-9);
  step(s, {}, 1 / 90);
  assert.equal(s.probe.count, 10);
  assert.ok(Math.abs(s.time - (.1 + 1 / 90)) < 1e-9);
});

test('save and load round-trip every registered subsystem', t => {
  t.after(clear);
  probe();
  const s = world(9);
  s.probe.hp = 2;
  s.second = 'kept';
  step(s, {}, .5);
  const back = reload(s);
  assert.equal(back.loadState, 'loaded');
  assert.equal(back.seed, 9);
  assert.deepEqual(back.probe, s.probe);
  assert.equal(back.second, 'kept');
  assert.ok(Math.abs(back.time - s.time) < 1e-9);
  assert.equal(save(s).v, 1);
});

test('a subsystem missing from the blob keeps its init defaults', t => {
  t.after(clear);
  probe();
  const blob = save(createState(4));
  delete blob.second;
  const back = load(blob);
  assert.equal(back.second, 'default');
  assert.equal(back.loadState, 'loaded');
});

test('a corrupt or future blob yields a rejected fresh state', t => {
  t.after(clear);
  probe();
  for (const bad of [null, 'text', [], {v: 'one', seed: 1}, {v: 1}]) {
    const s = load(bad);
    assert.equal(s.loadState, 'rejected');
    assert.equal(s.loadReason, 'corrupt');
    assert.equal(s.probe.hp, 5);
  }
  assert.equal(load({v: 2, seed: 1}).loadReason, 'future');
});

test('until steps to a predicate and reports the count or -1', t => {
  t.after(clear);
  probe();
  const s = world();
  assert.equal(until(s, state => state.time >= .25), 3);
  assert.equal(until(s, () => false, 4), -1);
});

test('the standard subsystems save the walker with its relay flags and tiles as null', () => {
  clear();
  const s = world(6);
  s.relay.city = true;
  const blob = save(s);
  assert.equal(blob.tiles, null);
  assert.deepEqual(Object.keys(blob.position), ['x', 'z', 'yaw', 'relay']);
  assert.equal(blob.position.relay.city, true);
  clear();
});

test('step ignores a zero, negative or non-finite dt and leaves every numeric field finite', () => {
  clear();
  const s = world(2);
  const before = JSON.stringify(save(s));
  for (const dt of [0, NaN, -.1, Infinity]) {
    step(s, {}, dt);
  }
  assert.equal(JSON.stringify(save(s)), before);
  step(s, {forward: 1}, .1);
  const numbers = [];
  for (const owner of [s, s.companion]) {
    for (const value of Object.values(owner)) {
      if (typeof value === 'number') {
        numbers.push(value);
      }
    }
  }
  assert.ok(numbers.length > 10);
  assert.ok(numbers.every(Number.isFinite));
  clear();
});
