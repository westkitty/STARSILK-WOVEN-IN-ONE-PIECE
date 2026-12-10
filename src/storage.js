/** Versioned local session storage. IndexedDB is the durable owner; memory is
 * an explicitly volatile fallback. No world or artwork is written to localStorage. */
import { validateWorld } from './simulation.js';
import { validateTextile } from './textile.js';

const DATABASE = 'starsilk-woven-v1';
const STORE = 'snapshots';
const METADATA_INDEX = 'slot-metadata';
const CURRENT = '__autosave-current';
const PREVIOUS = '__autosave-previous';
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SLOTS = 12;
const SLOT_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
let backendPromise;
let status = { mode: 'initializing', persistent: false, volatile: false, reason: '', recovery: null };

function safeId(id) {
  if (typeof id !== 'string' || !SLOT_ID.test(id)) throw new Error('Choose a save identity of 1–80 letters, numbers, underscores or dashes.');
  return id;
}
function safeTitle(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 100 || /[\u0000-\u001f]/.test(value)) throw new Error('Save titles must contain 1–100 printable characters.');
  return value.trim();
}
function boundedVolume(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${name} must be between zero and one.`);
  return value;
}
function preferences(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Preferences must be an object.');
  const clean = {};
  if (own(value, 'reducedMotion')) {
    if (typeof value.reducedMotion !== 'boolean') throw new Error('Reduced motion must be on or off.');
    clean.reducedMotion = value.reducedMotion;
  }
  if (own(value, 'intensity')) clean.intensity = boundedVolume(value.intensity, 'Visual intensity');
  if (own(value, 'quality')) {
    if (!['auto', 'low', 'medium', 'high'].includes(value.quality)) throw new Error('Unknown graphics quality.');
    clean.quality = value.quality;
  }
  if (own(value, 'volumes')) {
    if (!value.volumes || typeof value.volumes !== 'object' || Array.isArray(value.volumes)) throw new Error('Audio volumes must be an object.');
    clean.volumes = {};
    for (const key of ['music', 'ambience', 'effects']) if (own(value.volumes, key)) clean.volumes[key] = boundedVolume(value.volumes[key], `${key} volume`);
  }
  if (own(value, 'viewMode')) {
    if (typeof value.viewMode !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(value.viewMode)) throw new Error('Invalid saved viewing mode.');
    clean.viewMode = value.viewMode;
  }
  return clean;
}

/** Validate before returning a new packet. No source object remains aliased. */
export function createPacket(world, art = null, collection = [], sessionPreferences = {}) {
  return validatePacket({ schemaVersion: 1, world, art, collection, preferences: sessionPreferences });
}

function checkSize(encoded) {
  if (encoded.length > MAX_BYTES) throw new Error('The session exceeds the 50 MB import limit.');
  // UTF-8 takes at most three bytes per UTF-16 code unit. Most packets can
  // therefore pass without allocating a second full-size byte buffer.
  if (encoded.length <= MAX_BYTES / 3 || !/[^\x00-\x7f]/.test(encoded)) return;
  let bytes = encoded.length;
  for (let index = 0; index < encoded.length && bytes <= MAX_BYTES; index++) {
    const code = encoded.charCodeAt(index);
    if (code < 0x80) continue;
    if (code < 0x800) bytes++;
    else if (code >= 0xd800 && code <= 0xdbff && encoded.charCodeAt(index + 1) >= 0xdc00 && encoded.charCodeAt(index + 1) <= 0xdfff) { bytes += 2; index++; }
    else bytes += 2;
  }
  if (bytes > MAX_BYTES) throw new Error('The session exceeds the 50 MB import limit.');
}

/** Fast size admission for an already validated live session proposal. This
 * does not replace validatePacket for imports or restoration. No source state
 * is cloned or changed, and an oversized proposal never reaches persistence. */
export function assertPacketCapacity(value) {
  let encoded;
  try { encoded = typeof value === 'string' ? value : JSON.stringify(value); }
  catch { throw new Error('The session contains data that cannot be serialized.'); }
  if (typeof encoded !== 'string') throw new Error('The session must be a JSON object.');
  checkSize(encoded);
}

export function validatePacket(value) {
  let packet = value;
  if (typeof value === 'string') {
    checkSize(value);
    try { packet = JSON.parse(value); }
    catch { throw new Error('The session file is not valid JSON.'); }
  }
  if (!packet || typeof packet !== 'object' || Array.isArray(packet) || packet.schemaVersion !== 1) throw new Error('Unsupported session schema.');
  if (!Array.isArray(packet.collection) || packet.collection.length > 12) throw new Error('An exhibition may contain up to twelve saved artworks.');
  const world = validateWorld(packet.world);
  if (packet.art !== null && (!packet.art || typeof packet.art !== 'object')) throw new Error('The current artwork must be an artwork or null.');
  const art = packet.art === null ? null : validateTextile(packet.art);
  const collection = packet.collection.map(item => validateTextile(item));
  if (new Set(collection.map(item => item.id)).size !== collection.length) throw new Error('The exhibition contains duplicate artwork identities.');
  for (const artwork of [art, ...collection]) {
    if (!artwork) continue;
    if (artwork.source.worldSnapshot.kind !== 'experimental' || (artwork.source.comparisonSnapshot && artwork.source.comparisonSnapshot.kind !== 'experimental')) throw new Error('A saved artwork must retain a complete experimental source world.');
  }
  const clean = { schemaVersion: 1, world, art, collection, preferences: preferences(packet.preferences ?? {}) };
  // Domain validators already return detached JSON data. An object packet
  // needs one serialization for its aggregate bound, not a redundant full
  // stringify/parse cycle before every nested validator clones it again.
  if (typeof value !== 'string') checkSize(JSON.stringify(clean));
  return clean;
}

function meta(record) {
  if (!record || record.kind !== 'slot' || typeof record.id !== 'string' || !SLOT_ID.test(record.id) || typeof record.title !== 'string' || !record.title.trim() || record.title.length > 100 || /[\u0000-\u001f]/.test(record.title) || !Number.isFinite(record.updatedAt)) return null;
  return { id: record.id, title: record.title, updatedAt: record.updatedAt };
}

/** Small explicit adapter for non-IDB environments and deterministic tests.
 * Seed records are useful for testing corrupt-checkpoint recovery. */
export function createMemoryBackend(seedRecords = []) {
  const records = new Map(seedRecords.map(record => [record.id, clone(record)]));
  let queue = Promise.resolve();
  const transaction = operation => {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  };
  return {
    mode: 'memory',
    async read(id) { await queue; return clone(records.get(id)); },
    async list() { await queue; return [...records.values()].map(meta).filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)); },
    save(record) {
      return transaction(() => {
        const named = [...records.keys()].filter(key => SLOT_ID.test(key));
        if (!records.has(record.id) && named.length >= MAX_SLOTS) throw new Error('All twelve save slots are occupied. Replace a slot or delete one first.');
        records.set(record.id, clone(record));
      });
    },
    remove(id) { return transaction(() => { records.delete(id); }); },
    rotate(record) {
      return transaction(() => {
        const old = records.get(CURRENT);
        let previous = null;
        try { if (old) previous = { ...old, id: PREVIOUS, packet: validatePacket(old.packet) }; } catch { /* Preserve the existing last good checkpoint. */ }
        // All preparation precedes writes, mirroring a single IDB transaction.
        const next = clone(record);
        if (previous) records.set(PREVIOUS, clone(previous));
        records.set(CURRENT, next);
      });
    },
  };
}

function indexedDBBackend(database) {
  function read(id) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, 'readonly'), request = tx.objectStore(STORE).get(id);
      let result;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error ?? new Error('Reading the local snapshot was interrupted.'));
    });
  }
  function list() {
    return new Promise((resolve, reject) => {
      const result = [], tx = database.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).index(METADATA_INDEX).openKeyCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const [kind, updatedAt, title] = cursor.key;
        const value = meta({ id: cursor.primaryKey, kind, updatedAt, title }); if (value) result.push(value);
        cursor.continue();
      };
      tx.oncomplete = () => resolve(result.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Listing local snapshots was interrupted.'));
    });
  }
  function mutate(action) {
    return new Promise((resolve, reject) => {
      let failure;
      const tx = database.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
      const abort = error => { failure = error; tx.abort(); };
      tx.oncomplete = () => resolve();
      tx.onerror = () => { failure ??= tx.error; };
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('The local save transaction was interrupted.'));
      try { action(store, abort); } catch (error) { abort(error); }
    });
  }
  return {
    mode: 'indexeddb', read, list,
    save(record) {
      return mutate((store, abort) => {
        const request = store.getAllKeys();
        request.onsuccess = () => {
          try {
            const keys = request.result.filter(key => typeof key === 'string' && SLOT_ID.test(key));
            if (!keys.includes(record.id) && keys.length >= MAX_SLOTS) return abort(new Error('All twelve save slots are occupied. Replace a slot or delete one first.'));
            store.put(record);
          } catch (error) { abort(error); }
        };
      });
    },
    remove(id) { return mutate(store => { store.delete(id); }); },
    rotate(record) {
      return mutate((store, abort) => {
        const request = store.get(CURRENT);
        request.onsuccess = () => {
          const old = request.result;
          let previous = null;
          try {
            if (old) previous = { ...old, id: PREVIOUS, packet: validatePacket(old.packet) };
          } catch { /* Invalid current data must not overwrite a valid backup. */ }
          try {
            if (previous) store.put(previous);
            store.put(record);
          } catch (error) { abort(error); }
        };
      });
    },
  };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    let settled = false;
    const request = globalThis.indexedDB.open(DATABASE, 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      const store = database.objectStoreNames.contains(STORE) ? request.transaction.objectStore(STORE) : database.createObjectStore(STORE, { keyPath: 'id' });
      if (!store.indexNames.contains(METADATA_INDEX)) store.createIndex(METADATA_INDEX, ['kind', 'updatedAt', 'title']);
    };
    request.onsuccess = () => {
      const database = request.result;
      if (settled) { database.close(); return; }
      settled = true;
      database.onversionchange = () => database.close();
      resolve(indexedDBBackend(database));
    };
    request.onerror = () => { settled = true; reject(request.error ?? new Error('Local persistent storage is unavailable.')); };
    request.onblocked = () => { settled = true; reject(new Error('Another tab is blocking local persistent storage.')); };
  });
}

async function backend() {
  if (!backendPromise) {
    backendPromise = (async () => {
      try {
        if (!globalThis.indexedDB) throw new Error('This environment does not provide IndexedDB.');
        const result = await openDatabase();
        status = { mode: 'indexeddb', persistent: true, volatile: false, reason: '', recovery: null };
        return result;
      } catch (error) {
        status = { mode: 'memory', persistent: false, volatile: true, reason: 'Saves are available only for this session. Export a configuration to keep it.', detail: error?.message ?? 'Persistent storage unavailable.', recovery: null };
        return createMemoryBackend();
      }
    })();
  }
  return backendPromise;
}

export function getStorageStatus() { return { ...status }; }

/** Explicit adapter injection for tests/embedding; never attempts to copy or
 * downgrade existing durable saves. Normal browsers do not call this. */
export function setStorageBackend(adapter) {
  if (!adapter || !['read', 'list', 'save', 'remove', 'rotate'].every(key => typeof adapter[key] === 'function')) throw new Error('Invalid storage adapter.');
  backendPromise = Promise.resolve(adapter);
  const persistent = adapter.mode === 'indexeddb';
  status = { mode: persistent ? 'indexeddb' : 'memory', persistent, volatile: !persistent, reason: persistent ? '' : 'Saves are available only for this session. Export a configuration to keep it.', recovery: null };
}

export async function saveSlot(id, packet, title = 'Untitled configuration') {
  safeId(id); const name = safeTitle(title), clean = validatePacket(packet);
  const record = { id, kind: 'slot', title: name, updatedAt: Date.now(), packet: clean };
  await (await backend()).save(record);
  return meta(record);
}

export async function loadSlot(id) {
  safeId(id); const record = await (await backend()).read(id);
  return record ? validatePacket(record.packet) : null;
}

export async function listSlots() { return (await backend()).list(); }

export async function deleteSlot(id) { safeId(id); await (await backend()).remove(id); }

export async function autosave(packet) {
  const clean = validatePacket(packet);
  await (await backend()).rotate({ id: CURRENT, kind: 'autosave', title: 'Automatic checkpoint', updatedAt: Date.now(), packet: clean });
}

export async function recoverAutosave() {
  const store = await backend();
  for (const [id, recovery] of [[CURRENT, 'current'], [PREVIOUS, 'previous']]) {
    const record = await store.read(id);
    if (!record) continue;
    try { const packet = validatePacket(record.packet); status.recovery = recovery; return packet; }
    catch { /* Try the independently validated prior checkpoint. */ }
  }
  status.recovery = null;
  return null;
}
