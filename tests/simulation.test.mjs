import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as simulation from '../src/simulation.js';
import { runScenario } from './fixtures/simulation-scenarios.mjs';
import { STEP, PHASES, CATEGORIES, DEMOS, LIMITS, createWorld, addNode, connect, updateNode, setEdgeActive, removeEdge, dispatch, stepWorld, findRoute, components, metrics, vesselPosition, cloneWorld, validateWorld, compareWorlds, advanceManual } from '../src/simulation.js';

function bare() {
  const world = createWorld('first');
  world.vessels = []; world.events = []; return world;
}
function run(world, seconds) { for (let i = 0; i < Math.round(seconds / STEP); i++) stepWorld(world); }
function until(world, predicate, max = 1500) { for (let i = 0; i < max; i++) { if (predicate()) return; stepWorld(world); } assert.fail('Condition did not occur within bounded simulation time.'); }
function linked(capacity = 3) {
  const world = bare(), [a, b] = world.nodes;
  const edge = connect(world, a.id, b.id, { capacity }); run(world, 3.1); return { world, a, b, edge };
}

test('five editable demonstrations share identical original celestial coordinates', () => {
  assert.equal(DEMOS.length, 5);
  const worlds = DEMOS.map(d => createWorld(d.id));
  for (const world of worlds) {
    assert.deepEqual(world.atlas, worlds[0].atlas);
    assert.equal(world.readonly, false);
    assert.deepEqual(validateWorld(world), world);
  }
  assert.equal(worlds.find(w => w.demo === 'thousand').vessels.length, 1000);
  const first = worlds[0]; assert.equal(first.nodes.length, 2); assert.equal(first.edges.length, 0);
});

test('new anchors and corridors commission before route admission', () => {
  const world = bare(), a = world.nodes[0];
  const b = addNode(world, { name: 'An editable study', position: [80, 7, -20], capacity: 4, maintenance: true });
  const edge = connect(world, a.id, b.id);
  assert.equal(b.status, 'commissioning'); assert.deepEqual(findRoute(world, a.id, b.id), []);
  run(world, 2.6); assert.equal(b.status, 'operational'); assert.equal(edge.status, 'commissioning');
  run(world, 3); assert.equal(edge.status, 'operational'); assert.deepEqual(findRoute(world, a.id, b.id), [a.id, b.id]);
  updateNode(world, b.id, { name: 'Revised study', capacity: 12, maintenance: false });
  assert.equal(b.name, 'Revised study'); assert.equal(b.capacity, 12); assert.equal(b.maintenance, false);
});

test('invalid connections and malformed node edits fail without partial changes', () => {
  const world = bare(), [a, b] = world.nodes, baseline = cloneWorld(world);
  assert.throws(() => connect(world, a.id, 'missing'), /existing anchors/);
  assert.throws(() => connect(world, a.id, a.id), /different anchors/);
  assert.throws(() => connect(world, a.id, b.id, { capacity: 0 }), /capacity/);
  assert.throws(() => addNode(world, { position: [0, NaN, 2] }), /coordinates/);
  assert.throws(() => updateNode(world, a.id, { name: 'changed', capacity: -4 }), /capacity/);
  assert.deepEqual(world, baseline);
  connect(world, a.id, b.id);
  assert.throws(() => connect(world, b.id, a.id), /already share/);
});

test('rejected anchor metadata preserves the complete state and subsequent deterministic identities', () => {
  const world = bare(), baseline = cloneWorld(world), control = cloneWorld(world);
  for (const metadata of [{ name: 'x'.repeat(81) }, { name: ' \n' }, { region: '' }, { region: 'x'.repeat(81) }]) {
    assert.throws(() => addNode(world, { position: [3, 4, 5], ...metadata }), /Names must contain/);
    assert.deepEqual(world, baseline);
  }
  const options = { name: '  Study after rejection  ', region: '  region-2  ', position: [3, 4, 5] };
  const actual = addNode(world, options), expected = addNode(control, options);
  assert.equal(actual.id, expected.id);
  assert.equal(actual.name, 'Study after rejection');
  assert.equal(actual.region, 'region-2');
  assert.deepEqual(world, control);
});

