// Local browser adapter for the MIT DSH contracts in prefs-schema.mjs.
// No host/UI side effects until createPrefsStore() is called.
import {clampPrefs} from './prefs-schema.mjs';

export const PREFS_STORAGE_KEY = 'pi-claude-theme.prefs.v1';
const peers = new Set();
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
const freeze = value => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};
const decode = text => {
  try { return JSON.parse(text); } catch { return {}; }
};

/**
 * createPrefsStore({storage?, eventTarget?, key?, onError?})
 * getSnapshot(): frozen canonical 93-key object (stable until changed).
 * set(patch): merge declared fields into latest storage, then normalize/migrate.
 * replace(value)/reset(): replace all preferences / restore upstream defaults.
 * subscribe(fn): fn(snapshot), on changes only; returns unsubscribe.
 * destroy(): remove listeners; further writes/subscriptions throw.
 * lastError: most recent storage error, or null after a successful storage access.
 * Storage failures retain an in-memory store and report through onError(error).
 * Reads do not write automatically. Explicit writes persist canonical values.
 */
export function createPrefsStore(options = {}) {
  const target = options.eventTarget ?? globalThis.window;
  let storage = options.storage;
  let lastError = null;
  const report = error => { lastError = error; options.onError?.(error); };
  if (storage === undefined) {
    try { storage = target?.localStorage; } catch (error) { report(error); }
  }
  const key = options.key ?? PREFS_STORAGE_KEY;
  const listeners = new Set();
  let destroyed = false;
  let snapshot;
  let serialized;
  const assertLive = () => { if (destroyed) throw Error('Preference store is destroyed'); };
  const read = fallback => {
    if (!storage) return fallback;
    try { const text = storage.getItem(key); lastError = null; return decode(text); }
    catch (error) { report(error); return fallback; }
  };
  const accept = (value, notify = true) => {
    const next = clampPrefs(value);
    const text = JSON.stringify(next);
    if (text === serialized) return snapshot;
    snapshot = freeze(next);
    serialized = text;
    if (notify) for (const listener of [...listeners]) listener(snapshot);
    return snapshot;
  };
  accept(read({}), false);
  const channel = {storage, key, accept};
  peers.add(channel);
  const onStorage = event => {
    if (event.storageArea && event.storageArea !== storage) return;
    if (event.key !== key && event.key !== null) return;
    // Re-read to avoid reverting to an older queued storage event.
    accept(read(event.key === null ? {} : decode(event.newValue)));
  };
  target?.addEventListener('storage', onStorage);
  const write = value => {
    assertLive();
    const next = clampPrefs(value);
    if (storage) {
      try { storage.setItem(key, JSON.stringify(next)); lastError = null; }
      catch (error) { report(error); return accept(next); }
    }
    accept(next);
    // Browser storage events exclude the writing window. Notify sibling stores
    // sharing that window's Storage object, as well as this store's subscribers.
    if (storage) for (const peer of peers) {
      if (peer !== channel && peer.storage === storage && peer.key === key) peer.accept(next);
    }
    return snapshot;
  };
  return {
    getSnapshot: () => snapshot,
    get lastError() { return lastError; },
    set(patch) { assertLive(); return write({...object(read(snapshot)), ...object(patch)}); },
    replace: write,
    reset: () => write({}),
    subscribe(listener) {
      assertLive();
      if (typeof listener !== 'function') throw TypeError('Preference listener must be a function');
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      target?.removeEventListener('storage', onStorage);
      listeners.clear();
      peers.delete(channel);
    },
  };
}
