/** Same-process source benchmark. Supply a detached baseline checkout as argv[2].
 * No runtime dependencies; reports median batch timings and deterministic work.
 * Run: node tests/benchmarks/textile-storage.mjs BASELINE [OUTPUT.json]
 */
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

if (!process.argv[2]) throw new Error('Supply the detached baseline checkout.');
const baseline = resolve(process.argv[2]);
const current = resolve(import.meta.dirname, '../..');
const load = (root, module) => import(pathToFileURL(resolve(root, 'src', `${module}.js`)));
const [before, after, simulation, oldStorage, newStorage] = await Promise.all([
  load(baseline, 'textile'), load(current, 'textile'), load(baseline, 'simulation'), load(baseline, 'storage'), load(current, 'storage'),
]);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const world = simulation.createWorld('first');
for (const node of world.nodes) simulation.updateNode(world, node.id, { capacity: 100, maintenance: true });
simulation.connect(world, world.nodes[0].id, world.nodes[1].id, { capacity: 100 });
for (let index = 0; index < 99; index++) simulation.dispatch(world, world.nodes[0].id, world.nodes[1].id, 'passenger', { repeat: true });
while (world.totalArrivals < 2600) simulation.stepWorld(world);
const smallWorld = simulation.createWorld('first');
simulation.connect(smallWorld, smallWorld.nodes[0].id, smallWorld.nodes[1].id);
simulation.stepWorld(smallWorld, 30);
const options = { mode: 'traffic', columns: 128, rows: 192 };
const oldArt = before.createTextile(world, options), newArt = after.createTextile(world, options);
assert.equal(digest(oldArt.cells), digest(newArt.cells), 'generation must preserve every crossing');

function sample(task, iterations, rounds = 7) {
  task(); task();
  const samples = [];
  for (let round = 0; round < rounds; round++) {
    const start = performance.now();
    for (let index = 0; index < iterations; index++) task(index);
    samples.push((performance.now() - start) / iterations);
  }
  samples.sort((a, b) => a - b);
  return { medianMs: samples[Math.floor(samples.length / 2)], minMs: samples[0], maxMs: samples.at(-1), samples: rounds, iterationsPerSample: iterations };
}
function compare(id, name, oldTask, newTask, iterations, details = {}) {
  const before = sample(oldTask, iterations), after = sample(newTask, iterations);
  return { id, name, before, after, reductionPercent: (1 - after.medianMs / before.medianMs) * 100, ...details };
}
const results = [];
results.push(compare('P06', 'Precomputed weave layout and motif hashes',
  () => before.createTextile(smallWorld, { columns: 128, rows: 192 }),
  () => after.createTextile(smallWorld, { columns: 128, rows: 192 }), 12,
  { grid: [128, 192], crossingCount: 24576, identicalCrossingHash: digest(newArt.cells) }));
const queries = newArt.source.motifs.slice(0, 1000).map(motif => motif.journeyId);
before.motifsForJourney(oldArt, queries[0]); after.motifsForJourney(newArt, queries[0]);
let oldMatches = 0, newMatches = 0;
results.push(compare('P07', 'Indexed journey-to-crossing lookup',
  () => { oldMatches = queries.reduce((sum, id) => sum + before.motifsForJourney(oldArt, id).length, 0); },
  () => { newMatches = queries.reduce((sum, id) => sum + after.motifsForJourney(newArt, id).length, 0); }, 4,
  { queriesPerBatch: queries.length, indexedCrossings: newArt.total }));
assert.equal(newMatches, oldMatches);

function spyCanvas() {
  const counters = { fills: 0, gradients: 0, clearedPixels: 0 };
  const context = {
    clearRect(x, y, w, h) { counters.clearedPixels += w * h; },
    fillRect() { counters.fills++; },
    createLinearGradient() { counters.gradients++; return { addColorStop() {} }; },
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, save() {}, restore() {}, rect() {}, clip() {},
  };
  return { width: 1024, height: 1536, counters, getContext: () => context };
}
function drawBatch(module, incremental) {
  const art = module.createTextile(smallWorld, { mode: 'traffic' }), canvas = spyCanvas();
  module.manufacture(art, 10); module.drawTextile(canvas, art, { incremental });
  Object.keys(canvas.counters).forEach(key => { canvas.counters[key] = 0; });
  const start = performance.now();
  for (let frame = 0; frame < 30; frame++) { module.manufacture(art, 0.1); module.drawTextile(canvas, art, { incremental }); }
  return { elapsedMs: performance.now() - start, ...canvas.counters };
}
const oldDraw = [], newDraw = [];
for (let index = 0; index < 7; index++) { oldDraw.push(drawBatch(before, false)); newDraw.push(drawBatch(after, true)); }
oldDraw.sort((a, b) => a.elapsedMs - b.elapsedMs); newDraw.sort((a, b) => a.elapsedMs - b.elapsedMs);
results.push({ id: 'P08', name: 'Incremental canvas row-band repaint', before: oldDraw[3], after: newDraw[3], reductionPercent: (1 - newDraw[3].elapsedMs / oldDraw[3].elapsedMs) * 100, frames: 30, note: 'Spy context measures JavaScript/draw work. Exact raster equivalence and browser timing are checked separately.' });

const collection = Array.from({ length: 6 }, (_, seed) => before.createTextile(smallWorld, { mode: 'traffic', seed }));
const packet = oldStorage.createPacket(smallWorld, collection[0], collection, { quality: 'auto' });
assert.deepEqual(newStorage.validatePacket(packet), oldStorage.validatePacket(packet));
results.push(compare('P09', 'Detached packet validation without redundant root parse or UTF-8 buffer',
  () => oldStorage.validatePacket(packet), () => newStorage.validatePacket(packet), 4,
  { packetBytes: Buffer.byteLength(JSON.stringify(packet)), savedArtworks: collection.length }));

const report = {
  schemaVersion: 1, baselineCommit: execFileSync('git', ['-C', baseline, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  runtime: process.version, platform: process.platform, generatedAt: new Date().toISOString(),
  methodology: 'Same host, same process, baseline and candidate imports; warm-up, seven median batches. No physical-device or absolute frame-rate claim. Browser P10 and canvas raster checks are separate.',
  verified: { exactCrossings: true, exactLookupMatches: newMatches === oldMatches, detachedPacketEquality: true }, results,
};
report.sourceHashes = {};
for (const [label, root] of [['baseline', baseline], ['current', current]]) for (const module of ['textile', 'storage', 'simulation']) report.sourceHashes[`${label}/${module}`] = createHash('sha256').update(await readFile(resolve(root, 'src', `${module}.js`))).digest('hex');
const encoded = JSON.stringify(report, null, 2) + '\n';
if (process.argv[3]) await writeFile(resolve(process.argv[3]), encoded);
console.log(encoded);