test('first arrival requires an operational connection and a real nine-phase vessel journey', () => {
  const world = createWorld('first'), [a, b] = world.nodes, v = world.vessels[0];
  v.repeat = false; const identity = v.id, journey = v.journeyId;
  run(world, 60);
  assert.equal(world.arrivals.length, 0); assert.equal(b.firstArrival, null); assert.equal(v.phase, 'waiting');
  connect(world, a.id, b.id); until(world, () => v.phase === 'completed');
  assert.deepEqual(v.phaseHistory.map(h => h.phase), PHASES);
  assert.equal(v.id, identity); assert.equal(v.journeyId, journey); assert.equal(v.currentNode, b.id);
  assert.deepEqual(vesselPosition(world, v), b.position);
  assert.equal(world.arrivals.length, 1); assert.equal(world.arrivals[0].vesselId, identity); assert.equal(world.arrivals[0].id, journey);
  assert.equal(b.firstArrival, journey); assert.equal(world.events.filter(e => e.type === 'first-arrival').length, 1);
  assert.equal(world.totalArrivals, 1);
});

test('deterministic fixed steps survive arbitrary rendering call partition and reload', () => {
  const a = createWorld('woven', 879), b = cloneWorld(a);
  for (let i = 0; i < 300; i++) stepWorld(a, STEP);
  for (let i = 0; i < 600; i++) stepWorld(b, STEP / 2);
  assert.deepEqual(a, b);
  const restored = validateWorld(JSON.parse(JSON.stringify(a)));
  run(a, 30); run(restored, 30); assert.deepEqual(a, restored);
  assert.throws(() => stepWorld(a, Infinity), /finite/); assert.throws(() => stepWorld(a, 61), /60/);
});

test('suspension before magnetic lock cancels admission and restoration resumes it', () => {
  const { world, a, b, edge } = linked();
  const v = dispatch(world, a.id, b.id);
  until(world, () => v.phase === 'launch'); setEdgeActive(world, edge.id, false);
  assert.equal(v.phase, 'waiting'); assert.equal(v.edgeId, null);
  run(world, 30); assert.equal(world.totalArrivals, 0); assert.deepEqual(findRoute(world, a.id, b.id), []);
  setEdgeActive(world, edge.id, true); until(world, () => v.phase === 'completed'); assert.equal(world.totalArrivals, 1);
});

test('committed suspension completes the existing leg but prevents a new departure', () => {
  const { world, a, b, edge } = linked();
  const v = dispatch(world, a.id, b.id); until(world, () => v.phase === 'tension');
  setEdgeActive(world, edge.id, false); const waiting = dispatch(world, a.id, b.id);
  until(world, () => v.phase === 'completed');
  assert.equal(world.totalArrivals, 1); assert.equal(waiting.phase, 'waiting'); assert.equal(waiting.edgeId, null);
  assert.equal(edge.status, 'suspended');
  assert.doesNotThrow(() => validateWorld(world));
});

test('removal retains a committed physical corridor until release and never permits new traversal', () => {
  const { world, a, b, edge } = linked();
  const committed = dispatch(world, a.id, b.id); until(world, () => committed.phase === 'transit');
  removeEdge(world, edge.id); assert.equal(edge.status, 'retiring');
  assert.ok(world.edges.includes(edge)); assert.deepEqual(findRoute(world, a.id, b.id), []);
  const waiting = dispatch(world, a.id, b.id); until(world, () => committed.phase === 'completed');
  assert.equal(world.edges.length, 0); assert.equal(waiting.phase, 'waiting'); assert.equal(world.totalArrivals, 1);
  run(world, 30); assert.equal(world.totalArrivals, 1); assert.doesNotThrow(() => validateWorld(world));
});

test('uncommitted removal immediately removes a corridor without losing other valid infrastructure', () => {
  const { world, a, b, edge } = linked();
  const c = addNode(world, { position: [5, 30, 60] }), survivor = connect(world, a.id, c.id); run(world, 6);
  dispatch(world, a.id, b.id); run(world, 0.2); removeEdge(world, edge.id);
  assert.equal(world.edges.length, 1); assert.equal(world.edges[0].id, survivor.id);
  assert.deepEqual(findRoute(world, a.id, c.id), [a.id, c.id]); assert.equal(metrics(world).components, 2);
});

test('capacity forms a queue and simultaneous vessels keep distinct persistent identities', () => {
  const { world, a, b, edge } = linked(1);
  const vessels = Array.from({ length: 3 }, (_, i) => dispatch(world, a.id, b.id, CATEGORIES[i]));
  run(world, 1); assert.equal(edge.occupancy, 1); assert.equal(metrics(world).queued, 2);
  until(world, () => vessels.every(v => v.phase === 'completed'), 1000);
  assert.equal(world.totalArrivals, 3); assert.equal(new Set(world.arrivals.map(a => a.vesselId)).size, 3);
  assert.ok(world.arrivals[0].time < world.arrivals[1].time && world.arrivals[1].time < world.arrivals[2].time);
});

