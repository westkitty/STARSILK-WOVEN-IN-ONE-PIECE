/** Focused v1-to-v2 IndexedDB proof using the existing textile/storage fixture.
 * Hashes all twelve named records and both recovery records before and after
 * the actual migration. No raster or performance measurements are rerun.
 * Run: node tests/benchmarks/storage-migration.mjs BASELINE OUTPUT.json
 * Uses WOVEN_PLAYWRIGHT_MODULE / WOVEN_CHROMIUM_MODULE like the browser harness.
 */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

if (!process.argv[2] || !process.argv[3]) throw new Error('Supply baseline checkout and output JSON paths.');
const roots = { baseline: resolve(process.argv[2]), current: resolve(import.meta.dirname, '../..') };
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const existingEvidence = ['textile-storage-results.json', 'textile-storage-browser-results.json'];
const report = {
  schemaVersion: 1,
  startedAt: new Date().toISOString(),
  baselineCommit: execFileSync('git', ['-C', roots.baseline, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  scope: 'Focused real Chromium IndexedDB migration. SHA-256 of every raw record value serialized as UTF-8 JSON is compared before and after migration; hashing occurs before packet validation and after the readonly transaction completes. No raster or timing workload is rerun.',
  browser: null, sourceHashes: {}, existingEvidence: {}, checks: [],
};
for (const [label, root] of Object.entries(roots)) for (const name of ['simulation', 'textile', 'storage']) report.sourceHashes[`${label}/${name}`] = digest(await readFile(resolve(root, 'src', `${name}.js`)));
for (const name of existingEvidence) report.existingEvidence[name] = { beforeSha256: digest(await readFile(resolve(import.meta.dirname, name))) };

const server = createServer(async (request, response) => {
  try {
    const parts = new URL(request.url, 'http://localhost').pathname.split('/').filter(Boolean);
    if (!parts.length) { response.writeHead(200, { 'Content-Type': 'text/html' }); response.end('<!doctype html><title>Focused storage migration proof</title>'); return; }
    const root = roots[parts.shift()], file = root && resolve(root, ...parts);
    if (!root || !file.startsWith(root + sep)) throw new Error('Invalid source path');
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); response.end(content);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const playwright = await import(process.env.WOVEN_PLAYWRIGHT_MODULE || 'playwright');
const provider = process.env.WOVEN_CHROMIUM_MODULE ? (await import(process.env.WOVEN_CHROMIUM_MODULE)).default : null;
let browser;

// This function runs unchanged in both pages and reads the raw object store.
// Neither the old nor the new packet validator can alter the hashed values.
const readRawRecords = async () => {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('starsilk-woven-v1');
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  const version = database.version;
  let records;
  try {
    records = await new Promise((resolve, reject) => {
      const transaction = database.transaction('snapshots', 'readonly');
      const request = transaction.objectStore('snapshots').getAll();
      let values;
      request.onsuccess = () => { values = request.result; };
      transaction.oncomplete = () => resolve(values);
      transaction.onabort = () => reject(transaction.error ?? new Error('Raw migration read aborted'));
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
  records.sort((a, b) => a.id.localeCompare(b.id));
  const hashes = [];
  for (const record of records) {
    const bytes = new TextEncoder().encode(JSON.stringify(record));
    const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
    hashes.push({ id: record.id, kind: record.kind, bytes: bytes.byteLength, sha256 });
  }
  return { version, records: hashes };
};

try {
  browser = await playwright.chromium.launch({ headless: true, ...(provider ? { executablePath: await provider.executablePath(), args: provider.args } : {}) });
  report.browser = await browser.version();
  const context = await browser.newContext();
  let page = await context.newPage(); await page.goto(origin);
  const expected = await page.evaluate(async () => {
    const storage = await import('/baseline/src/storage.js');
    const textile = await import('/baseline/src/textile.js');
    const simulation = await import('/baseline/src/simulation.js');
    const world = simulation.createWorld('first');
    simulation.connect(world, world.nodes[0].id, world.nodes[1].id); simulation.stepWorld(world, 30);
    const art = textile.createTextile(world, { mode: 'traffic' }); textile.manufacture(art, 3);
    const packet = storage.createPacket(world, art, [art], { quality: 'medium', viewMode: 'loom' });
    for (let index = 0; index < 12; index++) await storage.saveSlot(`slot-${index}`, packet, `Saved ${index}`);
    await storage.autosave(packet); packet.preferences.viewMode = 'all'; await storage.autosave(packet);
    return { metadata: await storage.listSlots(), manufactured: art.manufactured, journeyId: world.arrivals[0].id, checkpointModes: { '__autosave-current': 'all', '__autosave-previous': 'loom' } };
  });
  report.before = await page.evaluate(readRawRecords);
  assert.equal(report.before.version, 1);
  assert.equal(report.before.records.length, 14);
  assert.equal(report.before.records.filter(record => record.kind === 'slot').length, 12);
  assert.deepEqual(report.before.records.filter(record => record.kind === 'autosave').map(record => record.id).sort(), ['__autosave-current', '__autosave-previous']);
  report.checks.push({ name: 'Released v1 fixture contains twelve named records and both distinct checkpoints', status: 'passed', records: 14 });

  // Closing the old page releases its v1 database connection. The same browser
  // context and origin retain the database; current code performs its real v2 upgrade.
  await page.close(); page = await context.newPage(); await page.goto(origin);
  const metadata = await page.evaluate(async () => (await import('/current/src/storage.js')).listSlots());
  report.after = await page.evaluate(readRawRecords);
  assert.equal(report.after.version, 2);
  assert.deepEqual(report.after.records, report.before.records, 'Every named and checkpoint raw value must retain its byte count and SHA-256');
  assert.deepEqual(metadata, expected.metadata, 'All named metadata must remain unchanged');
  report.checks.push({ name: 'All twelve named values and both checkpoint values retain identical raw hashes after v1-to-v2 migration', status: 'passed', namedRecords: 12, checkpoints: 2, matchedRecordHashes: 14, metadataMatched: true });

  const loaded = await page.evaluate(async expected => {
    const storage = await import('/current/src/storage.js');
    let named = 0;
    for (const entry of expected.metadata) {
      const packet = await storage.loadSlot(entry.id);
      if (!packet || packet.art.manufactured !== expected.manufactured || packet.art.source.motifs[0].journeyId !== expected.journeyId) throw new Error(`Invalid migrated artwork in ${entry.id}`);
      named++;
    }
    const database = await new Promise((resolve, reject) => { const request = indexedDB.open('starsilk-woven-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    let checkpoints = 0;
    try {
      for (const [id, mode] of Object.entries(expected.checkpointModes)) {
        const record = await new Promise((resolve, reject) => {
          const transaction = database.transaction('snapshots', 'readonly'), request = transaction.objectStore('snapshots').get(id);
          let value; request.onsuccess = () => { value = request.result; };
          transaction.oncomplete = () => resolve(value); transaction.onabort = () => reject(transaction.error); request.onerror = () => reject(request.error);
        });
        const packet = storage.validatePacket(record.packet);
        if (packet.preferences.viewMode !== mode || packet.art.manufactured !== expected.manufactured || packet.art.source.motifs[0].journeyId !== expected.journeyId) throw new Error(`Invalid migrated checkpoint ${id}`);
        checkpoints++;
      }
    } finally { database.close(); }
    if ((await storage.recoverAutosave()).preferences.viewMode !== 'all') throw new Error('Current checkpoint recovery failed');
    return { namedRecordsValidated: named, checkpointsValidated: checkpoints, currentRecoveryPassed: true };
  }, expected);
  report.checks.push({ name: 'All migrated named sessions and both recovery packets remain valid', status: 'passed', ...loaded });
  await context.close();
} catch (error) {
  report.checks.push({ name: 'Focused migration proof', status: 'failed', error: error.message });
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  for (const name of existingEvidence) {
    const entry = report.existingEvidence[name]; entry.afterSha256 = digest(await readFile(resolve(import.meta.dirname, name)));
    entry.unchanged = entry.afterSha256 === entry.beforeSha256;
    if (!entry.unchanged) process.exitCode = 1;
  }
  report.completedAt = new Date().toISOString();
  report.summary = { passed: report.checks.filter(check => check.status === 'passed').length, failed: report.checks.filter(check => check.status === 'failed').length, existingRasterAndPerformanceEvidenceUnchanged: Object.values(report.existingEvidence).every(entry => entry.unchanged) };
  await writeFile(resolve(process.argv[3]), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report.summary));
}
