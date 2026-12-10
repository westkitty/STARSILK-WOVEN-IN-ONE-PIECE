/** Seeded mutation sweep and a released-history corruption reproduction. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import * as api from '../src/simulation.js';

const ref = '86648b5806e12667ac5f91136f874e3ca3323b93';
const source = execFileSync('git', ['show', `${ref}:src/simulation.js`], { encoding: 'utf8' });
const baseline = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const hash = text => createHash('sha256').update(text).digest('hex');
const report = { schemaVersion: 1, measuredAt: new Date().toISOString(), baselineCommit: ref, baselineSourceSha256: hash(source), candidateSourceSha256: hash(await readFile(new URL('../src/simulation.js', import.meta.url), 'utf8')), mutationRuns: [] };

for (const seed of [73, 879, 4294967295]) {
  const world = api.createWorld('woven', seed);
  let randomState = seed, rejected = 0, accepted = 0;
  const random = () => { randomState ^= randomState << 13; randomState ^= randomState >>> 17; randomState ^= randomState << 5; return randomState >>> 0; };
  const pick = items => items[random() % items.length];
  for (let action = 0; action < 400; action++) {
    const before = JSON.stringify(world), node = pick(world.nodes), other = pick(world.nodes), edge = world.edges.length ? pick(world.edges) : null;
    try {
      switch (random() % 10) {
        case 0: if (world.nodes.length < 32) api.addNode(world, { position: [(random() % 201) - 100, (random() % 81) - 40, (random() % 201) - 100] }); break;
        case 1: api.connect(world, node.id, other.id, { capacity: random() % 8 + 1 }); break;
        case 2: if (edge) api.setEdgeActive(world, edge.id, Boolean(random() % 2)); break;
        case 3: if (edge) api.removeEdge(world, edge.id); break;
        case 4: if (world.vessels.length < 150) api.dispatch(world, node.id, other.id, api.CATEGORIES[random() % api.CATEGORIES.length], { repeat: true, manual: random() % 4 === 0 }); break;
        case 5: api.updateNode(world, node.id, { capacity: random() % 12 + 1, maintenance: Boolean(random() % 2) }); break;
        case 6: api.updateNode(world, node.id, { position: [(random() % 201) - 100, (random() % 81) - 40, (random() % 201) - 100] }); break;
        case 7: api.advanceManual(world, pick(world.vessels).id); break;
        case 8: api.stepWorld(world, (random() % 10 + 1) / 10); break;
        case 9: api.addNode(world, { position: [0, 0, 0], name: '', maintenance: false }); break;
      }
      accepted++;
    } catch {
      rejected++;
      assert.equal(JSON.stringify(world), before, `Rejected edit mutated state: seed ${seed}, action ${action}`);
    }
    api.stepWorld(world);
    assert.doesNotThrow(() => api.validateWorld(world), `API-produced state rejected: seed ${seed}, action ${action}`);
    for (const corridor of world.edges) assert.equal(corridor.occupancy, world.vessels.filter(v => v.edgeId === corridor.id).length);
  }
  report.mutationRuns.push({ seed, actions: 400, accepted, rejectedAtomically: rejected, tick: world.tick, vessels: world.vessels.length, arrivals: world.totalArrivals, stateSha256: hash(JSON.stringify(world)) });
}

function historyBound(sim) {
  const world = sim.createWorld('first', 73); world.vessels = []; world.events = [];
  const [a, b] = world.nodes, c = sim.addNode(world, { position: [0, 0, 50] });
  sim.connect(world, a.id, b.id); const ac = sim.connect(world, a.id, c.id), bc = sim.connect(world, b.id, c.id); sim.stepWorld(world, 6);
  sim.setEdgeActive(world, ac.id, false); const vessel = sim.dispatch(world, a.id, c.id);
  const until = predicate => { for (let i = 0; i < 600; i++) { if (predicate()) return; sim.stepWorld(world); } throw new Error('Bounded history reproduction stalled.'); };
  for (let length = 2; length <= sim.LIMITS.nodes; length++) {
    until(() => vessel.actualRoute.length === length);
    if (length < sim.LIMITS.nodes) { sim.setEdgeActive(world, ac.id, vessel.currentNode === b.id); sim.setEdgeActive(world, bc.id, vessel.currentNode === a.id); }
  }
  until(() => vessel.phase === 'completed' || vessel.waitReason.includes('history limit'));
  let valid = true, error = null; try { sim.validateWorld(world); } catch (e) { valid = false; error = e.message; }
  return { origin: vessel.origin, retainedRouteOrigin: vessel.actualRoute[0], phase: vessel.phase, waitingReason: vessel.waitReason, actualRouteLength: vessel.actualRoute.length, arrivals: world.totalArrivals, valid, error };
}
report.historyBound = { baseline: historyBound(baseline), candidate: historyBound(api) };
assert.equal(report.historyBound.baseline.valid, false);
assert.notEqual(report.historyBound.baseline.origin, report.historyBound.baseline.retainedRouteOrigin);
assert.equal(report.historyBound.candidate.valid, true);
assert.equal(report.historyBound.candidate.arrivals, 0);
assert.equal(report.historyBound.candidate.origin, report.historyBound.candidate.retainedRouteOrigin);
await writeFile(new URL('./simulation-invariants.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