test('closed shortest route yields an operational alternate path with stable arrival provenance', () => {
  const { world, a, b, edge } = linked();
  const c = addNode(world, { position: [0, 50, 0] }); const ac = connect(world, a.id, c.id); const cb = connect(world, c.id, b.id); run(world, 6);
  assert.deepEqual(findRoute(world, a.id, b.id), [a.id, b.id]); setEdgeActive(world, edge.id, false);
  assert.deepEqual(findRoute(world, a.id, b.id), [a.id, c.id, b.id]);
  const v = dispatch(world, a.id, b.id); until(world, () => v.phase === 'completed');
  assert.deepEqual(world.arrivals[0].route, [a.id, c.id, b.id]); assert.deepEqual(v.history.map(h => h.edgeId), [ac.id, cb.id]);
});

test('geometric crossing alone never introduces a graph interchange', () => {
  const world = bare(); world.nodes = []; const positions = [[-10, 0, 0], [10, 0, 0], [0, 0, -10], [0, 0, 10]];
  const [a, b, c, d] = positions.map(position => addNode(world, { position }));
  connect(world, a.id, b.id); connect(world, c.id, d.id); run(world, 6);
  assert.equal(components(world).length, 2); assert.deepEqual(findRoute(world, a.id, d.id), []);
});

test('manual transit waits at every phase boundary and cannot fabricate completion', () => {
  const { world, a, b } = linked(); const v = dispatch(world, a.id, b.id, 'research', { manual: true });
  run(world, 5); assert.equal(v.phase, 'waiting'); advanceManual(world, v.id); run(world, 5);
  assert.equal(v.phase, 'lock-on'); assert.equal(v.phaseProgress, 1); assert.equal(world.totalArrivals, 0);
  for (const expected of PHASES.slice(1)) { advanceManual(world, v.id); run(world, 20); assert.equal(v.phase, expected); }
  advanceManual(world, v.id); run(world, 1); assert.equal(v.phase, 'completed'); assert.equal(world.totalArrivals, 1);
});

test('return journeys preserve vessel identity while retaining unique journey IDs and bounded histories', () => {
  const { world, a, b } = linked(); const v = dispatch(world, a.id, b.id, 'maintenance', { repeat: true });
  run(world, 120); assert.ok(world.totalArrivals >= 5); assert.equal(new Set(world.arrivals.map(a => a.vesselId)).size, 1);
  assert.equal(new Set(world.arrivals.map(a => a.id)).size, world.arrivals.length);
  assert.ok(v.phaseHistory.length <= 64); assert.ok(world.events.length <= LIMITS.events); assert.doesNotThrow(() => validateWorld(world));
});

test('a thousand actual vessels run, serialize and remain within bounded population and event storage', () => {
  const world = createWorld('thousand'); run(world, 24);
  assert.equal(world.vessels.length, 1000); assert.ok(world.totalDepartures > 0); assert.ok(world.totalArrivals > 0);
  assert.ok(world.events.length <= LIMITS.events); assert.doesNotThrow(() => validateWorld(world));
});

test('invalid imports cannot smuggle dangling entities, corrupt phases, duplicate IDs or oversized pools', () => {
  const { world, a, b } = linked(); dispatch(world, a.id, b.id); run(world, 5);
  for (const corrupt of [
    w => { w.schemaVersion = 99; },
    w => { w.edges[0].b = 'missing'; },
    w => { w.nodes[0].position[0] = Infinity; },
    w => { w.nodes[1].id = w.nodes[0].id; },
    w => { w.vessels[0].edgeId = 'missing'; },
    w => { w.vessels[0].phase = 'warp'; },
    w => { w.vessels[0].committed = false; },
    w => { w.nextId = 1; },
    w => { w.readonly = true; },
    w => { w.time += 1; },
    w => { w.vessels = Array(1001).fill(w.vessels[0]); },
  ]) { const broken = cloneWorld(world); corrupt(broken); assert.throws(() => validateWorld(broken)); }
  assert.doesNotThrow(() => validateWorld(world));
});

