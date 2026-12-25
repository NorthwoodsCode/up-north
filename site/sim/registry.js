// Owns the subsystem registry (D-05): ordered {id, init, save, load, step} records that state.js drives; the entry registers them.
const hooks = ['init', 'save', 'load', 'step'];
const registered = [];

export function register(sub) {
  if (!sub || typeof sub !== 'object') throw new Error('subsystem must be an object');
  if (typeof sub.id !== 'string' || sub.id === '') throw new Error('subsystem id must be a non-empty string');
  if (registered.some(known => known.id === sub.id)) throw new Error(`duplicate subsystem id: ${sub.id}`);
  for (const hook of hooks) {
    if (sub[hook] !== undefined && typeof sub[hook] !== 'function') throw new Error(`subsystem ${sub.id}: ${hook} must be a function`);
  }
  registered.push(sub);
  return sub;
}

export const subsystems = () => registered.slice();

export function clear() {
  registered.length = 0;
}
