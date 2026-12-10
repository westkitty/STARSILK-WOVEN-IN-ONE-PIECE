/**
 * Authoritative transportation model. Distances, positions, capacity and timing
 * are experimental simulation units; none are asserted Starsilk canon.
 * Presentation reads this state. Only the domain functions below change it.
 */
export const STEP = 0.1;
export const PHASES = Object.freeze(['lock-on', 'launch', 'mag-lock', 'tension', 'transit', 'arrival', 'release', 'retraction', 'reorientation']);
export const CATEGORIES = Object.freeze(['passenger', 'freight', 'research', 'exploration', 'maintenance', 'humanitarian']);
export const DEMOS = Object.freeze([
  { id: 'first', title: 'First Connection', description: 'Two inhabited studies. One waiting vessel. Make the first connection.' },
  { id: 'interchange', title: 'The Great Interchange', description: 'A working hub, branching corridors and the consequences of capacity.' },
  { id: 'thousand', title: 'A Thousand Departures', description: 'One thousand persistent vessels, sharing a bounded operational network.' },
  { id: 'silence', title: 'The Silence Between Stars', description: 'Sparse connections, existing worlds, and journeys that must wait.' },
  { id: 'woven', title: 'Woven in One Piece', description: 'An expansive, editable network of journeys and woven memory.' },
]);
export const LIMITS = Object.freeze({ nodes: 128, edges: 512, vessels: 1000, arrivals: 2400, events: 256, history: 64 });
const ENVIRONMENTS = ['city', 'ocean', 'habitat', 'shipyard', 'agriculture', 'scarred', 'station', 'quiet'];
const DURATIONS = { 'lock-on': 1.1, launch: 1.2, 'mag-lock': 0.8, tension: 1.3, transit: 5, arrival: 1.1, release: 0.7, retraction: 1.1, reorientation: 0.9 };
const COMMITTED_PHASES = new Set(['mag-lock', 'tension', 'transit', 'arrival', 'release', 'retraction', 'reorientation']);
const FINAL_POSITION_PHASES = new Set(['arrival', 'release', 'retraction', 'reorientation', 'completed']);
const routeCaches = new WeakMap();
const entityIndexes = new WeakMap();
const legPlans = new WeakMap();
const clone = value => JSON.parse(JSON.stringify(value));
const finite = (value, label) => { if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`); return value; };
const integer = (value, min, max, label) => { if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`${label} must be an integer from ${min} to ${max}.`); return value; };
const flag = (value, label) => { if (value === undefined) return false; if (typeof value !== 'boolean') throw new Error(`${label} must be on or off.`); return value; };
const idPattern = /^[A-Za-z0-9_-]{1,80}$/;
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const pairKey = (a, b) => [a, b].sort().join('|');
function writable(world) { if (world.readonly) throw new Error('Historical exhibits are read-only. Open an experimental configuration to build.'); }
function entityIndex(world, kind) {
  let indexes = entityIndexes.get(world);
  if (!indexes) { indexes = {}; entityIndexes.set(world, indexes); }
  const items = world[kind];
  let index = indexes[kind];
  if (!index || index.items !== items || index.size !== items.length) {
    index = { items, size: items.length, byId: new Map(items.map(item => [item.id, item])) };
    indexes[kind] = index;
  }
  return index.byId;
}
function nodeById(world, id) { return entityIndex(world, 'nodes').get(id); }
function edgeById(world, id) { return entityIndex(world, 'edges').get(id); }
function vesselById(world, id) { return entityIndex(world, 'vessels').get(id); }
function identity(world, prefix) { return `${prefix}-${String(world.nextId++).padStart(5, '0')}`; }
function changed(world) { world.revision++; routeCaches.delete(world); }
function event(world, type, detail = {}) {
  world.events.push({ id: identity(world, 'event'), type, tick: world.tick, time: world.time, ...detail });
  if (world.events.length > LIMITS.events) world.events.splice(0, world.events.length - LIMITS.events);
}
function rand(world) { let x = world.rngState | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; world.rngState = x >>> 0; return world.rngState / 4294967296; }
function position(value) {
  if (!Array.isArray(value) || value.length !== 3 || value.some(v => !Number.isFinite(v) || Math.abs(v) > 10000)) throw new Error('An anchor requires three finite coordinates within the experimental volume.');
  return value.map(v => Math.round(v * 1000) / 1000);
}
function title(value, fallback) {
  if (value == null) return fallback;
  if (typeof value !== 'string' || value.trim().length < 1 || value.length > 80 || /[\u0000-\u001f]/.test(value)) throw new Error('Names must contain 1–80 printable characters.');
  return value.trim();
}
function atlas() {
  const centers = [[-33, 0, -8], [32, 4, -12], [0, -5, 36]];
  return Array.from({ length: 24 }, (_, i) => {
    const region = i % 3, rank = Math.floor(i / 3), angle = rank * Math.PI / 4 + region * 0.5;
    const radius = 14 + (rank % 3) * 3;
    const c = centers[region];
    return { id: `world-${String(i + 1).padStart(2, '0')}`, anchorId: `anchor-${String(i + 1).padStart(2, '0')}`, name: `Study ${String(i + 1).padStart(2, '0')}`, region: `region-${region + 1}`, environment: ENVIRONMENTS[i % ENVIRONMENTS.length], position: position([c[0] + Math.cos(angle) * radius, c[1] + Math.sin(angle * 1.7) * 8, c[2] + Math.sin(angle) * radius]), provenance: 'experimental' };
  });
}

/** All demonstrations preserve the same reference atlas and its coordinates. */
export function createWorld(demoId = 'woven', seed = 73) {
  if (!DEMOS.some(d => d.id === demoId)) throw new Error(`Unknown demonstration: ${demoId}`);
  integer(seed, 1, 4294967295, 'Seed');
  const world = { schemaVersion: 1, kind: 'experimental', readonly: false, seed, rngState: seed, tick: 0, time: 0, pendingTime: 0, revision: 0, demo: demoId, atlas: atlas(), nodes: [], edges: [], vessels: [], arrivals: [], events: [], nextId: 100, totalArrivals: 0, totalDepartures: 0 };
  const indices = demoId === 'first' ? [0, 1] : demoId === 'silence' ? [0, 1, 2, 9, 10, 17, 20, 23] : Array.from({ length: 24 }, (_, i) => i);
  for (const i of indices) {
    const entry = world.atlas[i];
    world.nodes.push({ id: entry.anchorId, worldId: entry.id, name: entry.name, position: [...entry.position], environment: entry.environment, region: entry.region, status: 'operational', progress: 1, capacity: demoId === 'thousand' ? 48 : i === 0 ? 24 : 6, maintenance: i % 7 === 0, firstArrival: null, arrivals: 0, departures: 0, provenance: 'experimental' });
  }
  const link = (a, b, capacity = 5) => {
    const aid = world.nodes[a]?.id, bid = world.nodes[b]?.id;
    if (!aid || !bid || aid === bid || world.edges.some(e => pairKey(e.a, e.b) === pairKey(aid, bid))) return;
    const e = connect(world, aid, bid, { capacity }); e.status = 'operational'; e.progress = 1;
  };
  if (demoId === 'interchange') {
    for (let i = 1; i < 24; i++) link(0, i, 4);
    for (let i = 1; i < 21; i++) link(i, i + 3, 3);
  } else if (demoId === 'thousand' || demoId === 'woven') {
    for (let i = 0; i < 24; i++) link(i, (i + 3) % 24, demoId === 'thousand' ? 24 : 5);
    for (let i = 0; i < 24; i += 3) { link(i, i + 1, demoId === 'thousand' ? 32 : 6); link(i + 1, i + 2, demoId === 'thousand' ? 24 : 4); }
    link(0, 14, demoId === 'thousand' ? 32 : 8); link(5, 18, demoId === 'thousand' ? 24 : 4);
  } else if (demoId === 'silence') { link(0, 3, 2); link(1, 4, 2); link(4, 6, 1); }
  const count = { first: 1, interchange: 72, thousand: 1000, silence: 12, woven: 96 }[demoId];
  for (let i = 0; i < count; i++) {
    const a = demoId === 'first' ? 0 : Math.floor(rand(world) * world.nodes.length);
    let b = demoId === 'first' ? 1 : Math.floor(rand(world) * (world.nodes.length - 1));
    if (demoId !== 'first' && b >= a) b++;
    dispatch(world, world.nodes[a].id, world.nodes[b].id, CATEGORIES[i % 6], { repeat: true, delay: demoId === 'first' ? 0 : Math.floor(i / 8) * 0.1 });
  }
  world.events = [];
  world.revision++;
  return world;
}

export function addNode(world, options = {}) {
  writable(world);
  if (world.nodes.length >= LIMITS.nodes) throw new Error(`This instrument supports ${LIMITS.nodes} experimental anchors.`);
  const p = position(options.position);
  const capacity = integer(options.capacity ?? 6, 1, 100, 'Anchor capacity');
  const environment = options.environment ?? 'station';
  if (!ENVIRONMENTS.includes(environment)) throw new Error('Unknown environment study.');
  const name = title(options.name, `Study ${world.nodes.length + 1}`);
  const region = title(options.region, 'region-1');
  const maintenance = flag(options.maintenance, 'Maintenance');
  const node = { id: identity(world, 'anchor'), worldId: null, name, position: p, environment, region, status: 'commissioning', progress: 0, capacity, maintenance, firstArrival: null, arrivals: 0, departures: 0, provenance: 'experimental' };
  world.nodes.push(node); changed(world); event(world, 'node-proposed', { nodeId: node.id }); return node;
}

export function updateNode(world, id, patch = {}) {
  writable(world); const node = nodeById(world, id); if (!node) throw new Error('Unknown anchor.');
  const next = {};
  if (patch.name !== undefined) next.name = title(patch.name, node.name);
  if (patch.capacity !== undefined) next.capacity = integer(patch.capacity, 1, 100, 'Anchor capacity');
  if (patch.maintenance !== undefined) { if (typeof patch.maintenance !== 'boolean') throw new Error('Maintenance must be on or off.'); next.maintenance = patch.maintenance; }
  if (patch.position !== undefined) {
    if (world.vessels.some(v => v.edgeId && (v.legOrigin === id || v.nextNode === id))) throw new Error('Wait until committed vessels clear this anchor before moving it.');
    next.position = position(patch.position);
    for (const edge of world.edges) if (edge.a === id || edge.b === id) {
      const other = nodeById(world, edge.a === id ? edge.b : edge.a);
      if (length(next.position, other.position) < 0.01) throw new Error('Connected anchors require distinct positions.');
    }
  }
  Object.assign(node, next); changed(world); event(world, 'node-updated', { nodeId: id }); return node;
}

export function connect(world, aId, bId, options = {}) {
  writable(world);
  if (world.edges.length >= LIMITS.edges) throw new Error('The corridor limit has been reached.');
  const a = nodeById(world, aId), b = nodeById(world, bId);
  if (!a || !b) throw new Error('Both corridor endpoints must reference existing anchors.');
  if (aId === bId) throw new Error('A corridor must connect two different anchors.');
  if (world.edges.some(e => pairKey(e.a, e.b) === pairKey(aId, bId))) throw new Error('These anchors already share a corridor. Restore it or wait for retirement to finish.');
  if (length(a.position, b.position) < 0.01) throw new Error('Distinct anchor positions are required.');
  const capacity = integer(options.capacity ?? 3, 1, 100, 'Corridor capacity');
  const edge = { id: identity(world, 'corridor'), a: aId, b: bId, status: 'commissioning', progress: 0, capacity, occupancy: 0, queue: 0, traversals: 0, provenance: 'experimental' };
  world.edges.push(edge); changed(world); event(world, 'corridor-proposed', { edgeId: edge.id, a: aId, b: bId }); return edge;
}

export function setEdgeActive(world, id, active) {
  writable(world); if (typeof active !== 'boolean') throw new Error('Connection state must be on or off.');
  const edge = edgeById(world, id); if (!edge) throw new Error('Unknown corridor.');
  if (edge.status === 'retiring') throw new Error('A retiring corridor cannot be reopened.');
  edge.status = active ? (edge.progress >= 1 ? 'operational' : 'commissioning') : 'suspended';
  changed(world); event(world, active ? 'corridor-restored' : 'corridor-suspended', { edgeId: id });
  if (!active) abortUncommitted(world, id);
  return edge;
}

function abortUncommitted(world, edgeId, occupancy, anchors) {
  const edge = edgeById(world, edgeId);
  for (const v of world.vessels) if (v.edgeId === edgeId && !v.committed) {
    if (occupancy) occupancy.set(edgeId, Math.max(0, (occupancy.get(edgeId) ?? 0) - 1));
    if (anchors) anchors.set(v.legOrigin, Math.max(0, (anchors.get(v.legOrigin) ?? 0) - 1));
    if (edge) edge.occupancy = Math.max(0, edge.occupancy - 1);
    v.phase = 'waiting'; v.phaseTime = 0; v.phaseProgress = 0; v.edgeId = null; v.nextNode = null; v.waitReason = 'Connection interrupted before magnetic lock'; v.manualPermit = false;
    event(world, 'departure-interrupted', { vesselId: v.id, journeyId: v.journeyId, edgeId });
  }
}

/** Removal closes admissions immediately. Locked vessels retain the physical
 * corridor until release; retirement then removes its graph record. */
export function removeEdge(world, id) {
  writable(world); const edge = edgeById(world, id); if (!edge) throw new Error('Unknown corridor.');
  edge.status = 'retiring'; changed(world); abortUncommitted(world, id);
  if (!world.vessels.some(v => v.edgeId === id)) world.edges.splice(world.edges.indexOf(edge), 1);
  event(world, 'corridor-retiring', { edgeId: id });
}

function graph(world) {
  let cached = routeCaches.get(world);
  if (cached?.revision === world.revision) return cached;
  const nodes = new Map(world.nodes.filter(n => n.status === 'operational').map(n => [n.id, n]));
  const adjacency = new Map([...nodes.keys()].sort().map(id => [id, []]));
  const edgePairs = new Map();
  for (const edge of world.edges) if (edge.status === 'operational' && nodes.has(edge.a) && nodes.has(edge.b)) {
    const cost = 1 + length(nodes.get(edge.a).position, nodes.get(edge.b).position) / 20;
    adjacency.get(edge.a).push({ to: edge.b, edge, cost }); adjacency.get(edge.b).push({ to: edge.a, edge, cost }); edgePairs.set(pairKey(edge.a, edge.b), edge);
  }
  for (const values of adjacency.values()) values.sort((a, b) => a.to.localeCompare(b.to));
  cached = { revision: world.revision, nodes, adjacency, edgePairs, order: [...nodes.keys()].sort(), routes: new Map(), sources: new Map() }; routeCaches.set(world, cached); return cached;
}

function routeFor(g, a, b) {
  if (!g.nodes.has(a) || !g.nodes.has(b)) return [];
  if (a === b) return [a];
  const key = `${a}>${b}`; if (g.routes.has(key)) return g.routes.get(key);
  let previous = g.sources.get(a);
  if (!previous) {
    previous = new Map();
    const distances = new Map([[a, 0]]), pending = new Set(g.order);
    while (pending.size) {
      let current = null, best = Infinity;
      // Preserve the original lexicographic tie rule without sorting every pass.
      for (const id of g.order) if (pending.has(id)) { const d = distances.get(id) ?? Infinity; if (d < best - 1e-9) { current = id; best = d; } }
      if (current === null) break;
      pending.delete(current);
      for (const link of g.adjacency.get(current)) {
        const d = best + link.cost, old = distances.get(link.to) ?? Infinity;
        if (d < old - 1e-9) { distances.set(link.to, d); previous.set(link.to, current); }
      }
    }
    g.sources.set(a, previous);
  }
  const route = [];
  if (previous.has(b)) { let current = b; while (current !== a) { route.push(current); current = previous.get(current); } route.push(a); route.reverse(); }
  g.routes.set(key, route); return route;
}

export function findRoute(world, a, b) {
  return [...routeFor(graph(world), a, b)];
}

function componentGroups(g) {
  if (g.components) return g.components;
  const unseen = new Set(g.order), result = [];
  while (unseen.size) {
    const start = unseen.values().next().value, queue = [start], component = []; unseen.delete(start);
    for (let i = 0; i < queue.length; i++) { const id = queue[i]; component.push(id); for (const { to } of g.adjacency.get(id)) if (unseen.delete(to)) queue.push(to); }
    result.push(component.sort());
  }
  g.components = result;
  return result;
}

export function components(world) {
  return componentGroups(graph(world)).map(group => [...group]);
}

export function dispatch(world, originId, destinationId, category = 'passenger', options = {}) {
  writable(world);
  if (!nodeById(world, originId) || !nodeById(world, destinationId)) throw new Error('A journey requires existing origin and destination anchors.');
  if (originId === destinationId) throw new Error('Choose a destination different from the origin.');
  if (!CATEGORIES.includes(category)) throw new Error('Unknown journey category.');
  if (world.vessels.length >= LIMITS.vessels) throw new Error('The vessel pool is full. Save this configuration or reset a demonstration.');
  const delay = finite(options.delay ?? 0, 'Departure delay'); if (delay < 0 || delay > 3600) throw new Error('Departure delay is out of range.');
  const manual = flag(options.manual, 'Manual operation'), repeat = flag(options.repeat, 'Repeat operation');
  const v = { id: identity(world, 'vessel'), journeyId: identity(world, 'journey'), origin: originId, destination: destinationId, route: findRoute(world, originId, destinationId), actualRoute: [originId], currentNode: originId, nextNode: null, legOrigin: originId, edgeId: null, phase: 'waiting', phaseTime: 0, phaseProgress: 0, committed: false, condition: 'nominal', category, history: [], phaseHistory: [], manual, manualPermit: false, repeat, readyAt: world.time + delay, waitReason: 'Awaiting a valid corridor', completedJourneys: 0, wear: 0, legDuration: 0, units: category === 'passenger' ? 24 : category === 'freight' ? 12 : 6 };
  world.vessels.push(v); event(world, 'journey-requested', { vesselId: v.id, journeyId: v.journeyId, origin: originId, destination: destinationId, category }); return v;
}

export function advanceManual(world, vesselId) {
  writable(world); const v = vesselById(world, vesselId); if (!v) throw new Error('Unknown vessel.');
  v.manual = true; v.manualPermit = true; return v;
}

function enterPhase(world, v, phase) {
  v.phase = phase; v.phaseTime = 0; v.phaseProgress = 0; v.manualPermit = false;
  if (phase === 'mag-lock') v.committed = true;
  v.phaseHistory.push({ phase, tick: world.tick }); if (v.phaseHistory.length > 64) v.phaseHistory.shift();
  event(world, 'transit-phase', { vesselId: v.id, journeyId: v.journeyId, phase, edgeId: v.edgeId });
  if (phase === 'arrival') arrive(world, v);
}

function arrive(world, v) {
  const node = nodeById(world, v.nextNode), edge = edgeById(world, v.edgeId);
  // Arrivals are admitted only from an extant, physically committed leg.
  if (!node || !edge || !v.committed) throw new Error('Arrival rejected: no committed physical corridor.');
  if (v.actualRoute.length >= LIMITS.nodes) throw new Error('Arrival rejected: journey history limit reached.');
  v.currentNode = node.id; v.actualRoute.push(node.id);
  const record = { nodeId: node.id, time: world.time, edgeId: edge.id, journeyId: v.journeyId, category: v.category };
  v.history.push(record); if (v.history.length > LIMITS.history) v.history.shift();
  node.arrivals++; edge.traversals++;
  if (!node.firstArrival) { node.firstArrival = v.journeyId; event(world, 'first-arrival', { nodeId: node.id, vesselId: v.id, journeyId: v.journeyId, category: v.category }); }
  v.wear = Math.min(1, v.wear + 0.015);
  if (node.maintenance) { v.wear = Math.max(0, v.wear - 0.1); v.condition = 'serviced'; } else v.condition = v.wear > 0.65 ? 'maintenance advised' : 'nominal';
  if (node.id === v.destination) {
    const journey = { id: v.journeyId, vesselId: v.id, origin: v.origin, destination: v.destination, route: [...v.actualRoute], time: world.time, category: v.category, units: v.units };
    world.arrivals.push(journey); if (world.arrivals.length > LIMITS.arrivals) world.arrivals.shift();
    world.totalArrivals++; v.completedJourneys++;
    event(world, 'journey-arrived', { vesselId: v.id, journeyId: v.journeyId, nodeId: node.id, category: v.category });
  }
}

function startLeg(world, v, occupancy, anchors) {
  if (world.time + 1e-9 < v.readyAt || (v.manual && !v.manualPermit)) return;
  if (v.actualRoute.length >= LIMITS.nodes) { v.waitReason = 'Journey history limit reached; dispatch a new journey from this anchor'; return; }
  const g = graph(world);
  let plan = legPlans.get(v);
  if (!plan || plan.graph !== g || plan.currentNode !== v.currentNode || plan.destination !== v.destination || plan.actualRoute !== v.actualRoute || plan.actualLength !== v.actualRoute.length) {
    const route = routeFor(g, v.currentNode, v.destination), node = nodeById(world, v.currentNode);
    plan = { graph: g, currentNode: v.currentNode, destination: v.destination, actualRoute: v.actualRoute, actualLength: v.actualRoute.length, route, node, edge: route.length > 1 ? g.edgePairs.get(pairKey(v.currentNode, route[1])) : null, duration: route.length > 1 ? 3.5 + length(node.position, nodeById(world, route[1]).position) / 14 : 0 };
    legPlans.set(v, plan);
    v.route = route.length > 1 ? [...v.actualRoute.slice(0, -1), ...route] : [];
  }
  if (plan.route.length < 2) { v.waitReason = 'No operational route'; return; }
  const next = plan.route[1], { edge, node } = plan;
  if ((occupancy.get(edge.id) ?? 0) >= edge.capacity || (anchors.get(node.id) ?? 0) >= node.capacity) { v.waitReason = 'Queued at operating capacity'; edge.queue++; return; }
  occupancy.set(edge.id, (occupancy.get(edge.id) ?? 0) + 1); anchors.set(node.id, (anchors.get(node.id) ?? 0) + 1);
  v.legOrigin = v.currentNode; v.nextNode = next; v.edgeId = edge.id; v.committed = false; v.waitReason = '';
  v.legDuration = plan.duration;
  node.departures++; world.totalDepartures++; enterPhase(world, v, 'lock-on');
}

function finishLeg(world, v) {
  v.edgeId = null; v.nextNode = null; v.committed = false; v.phaseTime = 0; v.phaseProgress = 0; v.manualPermit = false;
  if (v.currentNode !== v.destination) { v.phase = 'waiting'; v.readyAt = world.time + 0.3; return; }
  v.phase = 'completed'; v.phaseProgress = 1;
  if (v.repeat) {
    const previousOrigin = v.origin;
    v.origin = v.currentNode; v.destination = previousOrigin; v.journeyId = identity(world, 'journey'); v.actualRoute = [v.currentNode]; v.route = findRoute(world, v.origin, v.destination); v.phase = 'waiting'; v.phaseProgress = 0; v.readyAt = world.time + 1.2; v.waitReason = 'Preparing return journey';
  }
}

function fixedStep(world) {
  world.tick++; world.time = Math.round(world.tick * STEP * 10) / 10;
  for (const node of world.nodes) if (node.status === 'commissioning') {
    node.progress = Math.min(1, node.progress + STEP / 2.5);
    if (node.progress > 1 - 1e-9) { node.progress = 1; node.status = 'operational'; changed(world); event(world, 'node-commissioned', { nodeId: node.id }); }
  }
  for (const edge of world.edges) {
    edge.queue = 0;
    if (edge.status === 'commissioning' && nodeById(world, edge.a).status === 'operational' && nodeById(world, edge.b).status === 'operational') {
      edge.progress = Math.min(1, edge.progress + STEP / 3);
      if (edge.progress > 1 - 1e-9) { edge.progress = 1; edge.status = 'operational'; changed(world); event(world, 'corridor-commissioned', { edgeId: edge.id }); }
    }
  }
  const occupancy = new Map(), anchors = new Map();
  for (const v of world.vessels) if (v.edgeId) {
    occupancy.set(v.edgeId, (occupancy.get(v.edgeId) ?? 0) + 1);
    if (!v.committed) anchors.set(v.legOrigin, (anchors.get(v.legOrigin) ?? 0) + 1);
  }
  // Array order is a stable FIFO allocation order and part of the saved state.
  for (const v of world.vessels) {
    if (v.phase === 'completed') continue;
    if (v.phase === 'waiting') { startLeg(world, v, occupancy, anchors); continue; }
    const edge = edgeById(world, v.edgeId);
    if (!edge) throw new Error('A moving vessel references a missing corridor.');
    if (edge.status !== 'operational' && !v.committed) { abortUncommitted(world, edge.id, occupancy, anchors); continue; }
    const duration = v.phase === 'transit' ? v.legDuration : DURATIONS[v.phase];
    v.phaseTime = Math.min(duration, v.phaseTime + STEP); v.phaseProgress = Math.min(1, v.phaseTime / duration);
    if (v.phaseProgress >= 1 - 1e-9 && (!v.manual || v.manualPermit)) {
      const index = PHASES.indexOf(v.phase);
      if (index === PHASES.length - 1) { occupancy.set(edge.id, Math.max(0, (occupancy.get(edge.id) ?? 1) - 1)); finishLeg(world, v); }
      else enterPhase(world, v, PHASES[index + 1]);
    }
  }
  // Admissions, finishes and interruptions update this same reservation table.
  // Reading it once per corridor avoids a complete fleet scan for every edge.
  for (const edge of world.edges) edge.occupancy = occupancy.get(edge.id) ?? 0;
  const retiring = world.edges.filter(e => e.status === 'retiring' && e.occupancy === 0);
  if (retiring.length) { world.edges = world.edges.filter(e => !retiring.includes(e)); changed(world); for (const e of retiring) event(world, 'corridor-removed', { edgeId: e.id }); }
}

/** Advance exclusively in fixed ticks; fractional calls retain their remainder.
 * A bounded catch-up allowance prevents a malformed import/time control freeze. */
export function stepWorld(world, dt = STEP) {
  finite(dt, 'Simulation duration'); if (dt < 0 || dt > 60) throw new Error('Advance between zero and 60 simulation units per call.');
  if (world.readonly || dt === 0) return world;
  const sum = (world.pendingTime ?? 0) + dt;
  const ticks = Math.floor((sum + 1e-9) / STEP);
  world.pendingTime = Math.max(0, Math.round((sum - ticks * STEP) * 1e10) / 1e10);
  for (let i = 0; i < ticks; i++) fixedStep(world);
  return world;
}

export function vesselPosition(world, vessel) {
  const v = typeof vessel === 'string' ? vesselById(world, vessel) : vessel;
  if (!v) return [0, 0, 0];
  const start = nodeById(world, v.legOrigin ?? v.currentNode), current = nodeById(world, v.currentNode), end = nodeById(world, v.nextNode);
  if (!start || !current) return [0, 0, 0];
  if (!end || v.phase === 'waiting' || v.phase === 'completed') return [...current.position];
  if (FINAL_POSITION_PHASES.has(v.phase)) return [...end.position];
  if (v.phase !== 'transit') return [...start.position];
  const t = Math.max(0, Math.min(1, v.phaseProgress));
  return start.position.map((p, i) => p + (end.position[i] - p) * t);
}

export function metrics(world) {
  const g = graph(world);
  if (!g.metrics) {
    const groups = componentGroups(g);
    let operational = 0, commissioning = 0, suspended = 0, reachablePairs = 0, isolated = 0;
    for (const edge of world.edges) { if (edge.status === 'operational') operational++; else if (edge.status === 'commissioning') commissioning++; else suspended++; }
    for (const node of world.nodes) if (node.status === 'commissioning') commissioning++;
    for (const group of groups) { reachablePairs += group.length * (group.length - 1) / 2; if (group.length === 1) isolated++; }
    g.metrics = { operational, commissioning, components: groups.length, reachablePairs, isolated, suspended };
  }
  let waiting = 0, inTransit = 0, queued = 0;
  for (const vessel of world.vessels) { if (vessel.phase === 'waiting') waiting++; if (vessel.edgeId !== null) inTransit++; if (vessel.waitReason === 'Queued at operating capacity') queued++; }
  const { operational, commissioning, components: groups, reachablePairs, isolated, suspended } = g.metrics;
  return { operational, commissioning, waiting, inTransit, completed: world.totalArrivals, components: groups, reachablePairs, anchors: world.nodes.length, vessels: world.vessels.length, queued, isolated, suspended, departures: world.totalDepartures };
}

export function cloneWorld(world) { return clone(world); }

/** Validate every graph and moving-leg reference before replacing live state. */
export function validateWorld(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The save must contain a world object.');
  const json = JSON.stringify(value); if (json.length > 12_000_000) throw new Error('The world exceeds the supported save size.');
  const world = JSON.parse(json);
  const validId = id => typeof id === 'string' && idPattern.test(id);
  const requiredTitle = (value, label) => { if (typeof value !== 'string') throw new Error(`Invalid ${label}.`); return title(value, label); };
  const validTime = time => Number.isFinite(time) && time >= 0 && time <= world.time;
  const unique = (items, label) => {
    const found = new Set();
    for (const item of items) { if (!item || typeof item !== 'object' || Array.isArray(item) || !validId(item.id) || found.has(item.id)) throw new Error(`Invalid or duplicate ${label} identity.`); found.add(item.id); }
    return found;
  };
  const validPath = (path, max) => Array.isArray(path) && path.length <= max && path.every((id, i) => nodeIds.has(id) && (i === 0 || id !== path[i - 1]));
  if (world.schemaVersion !== 1 || world.kind !== 'experimental' || world.readonly !== false || !DEMOS.some(d => d.id === world.demo)) throw new Error('Unsupported world schema or authority.');
  integer(world.seed, 1, 4294967295, 'Seed'); integer(world.rngState, 0, 4294967295, 'Random state'); integer(world.tick, 0, 1000000000, 'Tick'); integer(world.revision, 0, 1000000000, 'Revision'); integer(world.nextId, 1, Number.MAX_SAFE_INTEGER - 100000, 'Identity counter');
  finite(world.time, 'Time'); if (world.time < 0 || Math.abs(world.time - world.tick * STEP) > 0.0001) throw new Error('Saved time and tick disagree.');
  world.pendingTime ??= 0; finite(world.pendingTime, 'Pending time'); if (world.pendingTime < 0 || world.pendingTime >= STEP) throw new Error('Invalid pending time.');
  for (const [name, limit] of Object.entries({ nodes: LIMITS.nodes, edges: LIMITS.edges, vessels: LIMITS.vessels, arrivals: LIMITS.arrivals, events: LIMITS.events })) if (!Array.isArray(world[name]) || world[name].length > limit) throw new Error(`Invalid or oversized ${name} collection.`);
  if (!Array.isArray(world.atlas) || world.atlas.length > 128) throw new Error('Invalid reference atlas.');
  const atlasIds = unique(world.atlas, 'atlas'), atlasAnchors = new Set();
  for (const entry of world.atlas) {
    position(entry.position); requiredTitle(entry.name, 'atlas name'); requiredTitle(entry.region, 'atlas region');
    if (!validId(entry.anchorId) || atlasAnchors.has(entry.anchorId) || !ENVIRONMENTS.includes(entry.environment)) throw new Error('Invalid reference atlas entry.');
    atlasAnchors.add(entry.anchorId); entry.provenance = 'experimental';
  }
  const nodeIds = unique(world.nodes, 'anchor'), edgeIds = unique(world.edges, 'corridor'), vesselIds = unique(world.vessels, 'vessel'); unique(world.arrivals, 'arrival'); unique(world.events, 'event');
  const pairs = new Map();
  let departures = 0, nodeArrivals = 0, completedJourneys = 0;
  for (const node of world.nodes) {
    position(node.position); requiredTitle(node.name, 'anchor name'); requiredTitle(node.region, 'anchor region'); integer(node.capacity, 1, 100, 'Anchor capacity');
    if ((node.worldId !== null && !atlasIds.has(node.worldId)) || !ENVIRONMENTS.includes(node.environment) || !['commissioning', 'operational'].includes(node.status) || typeof node.maintenance !== 'boolean') throw new Error('Invalid anchor state.');
    if (!Number.isFinite(node.progress) || node.progress < 0 || node.progress > 1 || (node.status === 'operational' && node.progress !== 1) || (node.status === 'commissioning' && node.progress === 1)) throw new Error('Invalid anchor commissioning state.');
    integer(node.arrivals, 0, Number.MAX_SAFE_INTEGER, 'Anchor arrivals'); nodeArrivals += node.arrivals; integer(node.departures, 0, Number.MAX_SAFE_INTEGER, 'Anchor departures'); departures += node.departures;
    if (node.arrivals === 0 ? node.firstArrival !== null : !validId(node.firstArrival)) throw new Error('Invalid first arrival record.');
    node.provenance = 'experimental';
  }
  for (const edge of world.edges) {
    if (!nodeIds.has(edge.a) || !nodeIds.has(edge.b) || edge.a === edge.b || pairs.has(pairKey(edge.a, edge.b))) throw new Error('Invalid corridor endpoints.'); pairs.set(pairKey(edge.a, edge.b), edge);
    const a = nodeById(world, edge.a), b = nodeById(world, edge.b);
    if (length(a.position, b.position) < 0.01) throw new Error('Connected anchors require distinct positions.');
    integer(edge.capacity, 1, 100, 'Corridor capacity'); integer(edge.traversals, 0, Number.MAX_SAFE_INTEGER, 'Corridor traversals');
    if (!['commissioning', 'operational', 'suspended', 'retiring'].includes(edge.status) || !Number.isFinite(edge.progress) || edge.progress < 0 || edge.progress > 1 || (edge.status === 'operational' && (edge.progress !== 1 || a.status !== 'operational' || b.status !== 'operational')) || (edge.status === 'commissioning' && edge.progress === 1)) throw new Error('Invalid corridor state.');
    edge.occupancy = 0; edge.queue = 0; edge.provenance = 'experimental';
  }
  const journeyOwners = new Map(), retainedNodeArrivals = new Map(), phaseSet = new Set(PHASES);
  for (const v of world.vessels) {
    if (!validId(v.journeyId) || journeyOwners.has(v.journeyId)) throw new Error('Invalid or duplicate active journey identity.');
    journeyOwners.set(v.journeyId, v.id);
    if (!nodeIds.has(v.origin) || !nodeIds.has(v.destination) || v.origin === v.destination || !nodeIds.has(v.currentNode) || !nodeIds.has(v.legOrigin) || (!phaseSet.has(v.phase) && v.phase !== 'waiting' && v.phase !== 'completed') || !CATEGORIES.includes(v.category)) throw new Error('Invalid vessel identity, destination or phase.');
    if (!validPath(v.actualRoute, LIMITS.nodes) || v.actualRoute.length < 1 || v.actualRoute[0] !== v.origin || v.actualRoute.at(-1) !== v.currentNode) throw new Error('Invalid actual journey route.');
    if (!validPath(v.route, LIMITS.nodes * 2 - 1) || (v.route.length && (v.route[0] !== v.origin || v.route.at(-1) !== v.destination || v.actualRoute.some((id, i) => v.route[i] !== id)))) throw new Error('Invalid planned journey route.');
    if (!Array.isArray(v.history) || v.history.length > LIMITS.history || !Array.isArray(v.phaseHistory) || v.phaseHistory.length > 64) throw new Error('Invalid vessel history.');
    let lastTime = -1, lastTick = -1, lastPhase = null;
    for (const h of v.history) {
      if (!h || !nodeIds.has(h.nodeId) || !validTime(h.time) || h.time <= lastTime || !validId(h.journeyId) || !validId(h.edgeId) || !CATEGORIES.includes(h.category)) throw new Error('Invalid arrival history.');
      retainedNodeArrivals.set(h.nodeId, (retainedNodeArrivals.get(h.nodeId) ?? 0) + 1);
      lastTime = h.time;
    }
    for (const h of v.phaseHistory) {
      if (!h || !phaseSet.has(h.phase) || !Number.isSafeInteger(h.tick) || h.tick < 0 || h.tick > world.tick || h.tick <= lastTick) throw new Error('Invalid transit phase history.');
      if (lastPhase && h.phase !== PHASES[(PHASES.indexOf(lastPhase) + 1) % PHASES.length] && !(h.phase === 'lock-on' && ['lock-on', 'launch'].includes(lastPhase))) throw new Error('Invalid transit phase sequence.');
      lastTick = h.tick; lastPhase = h.phase;
    }
    if (v.phaseHistory.length > 0 && v.phaseHistory.length < 64 && v.phaseHistory[0].phase !== 'lock-on') throw new Error('Incomplete transit phase sequence.');
    if (v.actualRoute.length > 1) { const h = v.history.at(-1); if (!h || h.nodeId !== v.currentNode || h.journeyId !== v.journeyId) throw new Error('Actual route has no matching arrival history.'); }
    for (const key of ['phaseTime', 'phaseProgress', 'readyAt', 'wear', 'legDuration']) finite(v[key], `Vessel ${key}`);
    if (v.phaseTime < 0 || v.phaseProgress < 0 || v.phaseProgress > 1 || v.readyAt < 0 || v.readyAt > world.time + 3600 + 1e-9 || v.wear < 0 || v.wear > 1 || v.legDuration < 0 || v.legDuration > 3000) throw new Error('Invalid vessel progress.');
    for (const key of ['manual', 'manualPermit', 'repeat', 'committed']) if (typeof v[key] !== 'boolean') throw new Error('Invalid vessel operation mode.');
    integer(v.completedJourneys, 0, Number.MAX_SAFE_INTEGER, 'Completed journeys'); completedJourneys += v.completedJourneys; integer(v.units, 1, 10000, 'Carried units');
    requiredTitle(v.condition, 'vessel condition'); if (typeof v.waitReason !== 'string' || v.waitReason.length > 160) throw new Error('Invalid waiting reason.');
    if (phaseSet.has(v.phase)) {
      const edge = edgeById(world, v.edgeId), arrived = FINAL_POSITION_PHASES.has(v.phase);
      if (!edge || !nodeIds.has(v.nextNode) || pairKey(v.legOrigin, v.nextNode) !== pairKey(edge.a, edge.b)) throw new Error('A moving vessel has no valid physical corridor.');
      if (COMMITTED_PHASES.has(v.phase) !== v.committed || (edge.status !== 'operational' && !v.committed) || edge.progress !== 1) throw new Error('Invalid corridor commitment.');
      if (arrived ? v.currentNode !== v.nextNode : v.currentNode !== v.legOrigin) throw new Error('Vessel position disagrees with its transit phase.');
      if (!arrived && (v.actualRoute.length >= LIMITS.nodes || (v.route.length && v.route[v.actualRoute.length] !== v.nextNode))) throw new Error('Invalid next leg in journey route.');
      const expectedDuration = 3.5 + length(nodeById(world, v.legOrigin).position, nodeById(world, v.nextNode).position) / 14;
      const duration = v.phase === 'transit' ? v.legDuration : DURATIONS[v.phase];
      if (v.legDuration <= 0 || Math.abs(v.legDuration - expectedDuration) > 1e-8 || v.phaseTime > duration + 1e-9 || Math.abs(v.phaseProgress - v.phaseTime / duration) > 1e-8 || v.phaseHistory.at(-1)?.phase !== v.phase || Math.abs(v.phaseTime - Math.min(duration, (world.tick - lastTick) * STEP)) > 1e-8) throw new Error('Inconsistent transit progress or duration.');
      if (arrived) { const h = v.history.at(-1); if (!h || h.nodeId !== v.currentNode || h.journeyId !== v.journeyId || h.edgeId !== v.edgeId) throw new Error('Arrived phase has no matching physical arrival record.'); }
      edge.occupancy++;
    } else {
      if (v.edgeId !== null || v.nextNode !== null || v.committed) throw new Error('A stationary vessel retains a corridor reservation.');
      if (v.phaseTime !== 0 || v.phaseProgress !== (v.phase === 'completed' ? 1 : 0) || (v.phase === 'completed' ? v.currentNode !== v.destination : v.currentNode === v.destination)) throw new Error('Invalid stationary journey state.');
      if (v.phase === 'completed' && (v.completedJourneys === 0 || lastPhase !== 'reorientation')) throw new Error('Completed phase has no completed physical journey.');
    }
  }
  for (const edge of world.edges) if (edge.occupancy > edge.capacity) throw new Error('Corridor reservations exceed its capacity.');
  const arrivalCounts = new Map();
  for (const a of world.arrivals) {
    if (!vesselIds.has(a.vesselId) || !nodeIds.has(a.origin) || !nodeIds.has(a.destination) || a.origin === a.destination || !CATEGORIES.includes(a.category) || !validPath(a.route, LIMITS.nodes) || a.route.length < 2 || a.route[0] !== a.origin || a.route.at(-1) !== a.destination || !validTime(a.time)) throw new Error('Invalid completed journey record.');
    integer(a.units, 1, 10000, 'Arrival units');
    const owner = journeyOwners.get(a.id), v = vesselById(world, a.vesselId);
    if (a.category !== v.category || a.units !== v.units || (owner && (owner !== a.vesselId || v.currentNode !== v.destination || (v.phase !== 'completed' && !FINAL_POSITION_PHASES.has(v.phase)) || a.origin !== v.origin || a.destination !== v.destination || JSON.stringify(a.route) !== JSON.stringify(v.actualRoute)))) throw new Error('Completed arrival disagrees with its journey identity.');
    arrivalCounts.set(v.id, (arrivalCounts.get(v.id) ?? 0) + 1);
  }
  for (const v of world.vessels) if ((arrivalCounts.get(v.id) ?? 0) > v.completedJourneys) throw new Error('Recorded arrivals exceed the vessel journey count.');
  let eventTick = -1;
  for (const e of world.events) {
    if (typeof e.type !== 'string' || !e.type.length || e.type.length > 80 || !Number.isSafeInteger(e.tick) || e.tick < 0 || e.tick < eventTick || e.tick > world.tick || !validTime(e.time) || Math.abs(e.time - e.tick * STEP) > 1e-7) throw new Error('Invalid event record.');
    eventTick = e.tick;
  }
  integer(world.totalArrivals, world.arrivals.length, Number.MAX_SAFE_INTEGER, 'Total arrivals'); integer(world.totalDepartures, 0, Number.MAX_SAFE_INTEGER, 'Total departures');
  if (world.totalArrivals !== completedJourneys || world.totalDepartures !== departures || nodeArrivals < completedJourneys || nodeArrivals > departures) throw new Error('Cumulative movement counters disagree.');
  for (const node of world.nodes) if ((retainedNodeArrivals.get(node.id) ?? 0) > node.arrivals) throw new Error('Recorded node arrivals exceed its movement count.');
  // The next allocation must never collide with a retained generated identity.
  const allocated = [...nodeIds, ...edgeIds, ...vesselIds, ...journeyOwners.keys(), ...world.arrivals.map(a => a.id), ...world.events.map(e => e.id), ...world.nodes.map(n => n.firstArrival), ...world.vessels.flatMap(v => v.history.map(h => h.journeyId))].filter(id => typeof id === 'string' && /-\d{5,}$/.test(id)).map(id => Number(id.split('-').at(-1)));
  if (allocated.some(id => id >= world.nextId)) throw new Error('Identity counter would collide with an existing entity.');
  // A disruption may invalidate an intended future path while the reserved leg
  // remains real. Rebuild only that stale plan; never rewrite the traveled prefix.
  for (const v of world.vessels) if (v.route.length) {
    const traveling = phaseSet.has(v.phase) && !FINAL_POSITION_PHASES.has(v.phase);
    const stale = v.route.slice(v.actualRoute.length - 1, -1).some((id, i) => {
      const next = v.route[v.actualRoute.length + i], edge = pairs.get(pairKey(id, next));
      return !edge || (edge.status !== 'operational' && !(traveling && i === 0 && v.committed && edge.id === v.edgeId));
    });
    if (stale) {
      const future = findRoute(world, traveling ? v.nextNode : v.currentNode, v.destination);
      v.route = future.length ? [...(traveling ? v.actualRoute : v.actualRoute.slice(0, -1)), ...future] : [];
    }
  }
  return world;
}

export function compareWorlds(a, b) {
  const before = metrics(a), after = metrics(b);
  const aPairs = new Set(a.edges.filter(e => e.status === 'operational').map(e => pairKey(e.a, e.b))), bPairs = new Set(b.edges.filter(e => e.status === 'operational').map(e => pairKey(e.a, e.b)));
  const added = [...bPairs].filter(k => !aPairs.has(k)), removed = [...aPairs].filter(k => !bPairs.has(k));
  const sameAtlas = JSON.stringify(a.atlas) === JSON.stringify(b.atlas);
  return { before, after, added, removed, unchanged: [...aPairs].filter(k => bPairs.has(k)), sameAtlas, reachableDelta: after.reachablePairs - before.reachablePairs, completedDelta: after.completed - before.completed, difference: Object.fromEntries(Object.keys(before).map(key => [key, after[key] - before[key]])) };
}
