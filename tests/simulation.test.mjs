import test from 'node:test';
import assert from 'node:assert/strict';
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