test('imports reject malformed transit, provenance, metadata and chronological records before stepping', () => {
  const { world, a, b } = linked(); const v = dispatch(world, a.id, b.id);
  until(world, () => v.phase === 'transit');
  const corruptions = [
    ['zero transit duration', w => { w.vessels[0].legDuration = 0; }],
    ['inconsistent progress', w => { w.vessels[0].phaseProgress = 0.75; }],
    ['elapsed time past its phase', w => { w.vessels[0].phaseTime = 900; }],
    ['empty actual route', w => { w.vessels[0].actualRoute = []; }],
    ['wrong actual origin', w => { w.vessels[0].actualRoute = [b.id]; }],
    ['reversed planned endpoints', w => { w.vessels[0].route = [b.id, a.id]; }],
    ['origin equals destination', w => { w.vessels[0].destination = a.id; }],
    ['null phase history', w => { w.vessels[0].phaseHistory = [null]; }],
    ['unknown historical phase', w => { w.vessels[0].phaseHistory = [{ phase: 'teleport', tick: 0 }]; }],
    ['future phase history', w => { w.vessels[0].phaseHistory[0].tick = w.tick + 1; }],
    ['missing phase sequence', w => { w.vessels[0].phaseHistory = [{ phase: 'transit', tick: w.tick }]; }],
    ['impossible phase order', w => { w.vessels[0].phaseHistory[1].phase = 'tension'; }],
    ['synthetic completion without arrival', w => { const v = w.vessels[0]; Object.assign(v, { currentNode: v.destination, actualRoute: [v.origin, v.destination], phase: 'completed', phaseTime: 0, phaseProgress: 1, committed: false, nextNode: null, edgeId: null, history: [], phaseHistory: [] }); }],
    ['null node name', w => { w.nodes[0].name = null; }],
    ['missing region', w => { delete w.nodes[0].region; }],
    ['numeric atlas identity', w => { w.atlas[0].id = 7; }],
    ['duplicate atlas identity', w => { w.atlas[1].id = w.atlas[0].id; }],
    ['future event time', w => { w.events[0].time = w.time + 1; }],
    ['negative event tick', w => { w.events[0].tick = -1; }],
    ['duplicate event identity', w => { w.events[1].id = w.events[0].id; }],
    ['invented arrival total', w => { w.totalArrivals++; }],
    ['invented departure total', w => { w.totalDepartures++; }],
    ['invented first arrival', w => { w.nodes[0].firstArrival = 'journey-fabricated'; }],
  ];
  const accepted = [];
  for (const [label, mutate] of corruptions) {
    const broken = cloneWorld(world); mutate(broken);
    try { validateWorld(broken); accepted.push(label); } catch {}
  }
  assert.deepEqual(accepted, [], 'Malformed worlds must be rejected, not fail on a later animation tick');
  assert.doesNotThrow(() => validateWorld(world));
});

test('active journeys are unique but an arrived vessel retains its own completed journey identity', () => {
  const { world, a, b } = linked(); const first = dispatch(world, a.id, b.id), second = dispatch(world, a.id, b.id);
  const broken = cloneWorld(world); broken.vessels[1].journeyId = first.journeyId;
  assert.throws(() => validateWorld(broken), /journey identity/i);
  until(world, () => first.phase === 'arrival');
  assert.equal(world.arrivals.find(a => a.id === first.journeyId).vesselId, first.id);
  assert.doesNotThrow(() => validateWorld(world));
  const crossed = cloneWorld(world); crossed.arrivals[0].vesselId = second.id;
  assert.throws(() => validateWorld(crossed), /journey|arrival/i);
});

test('every physical phase reloads and historical arrivals survive retirement of their original corridor', () => {
  const { world, a, b, edge } = linked(); const vessel = dispatch(world, a.id, b.id);
  for (const phase of PHASES) {
    until(world, () => vessel.phase === phase);
    assert.doesNotThrow(() => validateWorld(world), phase);
  }
  until(world, () => vessel.phase === 'completed');
  const record = cloneWorld(world.arrivals[0]); removeEdge(world, edge.id);
  assert.equal(world.edges.length, 0);
  const restored = validateWorld(world);
  assert.deepEqual(restored.arrivals[0], record);
  assert.equal(restored.vessels[0].history[0].edgeId, edge.id);
  assert.equal(restored.vessels[0].phase, 'completed');
  assert.deepEqual(findRoute(restored, a.id, b.id), []);
});

test('reservation counts remain exact through admission, interruption and committed retirement', () => {
  const { world, a, b, edge } = linked(2); const vessels = Array.from({ length: 5 }, () => dispatch(world, a.id, b.id));
  run(world, 0.5); assert.equal(edge.occupancy, 2);
  setEdgeActive(world, edge.id, false); assert.equal(edge.occupancy, 0);
  assert.equal(vessels.filter(v => v.edgeId).length, 0);
  setEdgeActive(world, edge.id, true); until(world, () => vessels.some(v => v.committed)); removeEdge(world, edge.id);
  for (let i = 0; i < 200; i++) {
    stepWorld(world);
    for (const e of world.edges) assert.equal(e.occupancy, world.vessels.filter(v => v.edgeId === e.id).length);
  }
  assert.equal(world.edges.length, 0); assert.equal(world.totalArrivals, 2);
  assert.doesNotThrow(() => validateWorld(world));
});

