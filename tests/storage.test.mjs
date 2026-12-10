import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, connect, stepWorld } from '../src/simulation.js';
import { createTextile, manufacture } from '../src/textile.js';
import { createPacket, validatePacket, assertPacketCapacity, saveSlot, loadSlot, listSlots, deleteSlot, autosave, recoverAutosave, getStorageStatus, createMemoryBackend, setStorageBackend } from '../src/storage.js';

const copy = value => JSON.parse(JSON.stringify(value));
function fixture() {
  const world = createWorld('first');
  connect(world, world.nodes[0].id, world.nodes[1].id); stepWorld(world, 30);
  const art = createTextile(world, { mode: 'traffic', columns: 16, rows: 24 }); manufacture(art, 10);
  return createPacket(world, art, [art], { reducedMotion: true, intensity: 0.6, quality: 'low', volumes: { music: 0.1, ambience: 0.3, effects: 0.5 }, viewMode: 'loom' });
}
function memory(records = []) { const store = createMemoryBackend(records); setStorageBackend(store); return store; }

test('full-session packet survives JSON round-trip without aliasing world or textile state', () => {
  const packet = fixture(), restored = validatePacket(JSON.stringify(packet));
  assert.deepEqual(restored, packet);
  restored.world.nodes[0].name = 'Edited'; restored.art.cells[0].warpOver = !restored.art.cells[0].warpOver;
  assert.notEqual(restored.world.nodes[0].name, packet.world.nodes[0].name);
  assert.notEqual(restored.art.cells[0].warpOver, packet.art.cells[0].warpOver);
});

test('preferences are explicitly allowed and unknown root or prototype-like fields are discarded', () => {
  const packet = fixture(); packet.untrusted = 'ignored'; packet.preferences.secret = 'ignored'; packet.preferences.volumes.unrecognized = 1;
  const raw = JSON.stringify(packet).replace('"schemaVersion":1', '"schemaVersion":1,"__proto__":{"polluted":true}');
  const clean = validatePacket(raw);
  assert.equal(clean.untrusted, undefined); assert.equal(clean.preferences.secret, undefined); assert.equal(clean.preferences.volumes.unrecognized, undefined);
  assert.equal(Object.hasOwn(clean, '__proto__'), false); assert.equal({}.polluted, undefined);
});

test('schema, payload size, collection, preferences, world and textile corruption reject safely', () => {
  const packet = fixture();
  assert.throws(() => validatePacket('{broken'), /valid JSON/);
  assert.throws(() => validatePacket(' '.repeat(50 * 1024 * 1024 + 1)), /50 MB/);
  for (const change of [
    p => { p.schemaVersion = 2; }, p => { p.world.edges[0].b = 'absent'; },
    p => { p.art.cells[0].woven = !p.art.cells[0].woven; },
    p => { p.collection = Array(13).fill(p.art); },
    p => { p.collection = [p.art, p.art]; },
    p => { p.preferences.reducedMotion = 'yes'; }, p => { p.preferences.intensity = -1; },
    p => { p.preferences.quality = 'extreme'; }, p => { p.preferences.volumes.effects = 2; },
    p => { p.preferences.viewMode = '<script>'; },
  ]) { const broken = copy(packet); change(broken); assert.throws(() => validatePacket(broken)); }
  assert.doesNotThrow(() => validatePacket(packet));
});

test('named slots preserve complete exhibitions and failed imports cannot overwrite a valid slot', async () => {
  memory(); const packet = fixture();
  const meta = await saveSlot('study-1', packet, 'First woven arrival');
  assert.equal(meta.title, 'First woven arrival'); assert.equal(typeof meta.updatedAt, 'number');
  assert.deepEqual(await loadSlot('study-1'), packet);
  const broken = copy(packet); broken.world.schemaVersion = 88;
  await assert.rejects(saveSlot('study-1', broken, 'Bad data'));
  assert.deepEqual(await loadSlot('study-1'), packet);
  assert.deepEqual((await listSlots()).map(s => s.id), ['study-1']);
  await deleteSlot('study-1'); assert.equal(await loadSlot('study-1'), null);
});

