// Owns save storage (D-07, D-40): keys, the version ladder, a store that backs up bad blobs and falls back to memory, and the tab lock.
export const KEYS = {valley: 'up-north.valley.v1', settings: 'up-north.settings', lock: 'up-north.lock'};
export const VERSION = 1;

// Each step turns a blob of version index + 1 into the next version; v1 is current, so the ladder is empty.
const ladder = [];

export function parse(text) {
  try {
    const blob = JSON.parse(text);
    if (blob === null || typeof blob !== 'object' || Array.isArray(blob)) return {ok: false, reason: 'corrupt'};
    return {ok: true, blob};
  } catch {
    return {ok: false, reason: 'corrupt'};
  }
}

export function migrate(blob) {
  if (blob === null || typeof blob !== 'object' || Array.isArray(blob)) return {ok: false, reason: 'corrupt'};
  if (!Number.isInteger(blob.v) || blob.v < 1) return {ok: false, reason: 'corrupt'};
  if (blob.v > VERSION) return {ok: false, reason: 'future'};
  let current = blob;
  for (let version = current.v; version < VERSION; version++) current = ladder[version - 1](current);
  return {ok: true, blob: current};
}

// Version ladder plus the shape every current blob must have.
export function accept(blob) {
  const result = migrate(blob);
  if (!result.ok) return result;
  if (!Number.isFinite(result.blob.seed)) return {ok: false, reason: 'corrupt'};
  return result;
}

// Quota errors differ by browser: a name, or the legacy code 22 or 1014.
const quotaNames = ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'];
export function classify(error) {
  const quota = quotaNames.includes(error?.name) || error?.code === 22 || error?.code === 1014;
  return quota ? 'quota' : 'unavailable';
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

export function createStore({storage, now = () => Date.now(), key = KEYS.valley} = {}) {
  const fallback = memoryStorage();
  const chosen = storage ?? (typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage);
  const store = {mode: chosen ? 'storage' : 'memory', previous: null, previousKey: `${key}.previous`, reason: null, key, now};
  let active = chosen ?? fallback;

  function toMemory(error) {
    store.reason = classify(error);
    store.mode = 'memory';
    active = fallback;
  }

  function backUp(raw) {
    try {
      // A backup never overwrites an earlier one: a different text goes to a timestamped key.
      let target = `${key}.previous`;
      const held = active.getItem(target);
      if (held !== null && held !== undefined && held !== raw) target = `${target}.${now()}`;
      active.setItem(target, raw);
      store.previousKey = target;
      return true;
    } catch (error) {
      toMemory(error);
      store.previous = raw;
      return false;
    }
  }

  store.read = () => {
    let raw;
    try {
      raw = active.getItem(key);
    } catch (error) {
      toMemory(error);
      raw = fallback.getItem(key);
    }
    if (raw === null || raw === undefined) return {ok: false, reason: 'missing', backedUp: false};
    const parsed = parse(raw);
    const result = parsed.ok ? accept(parsed.blob) : parsed;
    if (result.ok) return {ok: true, blob: result.blob};
    return {ok: false, reason: result.reason, backedUp: backUp(raw)};
  };

  store.write = blob => {
    const text = JSON.stringify(blob);
    try {
      active.setItem(key, text);
    } catch (error) {
      toMemory(error);
      fallback.setItem(key, text);
    }
    return store.mode;
  };

  store.storage = () => active;
  return store;
}

// Refuses (false) and touches nothing when the state came from a rejected blob; the caller supplies save from state.js.
export function writeState(store, s, saveState) {
  if (s.loadState === 'rejected') return false;
  store.write(saveState(s));
  return true;
}

export function claimLock(store, tabId, now) {
  if (store.mode !== 'storage') return;
  try {
    store.storage().setItem(KEYS.lock, JSON.stringify({tab: tabId, at: now}));
  } catch {
    // an unwritable lock means no other tab can be seen either
  }
}

export function heldByOther(store, tabId, now, staleMs = 15000) {
  if (store.mode !== 'storage') return false;
  try {
    const raw = store.storage().getItem(KEYS.lock);
    if (!raw) return false;
    const lock = JSON.parse(raw);
    return lock.tab !== tabId && now - lock.at < staleMs;
  } catch {
    return false;
  }
}

export const takeOver = claimLock;