test('invalid option types and collapsing a connected anchor are atomic edits', () => {
  const { world, a, b } = linked(), baseline = cloneWorld(world);
  assert.throws(() => updateNode(world, a.id, { name: 'Do not apply', position: [...b.position] }), /positions/i);
  assert.throws(() => addNode(world, { position: [1, 2, 3], maintenance: 'false' }), /maintenance/i);
  assert.throws(() => dispatch(world, a.id, b.id, 'passenger', { manual: 'false' }), /manual/i);
  assert.throws(() => dispatch(world, a.id, b.id, 'passenger', { repeat: 1 }), /repeat/i);
  assert.deepEqual(world, baseline);
});

test('cached routes, components and lookups remain defensive and invalidate after graph edits', () => {
  const { world, a, b, edge } = linked();
  findRoute(world, a.id, b.id).splice(0); components(world)[0].splice(0);
  assert.deepEqual(findRoute(world, a.id, b.id), [a.id, b.id]); assert.equal(metrics(world).components, 1);
  const c = addNode(world, { position: [5, 6, 7] }); run(world, 3);
  assert.equal(metrics(world).components, 2); assert.deepEqual(vesselPosition(world, { currentNode: c.id, legOrigin: c.id, phase: 'waiting' }), c.position);
  const ac = connect(world, a.id, c.id), cb = connect(world, c.id, b.id); run(world, 4);
  setEdgeActive(world, edge.id, false); assert.deepEqual(findRoute(world, a.id, b.id), [a.id, c.id, b.id]);
  removeEdge(world, cb.id); assert.deepEqual(findRoute(world, a.id, b.id), []); assert.equal(metrics(world).components, 2);
  setEdgeActive(world, edge.id, true); assert.deepEqual(findRoute(world, c.id, b.id), [c.id, a.id, b.id]);
  assert.equal(world.edges.find(e => e.id === ac.id).status, 'operational');
});

test('optimized execution matches the released state through twenty seeded disruption and rebuilding scenarios', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/simulation-baseline-states.json', import.meta.url), 'utf8'));
  for (const scenario of fixture.cases) {
    const world = runScenario(simulation, scenario);
    assert.equal(createHash('sha256').update(JSON.stringify(world)).digest('hex'), scenario.sha256, `${scenario.demo}, seed ${scenario.seed}`);
    assert.doesNotThrow(() => validateWorld(world));
  }
});

test('repeated rerouting reaches an explicit history bound without discarding its real origin', () => {
  const world = bare(), [a, b] = world.nodes, c = addNode(world, { position: [0, 0, 50] });
  connect(world, a.id, b.id); const ac = connect(world, a.id, c.id), bc = connect(world, b.id, c.id); run(world, 6);
  setEdgeActive(world, ac.id, false); const vessel = dispatch(world, a.id, c.id);
  for (let length = 2; length <= LIMITS.nodes; length++) {
    until(world, () => vessel.actualRoute.length === length);
    setEdgeActive(world, ac.id, vessel.currentNode === b.id);
    setEdgeActive(world, bc.id, vessel.currentNode === a.id);
  }
  until(world, () => vessel.phase === 'waiting'); run(world, 5);
  assert.match(vessel.waitReason, /history limit/i);
  assert.equal(vessel.actualRoute.length, LIMITS.nodes);
  assert.equal(vessel.actualRoute[0], a.id); assert.equal(vessel.actualRoute.at(-1), vessel.currentNode);
  assert.equal(world.totalArrivals, 0); assert.ok(vessel.route.length <= LIMITS.nodes * 2 - 1);
  assert.doesNotThrow(() => validateWorld(world));
});

test('comparison distinguishes topology and actual completed movement on the same All', () => {
  const before = createWorld('first'), after = cloneWorld(before); connect(after, after.nodes[0].id, after.nodes[1].id); run(after, 30);
  const difference = compareWorlds(before, after);
  assert.equal(difference.sameAtlas, true); assert.equal(difference.added.length, 1); assert.equal(difference.reachableDelta, 1); assert.ok(difference.completedDelta > 0);
  assert.equal(before.totalArrivals, 0);
});

test('historical state cannot be changed through experimental construction tools', () => {
  const world = bare(); world.readonly = true;
  assert.throws(() => connect(world, world.nodes[0].id, world.nodes[1].id), /read-only/);
  assert.throws(() => dispatch(world, world.nodes[0].id, world.nodes[1].id), /read-only/);
  const tick = world.tick; stepWorld(world); assert.equal(world.tick, tick);
});
