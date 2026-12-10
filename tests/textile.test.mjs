import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, connect, dispatch, stepWorld, updateNode, validateWorld, LIMITS } from '../src/simulation.js';
import {
  MATERIALS, STRUCTURES, MODES, createTextile, regenerateTextile,
  manufacture, manufacturingState, crossingIsManufactured,
  motifAt, motifsForJourney, validateTextile, setCell, warpOverAt, drawTextile, appendTrafficJourneys,
} from '../src/textile.js';

const copy = value => JSON.parse(JSON.stringify(value));
function fixture({ arrivals = true, connected = true } = {}) {
  return {
    schemaVersion: 1, seed: 73, tick: 160, time: 16, revision: 3,
    nodes: [
      { id: 'anchor-01', name: 'Study 01', position: [-4, 0, 2], region: 'I', status: 'operational' },
      { id: 'anchor-02', name: 'Study 02', position: [8, 1, 3], region: 'II', status: 'operational' },
      { id: 'anchor-03', name: 'Study 03', position: [9, 4, 2], region: 'II', status: 'operational' },
    ],
    edges: connected ? [{ id: 'edge-01', a: 'anchor-01', b: 'anchor-02', capacity: 3, status: 'operational' }] : [],
    vessels: [{ id: 'vessel-01', phase: 'completed', origin: 'anchor-01', destination: 'anchor-02' }],
    arrivals: arrivals ? [{ id: 'journey-01', vesselId: 'vessel-01', origin: 'anchor-01', destination: 'anchor-02', route: ['anchor-01', 'anchor-02'], time: 12, category: 'passenger' }] : [],
  };
}

test('all eight drafts produce distinct crossing structures', () => {
  const signatures = STRUCTURES.map(structure => {
    const art = createTextile(fixture(), { structure: structure.id, columns: 32, rows: 48 });
    const values = art.cells.map(cell => Number(cell.warpOver)).join('');
    assert(values.includes('0') && values.includes('1'), `${structure.id} must contain both lifts`);
    return values;
  });
  assert.equal(STRUCTURES.length, 8);
  assert.equal(new Set(signatures).size, 8);
  assert.equal(warpOverAt('plain', 0, 0), true);
  assert.equal(warpOverAt('plain', 0, 1), false);
  assert.equal(warpOverAt('plain', 1, 0), false);
  assert.equal(warpOverAt('twill', 0, 0), true);
  assert.equal(warpOverAt('twill', 2, 0), false);
});

test('six materials carry distinct physical render responses', () => {
  assert.equal(MATERIALS.length, 6);
  const responses = MATERIALS.map(material => JSON.stringify([material.roughness, material.metalness, material.sheen, material.thickness, material.fibers, material.fuzz]));
  assert.equal(new Set(responses).size, 6);
  for (const material of MATERIALS) assert.equal(createTextile(fixture(), { material: material.id }).config.material, material.id);
});

test('topology captures exact node and edge identities without invented junctions', () => {
  const world = fixture();
  const art = createTextile(world);
  const motifs = art.source.motifs;
  assert.deepEqual(motifs.filter(m => m.kind === 'node').map(m => m.nodeId), world.nodes.map(node => node.id));
  assert.deepEqual(motifs.find(m => m.kind === 'edge').route, ['anchor-01', 'anchor-02']);
  assert(art.cells.some(cell => cell.edgeId === 'edge-01'));
  assert.equal(art.source.authority, 'experimental');
  world.nodes[0].name = 'Later change';
  assert.equal(art.source.worldSnapshot.nodes[0].name, 'Study 01', 'capture must retain an independent snapshot');
});

test('traffic mode refuses to invent a journey in disconnected negative control', () => {
  const art = createTextile(fixture({ arrivals: false, connected: false }), { mode: 'traffic' });
  assert.equal(art.source.motifs.length, 0);
  assert.equal(art.source.capturedMotifs, 0);
  assert(art.cells.every(cell => !cell.journeyId && !cell.vesselId));
  assert.equal(motifsForJourney(art, 'vessel-01').length, 0);
});

