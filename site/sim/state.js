// Owns the one world state object (D-05): createState, the substep loop, and save/load across registered subsystems.
import {subsystems} from './registry.js';
import {VERSION, accept, writeState as writeBlob} from './save.js';

export function createState(seed = 1) {
  const s = {seed, time: 0, loadState: 'fresh'};
  for (const sub of subsystems()) if (sub.init) sub.init(s);
  return s;
}

export function step(s, input = {}, dt) {
  if (!(dt > 0) || !Number.isFinite(dt)) {
    return;
  }
  const count = Math.max(1, Math.ceil(dt * 90));
  const h = dt / count;
  const subs = subsystems();
  for (let i = 0; i < count; i++) {
    for (const sub of subs) if (sub.step) sub.step(s, input, h);
    s.time += h;
  }
}

export function save(s) {
  const blob = {v: VERSION, seed: s.seed, time: s.time};
  for (const sub of subsystems()) if (sub.save) blob[sub.id] = sub.save(s);
  return blob;
}

export function load(blob) {
  const result = accept(blob);
  if (!result.ok) {
    const rejected = createState();
    rejected.loadState = 'rejected';
    rejected.loadReason = result.reason;
    return rejected;
  }
  const s = createState(result.blob.seed);
  for (const sub of subsystems()) {
    if (sub.load && result.blob[sub.id] !== undefined) sub.load(s, result.blob[sub.id]);
  }
  if (Number.isFinite(result.blob.time)) s.time = result.blob.time;
  s.loadState = 'loaded';
  return s;
}

export const writeState = (store, s) => writeBlob(store, s, save);
