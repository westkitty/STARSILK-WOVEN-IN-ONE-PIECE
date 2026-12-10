/** Real Chromium raster and IndexedDB checks, plus P08/P10 measurements.
 * Test-only Playwright/Chromium paths can be supplied through the same WOVEN_*
 * environment variables as the application browser QA. No runtime dependency.
 * Run: node tests/benchmarks/textile-storage-browser.mjs BASELINE OUTPUT.json
 */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createHash } from 'node:crypto';

if (!process.argv[2] || !process.argv[3]) throw new Error('Supply baseline checkout and output JSON paths.');
const roots = { baseline: resolve(process.argv[2]), current: resolve(import.meta.dirname, '../..') };
const report = { schemaVersion: 1, generatedAt: new Date().toISOString(), scope: 'Real headless Chromium, same origin and persistent context. Timings are host-specific; quota failure is injected into a real atomic IDB transaction.', browser: null, checks: [], measurements: [], hashes: {} };
for (const [label, root] of Object.entries(roots)) for (const module of ['textile', 'storage', 'simulation']) report.hashes[`${label}/${module}`] = createHash('sha256').update(await readFile(resolve(root, 'src', `${module}.js`))).digest('hex');
const server = createServer(async (request, response) => {
  try {
    const parts = new URL(request.url, 'http://localhost').pathname.split('/').filter(Boolean);
    if (!parts.length) { response.writeHead(200, { 'Content-Type': 'text/html' }); response.end('<!doctype html><title>Textile and storage validation</title>'); return; }
    const root = roots[parts.shift()], file = root && resolve(root, ...parts);
    if (!root || !file.startsWith(root + sep)) throw new Error('Invalid path');
    response.writeHead(200, { 'Content-Type': extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(await readFile(file));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const playwright = await import(process.env.WOVEN_PLAYWRIGHT_MODULE || 'playwright');
const provider = process.env.WOVEN_CHROMIUM_MODULE ? (await import(process.env.WOVEN_CHROMIUM_MODULE)).default : null;
const browser = await playwright.chromium.launch({ headless: true, ...(provider ? { executablePath: await provider.executablePath(), args: provider.args } : {}) });
report.browser = await browser.version();
const context = await browser.newContext();
const check = async (name, task) => {
  try { const details = await task(); report.checks.push({ name, status: 'passed', details }); console.log(`PASS ${name}`); return details; }
  catch (error) { report.checks.push({ name, status: 'failed', error: error.message }); console.error(`FAIL ${name}: ${error.message}`); return null; }
};
let page;
try {
  page = await context.newPage(); await page.goto(origin);
  await check('Eight structures and six materials preserve baseline pixels and incremental manufacture', () => page.evaluate(async () => {
    const before = await import('/baseline/src/textile.js'), after = await import('/current/src/textile.js'), sim = await import('/baseline/src/simulation.js');
    const world = sim.createWorld('first'); sim.connect(world, world.nodes[0].id, world.nodes[1].id); sim.stepWorld(world, 30);
    // Equal readback policy prevents Chromium's adaptive GPU-to-CPU switch
    // from giving the three otherwise identical canvases different rasterizers.
    const canvas = (width = 321, height = 479) => { const result = Object.assign(document.createElement('canvas'), { width, height }); result.getContext('2d', { willReadFrequently: true }); return result; };
    let comparisons = 0;
    const equal = (left, right, name) => {
      const a = left.getContext('2d').getImageData(0, 0, left.width, left.height).data;
      const b = right.getContext('2d').getImageData(0, 0, right.width, right.height).data;
      if (a.length !== b.length) throw new Error(`${name}: dimensions differ`);
      for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) throw new Error(`${name}: byte ${index} differs (${a[index]} / ${b[index]})`);
      comparisons++;
    };
    for (const structure of after.STRUCTURES) for (const material of after.MATERIALS) for (const resolution of [[320, 480], [321, 479]]) {
      const options = { mode: 'traffic', structure: structure.id, material: material.id, columns: 32, rows: 48 };
      const oldArt = before.createTextile(world, options), art = after.createTextile(world, options);
      const oldCanvas = canvas(...resolution), full = canvas(...resolution), incremental = canvas(...resolution);
      for (const dt of [0, 0.013, 0.17, 0.83, 1.61, 100]) {
        before.manufacture(oldArt, dt); after.manufacture(art, dt);
        before.drawTextile(oldCanvas, oldArt); after.drawTextile(full, art); after.drawTextile(incremental, art, { incremental: true });
        equal(oldCanvas, full, `baseline ${structure.id}/${material.id}/${art.manufactured}`);
        equal(full, incremental, `incremental ${structure.id}/${material.id}/${art.manufactured}`);
      }
      after.setCell(art, 5, 7, undefined, '#a155c8');
      after.drawTextile(full, art); after.drawTextile(incremental, art, { incremental: true });
      equal(full, incremental, `edited ${structure.id}/${material.id}`);
      const highlightJourney = world.arrivals[0].id;
      after.drawTextile(full, art, { highlightJourney }); after.drawTextile(incremental, art, { incremental: true, highlightJourney });
      equal(full, incremental, `highlight ${structure.id}/${material.id}`);
    }
    const art = after.createTextile(world, { mode: 'traffic', columns: 16, rows: 24 });
    const full = canvas(), incremental = canvas(); after.manufacture(art, 100); after.drawTextile(incremental, art, { incremental: true });
    sim.stepWorld(world, 30); after.appendTrafficJourneys(art, world); after.manufacture(art, 0.1);
    after.drawTextile(full, art); after.drawTextile(incremental, art, { incremental: true }); equal(full, incremental, 'live row growth');
    full.width = incremental.width = 377; full.height = incremental.height = 513;
    after.drawTextile(full, art); after.drawTextile(incremental, art, { incremental: true }); equal(full, incremental, 'resized canvas');
    const restored = after.validateTextile(art); after.manufacture(restored, 0.1);
    after.drawTextile(full, restored); after.drawTextile(incremental, restored, { incremental: true }); equal(full, incremental, 'restored object');
    return { structures: 8, materials: 6, comparisons, exactPixelEquality: true, resolutions: [[320, 480], [321, 479]], fractionalBoundaryPolicy: 'Unclipped scratch-surface rasterization preserves exact antialiasing before the integer pixel band is copied.' };
  }));
  const canvasTiming = await check('Canvas row-band repaint reduces real browser drawing work', () => page.evaluate(async () => {
    const before = await import('/baseline/src/textile.js'), after = await import('/current/src/textile.js'), sim = await import('/baseline/src/simulation.js');
    const world = sim.createWorld('first'); sim.connect(world, world.nodes[0].id, world.nodes[1].id); sim.stepWorld(world, 30);
    const sample = (module, incremental) => {
      const art = module.createTextile(world, { mode: 'traffic' }), canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1536 });
      module.manufacture(art, 10); module.drawTextile(canvas, art, { incremental });
      // Flush initial raster/assets before measuring steady manufacturing.
      canvas.getContext('2d').getImageData(0, 0, 1, 1);
      const start = performance.now();
      for (let index = 0; index < 20; index++) { module.manufacture(art, 0.1); module.drawTextile(canvas, art, { incremental }); }
      canvas.getContext('2d').getImageData(0, 0, 1, 1);
      return performance.now() - start;
    };
    sample(before, false); sample(after, true);
    const oldSamples = [], newSamples = [];
    for (let index = 0; index < 5; index++) { oldSamples.push(sample(before, false)); newSamples.push(sample(after, true)); }
    oldSamples.sort((a, b) => a - b); newSamples.sort((a, b) => a - b);
    return { id: 'P08', frames: 20, canvas: [1024, 1536], beforeMedianMs: oldSamples[2], afterMedianMs: newSamples[2], reductionPercent: (1 - newSamples[2] / oldSamples[2]) * 100, samples: 5, initialAssetRasterExcluded: true };
  }));
  if (canvasTiming) report.measurements.push(canvasTiming);
  const seeded = await check('Version one storage retains twelve real saved packets and both checkpoints', () => page.evaluate(async () => {
    const storage = await import('/baseline/src/storage.js'), textile = await import('/baseline/src/textile.js'), sim = await import('/baseline/src/simulation.js');
    const world = sim.createWorld('first'); sim.connect(world, world.nodes[0].id, world.nodes[1].id); sim.stepWorld(world, 30);
    const art = textile.createTextile(world, { mode: 'traffic' }); textile.manufacture(art, 3);
    const packet = storage.createPacket(world, art, [art], { quality: 'medium', viewMode: 'loom' });
    for (let index = 0; index < 12; index++) await storage.saveSlot(`slot-${index}`, packet, `Saved ${index}`);
    await storage.autosave(packet); packet.preferences.viewMode = 'all'; await storage.autosave(packet);
    const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value))))].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const database = await new Promise((resolve, reject) => { const request = indexedDB.open('starsilk-woven-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const record = await new Promise((resolve, reject) => { const request = database.transaction('snapshots').objectStore('snapshots').get('slot-0'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const version = database.version; database.close();
    const samples = [];
    for (let index = 0; index < 7; index++) { const start = performance.now(); await storage.listSlots(); samples.push(performance.now() - start); }
    samples.sort((a, b) => a - b);
    return { version, metadata: await storage.listSlots(), recordHash: await digest(record), beforeMedianMs: samples[3], samples: 7, manufactured: art.manufactured, journeyId: world.arrivals[0].id };
  }));
  await page.close(); page = await context.newPage(); await page.goto(origin);
  if (seeded) {
    const migration = await check('Additive v2 index migrates unchanged v1 records and lists metadata without value cursors', () => page.evaluate(async expected => {
      const storage = await import('/current/src/storage.js');
      let values = 0, keys = 0;
      const oldValue = IDBObjectStore.prototype.openCursor, oldKey = IDBIndex.prototype.openKeyCursor;
      IDBObjectStore.prototype.openCursor = function (...args) { values++; return oldValue.apply(this, args); };
      IDBIndex.prototype.openKeyCursor = function (...args) { keys++; return oldKey.apply(this, args); };
      let metadata, samples;
      try {
        metadata = await storage.listSlots(); samples = [];
        for (let index = 0; index < 7; index++) { const start = performance.now(); await storage.listSlots(); samples.push(performance.now() - start); }
      } finally { IDBObjectStore.prototype.openCursor = oldValue; IDBIndex.prototype.openKeyCursor = oldKey; }
      if (JSON.stringify(metadata) !== JSON.stringify(expected.metadata)) throw new Error('Slot-list API or metadata changed during migration');
      if (values || !keys) throw new Error('Listing still deserializes full record values');
      const database = await new Promise((resolve, reject) => { const request = indexedDB.open('starsilk-woven-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const record = await new Promise((resolve, reject) => { const request = database.transaction('snapshots').objectStore('snapshots').get('slot-0'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const version = database.version; database.close();
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(record))))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (hash !== expected.recordHash || version !== 2) throw new Error('Migration changed a saved record or did not advance the database version');
      const packet = await storage.loadSlot('slot-0');
      if (packet.art.manufactured !== expected.manufactured || packet.art.source.motifs[0].journeyId !== expected.journeyId) throw new Error('Loaded artwork lost its production or actual journey');
      if ((await storage.recoverAutosave()).preferences.viewMode !== 'all') throw new Error('Current checkpoint failed migration');
      samples.sort((a, b) => a - b);
      return { id: 'P10', version, recordsPreserved: true, slots: metadata.length, valueCursorCalls: values, metadataKeyCursorCalls: keys, beforeMedianMs: expected.beforeMedianMs, afterMedianMs: samples[3], reductionPercent: (1 - samples[3] / expected.beforeMedianMs) * 100, samples: 7 };
    }, seeded));
    if (migration) report.measurements.push(migration);
  }
  await check('Read transaction aborts cannot resolve as successful loads', () => page.evaluate(async () => {
    const storage = await import('/current/src/storage.js'), original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...args) {
      const request = original.apply(this, args);
      if (args[0] === 'slot-0') request.addEventListener('success', () => request.transaction.abort(), { once: true });
      return request;
    };
    let rejected = false;
    try { await storage.loadSlot('slot-0'); } catch { rejected = true; }
    finally { IDBObjectStore.prototype.get = original; }
    if (!rejected) throw new Error('Aborted transaction resolved a snapshot');
    if (!(await storage.loadSlot('slot-0'))) throw new Error('Aborted read damaged the original record');
    return { abortedReadRejected: true, existingRecordPreserved: true };
  }));
  await check('Injected quota failure atomically preserves current, previous and named saves', () => page.evaluate(async () => {
    const storage = await import('/current/src/storage.js');
    const database = await new Promise((resolve, reject) => { const request = indexedDB.open('starsilk-woven-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const read = id => new Promise((resolve, reject) => { const request = database.transaction('snapshots').objectStore('snapshots').get(id); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const ids = ['__autosave-current', '__autosave-previous', 'slot-0'];
    const before = JSON.stringify(await Promise.all(ids.map(read)));
    const packet = await storage.loadSlot('slot-0'); packet.preferences.viewMode = 'exhibition';
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, ...args) {
      if (record.id === '__autosave-current' || record.id === 'slot-0') throw new DOMException('Injected quota failure', 'QuotaExceededError');
      return original.call(this, record, ...args);
    };
    let failures = 0;
    try { try { await storage.autosave(packet); } catch (error) { if (error.name === 'QuotaExceededError') failures++; }
      try { await storage.saveSlot('slot-0', packet, 'Must not overwrite'); } catch (error) { if (error.name === 'QuotaExceededError') failures++; }
    } finally { IDBObjectStore.prototype.put = original; }
    const after = JSON.stringify(await Promise.all(ids.map(read))); database.close();
    if (failures !== 2 || before !== after) throw new Error('Quota failure did not preserve all prior durable records');
    if (!storage.getStorageStatus().persistent) throw new Error('Quota failure silently downgraded persistence');
    return { rejectedWrites: failures, atomicPreviousPreserved: true, persistenceRetained: true, quotaScope: 'Injected DOMException in real IDB readwrite transactions; disk exhaustion not claimed.' };
  }));
} finally {
  await context.close(); await browser.close(); await new Promise(resolve => server.close(resolve));
  await writeFile(resolve(process.argv[3]), JSON.stringify(report, null, 2) + '\n');
}
if (report.checks.some(check => check.status === 'failed')) process.exitCode = 1;