test('traffic preserves arrival and persistent vessel identity in both directions', () => {
  const art = createTextile(fixture(), { mode: 'traffic' });
  const coordinates = motifsForJourney(art, 'journey-01');
  assert(coordinates.length > 0);
  assert.deepEqual(coordinates, motifsForJourney(art, 'vessel-01'));
  const first = coordinates[0];
  const selected = motifAt(art, first.col, first.row);
  assert.equal(selected.journeyId, 'journey-01');
  assert.equal(selected.vesselId, 'vessel-01');
  assert.equal(selected.nodeId, 'anchor-02');
  assert.deepEqual(selected.route, ['anchor-01', 'anchor-02']);
  assert.equal(selected.woven, false);
});

test('every captured journey has at least one crossing even in the smallest dense draft', () => {
  const world = fixture();
  world.arrivals = Array.from({ length: 40 }, (_, i) => ({ ...world.arrivals[0], id: `journey-${i}` }));
  const art = createTextile(world, { mode: 'traffic', columns: 8, rows: 8 });
  assert.equal(art.source.capturedMotifs, 4);
  assert.equal(art.source.omittedMotifs, 36);
  for (const motif of art.source.motifs) assert(motifsForJourney(art, motif.journeyId).length > 0, motif.journeyId);
});

test('manufacturing writes crossing state in a serpentine shuttle path', () => {
  const art = createTextile(fixture(), { columns: 8, rows: 8, speed: 10, tension: 2 / 3 });
  assert.equal(art.manufactured, 0);
  assert(art.cells.every(cell => cell.woven === false));
  manufacture(art, 0.9);
  assert.equal(art.manufactured, 9);
  assert.equal(crossingIsManufactured(art, 0, 0), true);
  assert.equal(crossingIsManufactured(art, 7, 0), true);
  assert.equal(crossingIsManufactured(art, 7, 1), true);
  assert.equal(crossingIsManufactured(art, 6, 1), false);
  assert.equal(crossingIsManufactured(art, 0, 1), false);
  const state = manufacturingState(art);
  assert.equal(state.direction, -1);
  assert.equal(state.row, 1);
  assert.equal(state.column, 6);
  assert.equal(state.completedRows, 1);
  assert.equal(state.shed.length, 8);
  art.paused = true;
  manufacture(art, 1);
  assert.equal(art.manufactured, 9);
  art.paused = false;
  manufacture(art, 100);
  assert.equal(art.manufactured, 64);
  assert(art.cells.every(cell => cell.woven));
  assert.equal(manufacturingState(art).complete, true);
});

test('production resumes exactly after serialization, including partial crossing', () => {
  const art = createTextile(fixture(), { speed: 107 });
  manufacture(art, 0.1);
  const loaded = validateTextile(copy(art));
  for (let i = 0; i < 100; i++) { manufacture(art, 0.1); manufacture(loaded, 0.1); }
  assert.deepEqual(loaded, art);
});

test('regional capture follows selected world identities', () => {
  const art = createTextile(fixture(), { mode: 'regional', region: 'II' });
  assert.deepEqual(art.source.motifs.filter(m => m.kind === 'node').map(m => m.nodeId), ['anchor-02', 'anchor-03']);
  assert(art.source.motifs.some(m => m.edgeId === 'edge-01'), 'connections to region must remain legible');
});

test('comparative capture preserves unchanged celestial positions and records topology differences', () => {
  const before = fixture();
  const after = copy(before);
  after.edges[0].status = 'suspended';
  after.edges.push({ id: 'edge-02', a: 'anchor-02', b: 'anchor-03', status: 'operational', capacity: 4 });
  const art = createTextile(after, { mode: 'comparative' }, before);
  assert.deepEqual(art.source.worldSnapshot.nodes, art.source.comparisonSnapshot.nodes);
  assert.deepEqual(art.source.motifs.map(m => m.difference).sort(), ['added', 'changed']);
  const removed = createTextile({ ...after, edges: [] }, { mode: 'comparative' }, before);
  assert.equal(removed.source.motifs[0].difference, 'removed');
  assert.equal(removed.source.motifs[0].available, false);
  assert.doesNotThrow(() => validateTextile(removed));
});

