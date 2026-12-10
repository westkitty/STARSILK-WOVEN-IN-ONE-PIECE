/** Regression using a real long-running world supplied as a JSON path.
 * Generates an importable near-capacity session for the actual UI check.
 * Run: node tests/benchmarks/exhibition-capacity.mjs WORLD.json SESSION.json [REPORT.json]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { createWorld, validateWorld } from '../../src/simulation.js';
import { createTextile, manufacture } from '../../src/textile.js';
import { createPacket, validatePacket, createMemoryBackend, setStorageBackend, saveSlot, loadSlot, autosave, recoverAutosave } from '../../src/storage.js';

if (!process.argv[2] || !process.argv[3]) throw new Error('Supply actual source world and output session paths.');
const source = validateWorld(JSON.parse(await readFile(process.argv[2], 'utf8')));
assert.equal(source.vessels.length, 1000);
assert(source.time >= 3600);
const artworks = Array.from({ length: 4 }, (_, seed) => {
  const art = createTextile(source, { mode: 'traffic', columns: 16, rows: 24, seed: 101 + seed, title: `Long-running study ${seed + 1}` });
  manufacture(art, 100); return art;
});
const currentWorld = createWorld('first');
const packet = createPacket(currentWorld, artworks[0], artworks.slice(1), { viewMode: 'loom', reducedMotion: true, quality: 'low' });
const encoded = JSON.stringify(packet);
const packetBytes = Buffer.byteLength(encoded);
assert(packetBytes < 50 * 1024 * 1024);
const beforeHash = createHash('sha256').update(encoded).digest('hex');
const oversized = { ...packet, collection: [...packet.collection, packet.art] };
const candidateBytes = Buffer.byteLength(JSON.stringify(oversized));
assert(candidateBytes > 50 * 1024 * 1024);
assert.throws(() => validatePacket(oversized), /50 MB/);
assert.equal(createHash('sha256').update(JSON.stringify(packet)).digest('hex'), beforeHash);
setStorageBackend(createMemoryBackend());
const safe = createPacket(currentWorld);
await saveSlot('preserved', safe, 'Prior valid save'); await autosave(safe);
await assert.rejects(saveSlot('preserved', oversized), /50 MB/);
await assert.rejects(autosave(oversized), /50 MB/);
assert.deepEqual(await loadSlot('preserved'), safe); assert.deepEqual(await recoverAutosave(), safe);
await writeFile(process.argv[3], encoded);
const report = { schemaVersion: 1, sourceVessels: source.vessels.length, sourceTime: source.time, sourceArrivals: source.totalArrivals, sourceBytes: Buffer.byteLength(JSON.stringify(source)), packetBytes, proposedInstallationBytes: candidateBytes, currentCollection: packet.collection.length, proposedCollection: oversized.collection.length, limitBytes: 50 * 1024 * 1024, rejectedBeforeMutation: true, currentArtworkPreserved: true, previousNamedSavePreserved: true, autosavePreserved: true };
if (process.argv[4]) await writeFile(process.argv[4], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