test('twelve-slot cap is atomic under concurrent saves and permits deliberate replacement', async () => {
  memory(); const packet = createPacket(createWorld('first'), null);
  const results = await Promise.allSettled(Array.from({ length: 13 }, (_, i) => saveSlot(`slot-${i}`, packet)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 12);
  assert.equal(results.filter(r => r.status === 'rejected').length, 1); assert.equal((await listSlots()).length, 12);
  await saveSlot('slot-0', packet, 'Replacement'); assert.equal((await listSlots()).length, 12);
  await deleteSlot('slot-1'); await saveSlot('slot-12', packet); assert.equal((await listSlots()).length, 12);
});

test('reserved checkpoint identities cannot be overwritten or deleted through named-save operations', async () => {
  memory(); const packet = fixture(); await autosave(packet);
  await assert.rejects(saveSlot('__autosave-current', packet), /save identity/);
  await assert.rejects(deleteSlot('__autosave-previous'), /save identity/);
  assert.deepEqual(await recoverAutosave(), packet);
});

test('autosave rotates two valid checkpoints and malformed replacement leaves both intact', async () => {
  const store = memory(), first = fixture(), next = copy(first); next.preferences.viewMode = 'all';
  await autosave(first); await autosave(next);
  assert.deepEqual(await recoverAutosave(), next); assert.equal(getStorageStatus().recovery, 'current');
  assert.deepEqual((await store.read('__autosave-previous')).packet, first);
  const broken = copy(next); broken.art.manufactured = -1; await assert.rejects(autosave(broken));
  assert.deepEqual(await recoverAutosave(), next); assert.deepEqual((await store.read('__autosave-previous')).packet, first);
});

test('recovery uses independently validated prior checkpoint after current corruption', async () => {
  const good = fixture();
  memory([
    { id: '__autosave-current', kind: 'autosave', packet: { schemaVersion: 99 } },
    { id: '__autosave-previous', kind: 'autosave', packet: good },
  ]);
  assert.deepEqual(await recoverAutosave(), good); assert.equal(getStorageStatus().recovery, 'previous');
  memory([{ id: '__autosave-current', kind: 'autosave', packet: { schemaVersion: 99 } }]);
  assert.equal(await recoverAutosave(), null);
});

test('a new autosave never rotates a corrupt current record over the last good checkpoint', async () => {
  const good = fixture(), newest = copy(good); newest.preferences.viewMode = 'exhibition';
  const store = memory([
    { id: '__autosave-current', kind: 'autosave', packet: { schemaVersion: 99 } },
    { id: '__autosave-previous', kind: 'autosave', packet: good },
  ]);
  await autosave(newest);
  assert.deepEqual((await store.read('__autosave-previous')).packet, good);
  assert.deepEqual(await recoverAutosave(), newest);
});

test('storage write failures surface instead of claiming a save or silently downgrading persistence', async () => {
  const base = createMemoryBackend();
  setStorageBackend({ ...base, mode: 'indexeddb', save: async () => { throw new Error('Quota exceeded'); } });
  await assert.rejects(saveSlot('overflow', fixture()), /Quota exceeded/);
  assert.equal(await loadSlot('overflow'), null); assert.equal(getStorageStatus().persistent, true);
});

test('memory fallback is explicitly marked volatile and checkpoint records do not consume named slots', async () => {
  memory(); const packet = createPacket(createWorld('first'), null); await autosave(packet); await autosave(packet);
  assert.equal(getStorageStatus().volatile, true); assert.equal(getStorageStatus().persistent, false); assert.match(getStorageStatus().reason, /only for this session/);
  assert.deepEqual(await listSlots(), []);
  await Promise.all(Array.from({ length: 12 }, (_, i) => saveSlot(`named-${i}`, packet)));
  assert.equal((await listSlots()).length, 12); assert.deepEqual(await recoverAutosave(), packet);
});

test('non-ASCII import bytes cannot bypass the limit with fewer UTF-16 characters', () => {
  const overLimit = '{"padding":"' + '\u6587'.repeat(Math.ceil(50 * 1024 * 1024 / 3)) + '"}';
  assert(overLimit.length < 50 * 1024 * 1024);
  assert.throws(() => validatePacket(overLimit), /50 MB/);
  assert.throws(() => assertPacketCapacity(overLimit), /50 MB/);
});

test('capacity admission checks serialized data without cloning or modifying a valid proposal', () => {
  const packet = fixture(), before = copy(packet);
  assert.doesNotThrow(() => assertPacketCapacity(packet));
  assert.deepEqual(packet, before);
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => assertPacketCapacity(cyclic), /cannot be serialized/);
});

test('object packet validation detaches each artwork and rejects non-restorable source provenance', () => {
  const packet = fixture();
  const restored = validatePacket(packet);
  restored.collection[0].cells[0].color = '#ffffff';
  assert.notEqual(restored.art.cells[0].color, '#ffffff');
  assert.notEqual(packet.collection[0].cells[0].color, '#ffffff');
  const damaged = copy(packet);
  damaged.art.source.worldSnapshot.kind = 'partial';
  assert.throws(() => validatePacket(damaged), /complete experimental source/);
  assert.deepEqual(validatePacket(packet), packet);
});

test('save lists omit corrupt metadata without consuming or exposing packet contents', async () => {
  memory([
    { id: 'valid', kind: 'slot', title: 'Valid', updatedAt: 12, packet: null },
    { id: 'bad-title', kind: 'slot', title: 'Bad\nTitle', updatedAt: 13, packet: null },
    { id: 'empty-title', kind: 'slot', title: '   ', updatedAt: 14, packet: null },
    { id: 'bad-date', kind: 'slot', title: 'Bad date', updatedAt: 'today', packet: null },
  ]);
  assert.deepEqual(await listSlots(), [{ id: 'valid', title: 'Valid', updatedAt: 12 }]);
});