test('free artistic edits persist, alter actual lifts and leave network state intact', () => {
  const world = fixture();
  const untouched = copy(world);
  const art = createTextile(world, { mode: 'free' });
  const before = art.cells[0].warpOver;
  setCell(art, 0, 0, undefined, '#f0c089');
  assert.equal(art.cells[0].warpOver, !before);
  assert.equal(art.cells[0].color, '#f0c089');
  assert.equal(art.cells[0].authored, true);
  assert.equal(art.source.motifs.length, 0);
  assert.deepEqual(world, untouched);
  assert.equal(validateTextile(copy(art)).cells[0].color, '#f0c089');
  assert.throws(() => setCell(art, -1, 0), /Column/);
  assert.throws(() => setCell(art, 0, 0, 'yes'), /true or false/);
});

test('regeneration captures new actual traffic and resets only its new production', () => {
  const world = fixture({ arrivals: false });
  const original = createTextile(world, { mode: 'traffic' });
  manufacture(original, 1);
  world.arrivals = fixture().arrivals;
  const next = regenerateTextile(world, original, { material: 'copper' });
  assert.equal(original.source.motifs.length, 0);
  assert.equal(next.source.motifs.length, 1);
  assert.equal(next.manufactured, 0);
  assert(original.manufactured > 0);
  assert.equal(next.config.material, 'copper');
  assert.notEqual(next.id, original.id);
});

test('all five modes are deterministic for equal source state and options', () => {
  assert.equal(MODES.length, 5);
  for (const mode of MODES) assert.deepEqual(createTextile(fixture(), { mode: mode.id }, fixture({ connected: false })), createTextile(fixture(), { mode: mode.id }, fixture({ connected: false })));
});

test('invalid imports reject corrupt dimensions, manufacture claims and invented journey identity', () => {
  const art = createTextile(fixture(), { mode: 'traffic' });
  for (const mutate of [
    bad => { bad.schemaVersion = 9; },
    bad => { bad.config.columns = 200000; },
    bad => { bad.cells.pop(); },
    bad => { bad.cells[0].woven = true; },
    bad => { bad.manufactured = 1; },
    bad => { bad.source.motifs[0].journeyId = 'invented-arrival'; },
    bad => { bad.source.motifs[0].route = ['anchor-03']; },
    bad => { bad.cells[0].journeyId = 'injected'; },
    bad => { bad.config.warpColor = 'url(https://invalid.example)'; },
  ]) {
    const bad = copy(art); mutate(bad); assert.throws(() => validateTextile(bad));
  }
  assert.equal(art.manufactured, 0);
  assert.throws(() => createTextile(fixture(), { columns: Infinity }));
  assert.throws(() => createTextile(fixture(), { material: 'literal-starsilk' }));
});

