// New for M1 (D-40): the six save cases on fake storages: round trip, corrupt, future, throwing, quota and a second tab.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register, clear} from '../site/sim/registry.js';
import {save, load, writeState} from '../site/sim/state.js';
import {KEYS, createStore, claimLock, heldByOther, takeOver} from '../site/sim/save.js';
import {world, reload} from './fixture.js';

function mapStorage() {
  const map = new Map();
  const calls = {set: 0};
  return {
    calls,
    map,
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem(key, value) { calls.set++; map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function throwingStorage() {
  return {
    getItem() { throw new Error('storage blocked'); },
    setItem() { throw new Error('storage blocked'); }
  };
}

function quotaStorage(limit) {
  const inner = mapStorage();
  inner.setItem = (key, value) => {
    const used = [...inner.map.values()].reduce((sum, text) => sum + text.length, 0);
    if (used + String(value).length > limit) {
      const error = new Error('quota');
      error.name = 'QuotaExceededError';
      error.code = 22;
      throw error;
    }
    inner.calls.set++;
    inner.map.set(key, String(value));
  };
  return inner;
}

function probe() {
  clear();
  register({
    id: 'probe',
    init(s) { s.probe = {mark: 0}; },
    save: s => ({mark: s.probe.mark}),
    load(s, data) { s.probe.mark = data.mark; }
  });
}

test('a v1 save round-trips through storage', t => {
  t.after(clear);
  probe();
  const storage = mapStorage();
  const store = createStore({storage});
  const s = world(5);
  s.probe.mark = 42;
  assert.equal(writeState(store, s), true);
  assert.equal(store.mode, 'storage');
  const result = store.read();
  assert.equal(result.ok, true);
  const back = load(result.blob);
  assert.equal(back.probe.mark, 42);
  assert.equal(back.seed, 5);
  assert.equal(reload(s).probe.mark, 42);
});

test('a corrupt blob is backed up, refused, and never overwritten', t => {
  t.after(clear);
  probe();
  const storage = mapStorage();
  storage.map.set(KEYS.valley, '{not json');
  const store = createStore({storage});
  const result = store.read();
  assert.deepEqual([result.ok, result.reason, result.backedUp], [false, 'corrupt', true]);
  assert.equal(storage.map.get(`${KEYS.valley}.previous`), '{not json');
  const s = load(null);
  assert.equal(s.loadState, 'rejected');
  const before = storage.calls.set;
  assert.equal(writeState(store, s), false);
  assert.equal(storage.calls.set, before);
  assert.equal(storage.map.get(KEYS.valley), '{not json');
});

test('a future version is refused and backed up', t => {
  t.after(clear);
  probe();
  const storage = mapStorage();
  const text = JSON.stringify({v: 2, seed: 1});
  storage.map.set(KEYS.valley, text);
  const store = createStore({storage});
  const result = store.read();
  assert.deepEqual([result.ok, result.reason, result.backedUp], [false, 'future', true]);
  assert.equal(storage.map.get(`${KEYS.valley}.previous`), text);
  assert.equal(load({v: 2, seed: 1}).loadReason, 'future');
});

test('a throwing storage plays in memory', t => {
  t.after(clear);
  probe();
  const store = createStore({storage: throwingStorage()});
  const s = world(2);
  s.probe.mark = 7;
  assert.equal(store.write(save(s)), 'memory');
  assert.equal(store.mode, 'memory');
  const result = store.read();
  assert.equal(result.ok, true);
  assert.equal(result.blob.probe.mark, 7);
});

test('a full quota plays in memory', t => {
  t.after(clear);
  probe();
  const store = createStore({storage: quotaStorage(10)});
  const s = world(2);
  s.probe.mark = 8;
  assert.equal(store.write(save(s)), 'memory');
  assert.equal(store.mode, 'memory');
  assert.equal(store.read().blob.probe.mark, 8);
});

test('a second tab is seen through the lock', () => {
  const storage = mapStorage();
  const tabA = createStore({storage});
  const tabB = createStore({storage});
  claimLock(tabA, 'A', 0);
  assert.equal(heldByOther(tabB, 'B', 1000), true);
  assert.equal(heldByOther(tabA, 'A', 1000), false);
  assert.equal(heldByOther(tabB, 'B', 15000), false);
  takeOver(tabB, 'B', 16000);
  assert.equal(heldByOther(tabA, 'A', 16500), true);
});

test('a non-quota failure reports unavailable and a full quota reports quota', t => {
  t.after(clear);
  probe();
  const blocked = createStore({storage: throwingStorage()});
  assert.equal(blocked.reason, null);
  blocked.write(save(world(2)));
  assert.equal(blocked.reason, 'unavailable');
  const full = createStore({storage: quotaStorage(10)});
  full.write(save(world(2)));
  assert.equal(full.reason, 'quota');
  assert.equal(createStore({storage: mapStorage()}).reason, null);
});

test('two rejected blobs keep both backups', t => {
  t.after(clear);
  probe();
  const storage = mapStorage();
  let clock = 1000;
  const store = createStore({storage, now: () => clock});
  storage.map.set(KEYS.valley, '{first');
  assert.equal(store.read().backedUp, true);
  assert.equal(store.previousKey, `${KEYS.valley}.previous`);
  clock = 2000;
  storage.map.set(KEYS.valley, '{second');
  assert.equal(store.read().backedUp, true);
  assert.equal(store.previousKey, `${KEYS.valley}.previous.2000`);
  assert.equal(storage.map.get(`${KEYS.valley}.previous`), '{first');
  assert.equal(storage.map.get(`${KEYS.valley}.previous.2000`), '{second');
});