test('canvas output draws bare warp and real interlacing without mutating manufacturing state', () => {
  function canvasSpy() {
    const calls = [];
    const context = { clearRect(...args) { calls.push(['clear', ...args]); }, fillRect(...args) { calls.push(['fill', ...args]); }, createLinearGradient() { return { addColorStop() {} }; }, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
    return { width: 640, height: 960, calls, getContext(type) { assert.equal(type, '2d'); return context; } };
  }
  const art = createTextile(fixture(), { material: 'silk' });
  const empty = canvasSpy();
  drawTextile(empty, art);
  assert.equal(empty.calls.filter(call => call[0] === 'fill').length, art.config.columns + 1);
  manufacture(art, 0.1);
  const produced = canvasSpy();
  const before = copy(art);
  drawTextile(produced, art);
  assert(produced.calls.length > empty.calls.length);
  assert.deepEqual(art, before);
  const draft = canvasSpy();
  drawTextile(draft, art, { complete: true });
  assert(draft.calls.length > produced.calls.length);
  assert.deepEqual(art, before);
});

test('integrated first connection creates a real journey and a reloadable woven identity', () => {
  const world = createWorld('first');
  for (let i = 0; i < 500; i++) stepWorld(world);
  assert.equal(world.arrivals.length, 0);
  assert.equal(createTextile(world, { mode: 'traffic' }).source.capturedMotifs, 0);
  connect(world, world.nodes[0].id, world.nodes[1].id);
  for (let i = 0; i < 300; i++) stepWorld(world);
  assert(world.arrivals.length > 0);
  const art = createTextile(world, { mode: 'traffic' });
  manufacture(art, 100);
  const loaded = validateTextile(copy(art));
  assert.equal(loaded.manufactured, loaded.total);
  const locations = motifsForJourney(loaded, world.vessels[0].id);
  assert(locations.length > 0);
  const motif = motifAt(loaded, locations[0].col, locations[0].row);
  assert(world.arrivals.some(arrival => arrival.id === motif.journeyId));
  assert.equal(motif.vesselId, world.vessels[0].id);
});

test('opt-in live traffic captures only new actual arrivals without changing old motif or woven cells', () => {
  const world = fixture();
  const art = createTextile(world, { mode: 'traffic', speed: 50 });
  manufacture(art, 4);
  const priorCells = copy(art.cells);
  const priorMotifs = copy(art.source.motifs);
  const priorProduction = { count: art.manufactured, fraction: art.fraction, id: art.id };
  world.arrivals.push({ ...world.arrivals[0], id: 'journey-02', time: 20 });
  const result = appendTrafficJourneys(art, world);
  assert.equal(result.captured, 1);
  assert.equal(result.full, false);
  assert.deepEqual(art.source.motifs.slice(0, priorMotifs.length), priorMotifs);
  for (let i = 0; i < priorCells.length; i++) {
    if (priorCells[i].woven || priorCells[i].motifIndex >= 0) assert.deepEqual(art.cells[i], priorCells[i]);
  }
  assert.equal(art.manufactured, priorProduction.count);
  assert.equal(art.fraction, priorProduction.fraction);
  assert.equal(art.id, priorProduction.id);
  assert(motifsForJourney(art, 'journey-02').length > 0);
  const once = copy(art);
  assert.deepEqual(appendTrafficJourneys(art, world), { captured: 0, full: false });
  assert.deepEqual(art, once, 'duplicate observations must not rewrite artwork or provenance');
  assert.deepEqual(validateTextile(copy(art)), art);
});

test('live traffic extends a fully manufactured draft and retains evicted real source arrivals', () => {
  const world = fixture();
  const art = createTextile(world, { mode: 'traffic', columns: 16, rows: 8 });
  manufacture(art, 100);
  const oldCells = copy(art.cells);
  const oldJourney = copy(world.arrivals[0]);
  world.arrivals = [{ ...oldJourney, id: 'journey-02', time: 20 }];
  world.tick += 100;
  assert.equal(appendTrafficJourneys(art, world).captured, 1);
  assert.equal(art.config.rows, 9);
  assert.equal(art.total, 16 * 9);
  assert.deepEqual(art.cells.slice(0, oldCells.length), oldCells);
  assert.equal(art.manufactured, oldCells.length);
  assert(art.cells.slice(oldCells.length).every(cell => !cell.woven && cell.journeyId === 'journey-02'));
  assert.deepEqual(art.source.worldSnapshot.arrivals.find(arrival => arrival.id === oldJourney.id), oldJourney);
  assert.equal(art.source.worldSnapshot.tick, world.tick);
  const loaded = validateTextile(copy(art));
  manufacture(loaded, 100);
  assert.equal(loaded.manufactured, loaded.total);
  assert(motifsForJourney(loaded, 'journey-01').length > 0);
  assert(motifsForJourney(loaded, 'journey-02').length > 0);
});

test('live weaving stops at bounded capacity and reports real omitted arrivals', () => {
  const world = fixture();
  const art = createTextile(world, { mode: 'traffic', columns: 8, rows: 192 });
  manufacture(art, 100);
  const oldCells = copy(art.cells);
  world.arrivals.push({ ...world.arrivals[0], id: 'journey-02', time: 20 });
  assert.deepEqual(appendTrafficJourneys(art, world), { captured: 0, full: true });
  assert.equal(art.source.liveFull, true);
  assert.equal(art.source.omittedMotifs, 1);
  assert.deepEqual(art.cells, oldCells);
  assert.equal(art.config.rows, 192);
  assert.doesNotThrow(() => validateTextile(copy(art)));
  appendTrafficJourneys(art, world);
  assert.equal(art.source.omittedMotifs, 1, 're-observing a full draft must not accumulate duplicate omissions');
});

test('live capture does not fabricate disconnected arrivals or silently act on another weaving mode', () => {
  const world = createWorld('first');
  const art = createTextile(world, { mode: 'traffic' });
  for (let i = 0; i < 300; i++) stepWorld(world);
  const previous = copy(art);
  assert.deepEqual(appendTrafficJourneys(art, world), { captured: 0, full: false });
  assert.deepEqual(art, previous);
  const topology = createTextile(fixture(), { mode: 'topology' });
  const untouched = copy(topology);
  assert.deepEqual(appendTrafficJourneys(topology, fixture()), { captured: 0, full: false });
  assert.deepEqual(topology, untouched);
});

test('live capture rejects conflicting reused journey IDs before any artwork mutation', () => {
  const world = fixture();
  const art = createTextile(world, { mode: 'traffic' });
  const original = copy(art);
  world.arrivals[0].route = ['anchor-01', 'anchor-03', 'anchor-02'];
  assert.throws(() => appendTrafficJourneys(art, world), /reuses a captured journey identity/);
  assert.deepEqual(art, original);
});

test('long-running live artwork retains its actual motif arrivals within a restorable world history bound', () => {
  const world = createWorld('first');
  for (const node of world.nodes) updateNode(world, node.id, { capacity: 100, maintenance: true });
  connect(world, world.nodes[0].id, world.nodes[1].id, { capacity: 100 });
  for (let i = 0; i < 99; i++) dispatch(world, world.nodes[0].id, world.nodes[1].id, 'passenger', { repeat: true });
  let ticks = 0;
  while (!world.arrivals.length && ticks++ < 1000) stepWorld(world);
  assert(world.arrivals.length > 0, 'the capture must originate in an actual completed simulation journey');
  const art = createTextile(world, { mode: 'traffic', columns: 16, rows: 32 });
  const originalMotifs = copy(art.source.motifs);
  const originalRecords = new Map(art.source.worldSnapshot.arrivals.map(arrival => [arrival.id, copy(arrival)]));
  manufacture(art, 100);
  while (world.totalArrivals <= LIMITS.arrivals + 300 && ticks++ < 10000) stepWorld(world);
  assert(world.totalArrivals > LIMITS.arrivals + 300, 'fixture must actually cross the bounded history threshold');
  assert.equal(world.arrivals.length, LIMITS.arrivals);
  assert(originalMotifs.some(motif => !world.arrivals.some(arrival => arrival.id === motif.journeyId)), 'at least one captured actual arrival must have been evicted by the live model');
  assert.doesNotThrow(() => validateWorld(world));

  const appended = appendTrafficJourneys(art, world);
  assert(appended.captured > 0, 'both previous and newly accepted motif records need protection');
  assert(art.source.worldSnapshot.arrivals.length <= LIMITS.arrivals);
  const restoredArt = validateTextile(copy(art));
  const restoredWorld = validateWorld(restoredArt.source.worldSnapshot);
  assert.equal(restoredWorld.totalArrivals, world.totalArrivals);
  assert.deepEqual(restoredArt.source.motifs.slice(0, originalMotifs.length), originalMotifs);
  for (const motif of restoredArt.source.motifs) {
    const record = restoredWorld.arrivals.find(arrival => arrival.id === motif.journeyId);
    assert(record, `missing captured actual record ${motif.journeyId}`);
    assert.equal(record.vesselId, motif.vesselId);
    assert.deepEqual(record.route, motif.route);
    if (originalRecords.has(record.id)) assert.deepEqual(record, originalRecords.get(record.id));
  }
  assert(restoredWorld.arrivals.some(arrival => arrival.id === world.arrivals.at(-1).id), 'the remaining capacity should retain the newest non-motif history');
  stepWorld(restoredWorld);
  assert.doesNotThrow(() => validateWorld(restoredWorld), 'restored source state remains executable');
});
