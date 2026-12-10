/** Reproducible CPU comparison, never a renderer/FPS benchmark. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { cpus, platform, arch } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const [key, ...rest] = arg.replace(/^--/, '').split('=');
  return [key, rest.join('=')];
}));
const baselineRef = args.ref || '86648b5806e12667ac5f91136f874e3ca3323b93';
const baselineSource = args.baseline ? await readFile(resolve(args.baseline), 'utf8') : execFileSync('git', ['show', `${baselineRef}:src/simulation.js`], { cwd: root, encoding: 'utf8' });
const candidateSource = await readFile(resolve(root, 'src/simulation.js'), 'utf8');
const hash = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const importSource = text => import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
const baseline = await importSource(baselineSource);
const candidate = await importSource(candidateSource);
const samples = Number(args.samples || 5);
assert.ok(Number.isInteger(samples) && samples >= 1 && samples <= 15);
const clone = value => JSON.parse(JSON.stringify(value));
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function scaledWorld(api, nodeCount, vesselCount) {
  const world = api.createWorld('first', 73);
  world.vessels = []; world.events = [];
  for (let i = 2; i < nodeCount; i++) {
    const angle = i * 2.399963229728653;
    api.addNode(world, { name: `Study ${String(i + 1).padStart(2, '0')}`, position: [Math.cos(angle) * (40 + i), i % 11, Math.sin(angle) * (40 + i)], capacity: 100 });
  }
  for (const node of world.nodes) api.updateNode(world, node.id, { capacity: 100 });
  for (const stride of [1, 3, 7, 13]) for (let i = 0; i < nodeCount; i++) api.connect(world, world.nodes[i].id, world.nodes[(i + stride) % nodeCount].id, { capacity: 24 });
  api.stepWorld(world, 6);
  for (let i = 0; i < vesselCount; i++) api.dispatch(world, world.nodes[i % nodeCount].id, world.nodes[(i * 17 + 1) % nodeCount === i % nodeCount ? (i + 1) % nodeCount : (i * 17 + 1) % nodeCount].id, api.CATEGORIES[i % api.CATEGORIES.length], { repeat: true });
  return world;
}

const workloads = {
  traffic: {
    improvements: ['P01', 'P02', 'P03', 'P04'], description: '1,000 persistent vessels, 1,200 fixed ticks', operations: 1200,
    prepare: api => api.createWorld('thousand', 73),
    run(api, world) { for (let i = 0; i < this.operations; i++) api.stepWorld(world); return world; },
  },
  positions: {
    improvements: ['P02'], description: '100,000 vessel-position reads across 128 anchors', operations: 100000,
    prepare: api => scaledWorld(api, 128, 1000),
    run(api, world) { let sum = 0; for (let i = 0; i < this.operations; i++) { const p = api.vesselPosition(world, world.vessels[i % world.vessels.length]); sum += p[0] + p[1] * 2 + p[2] * 3; } return sum; },
  },
  routes: {
    improvements: ['P03'], description: 'All ordered routes across a 64-anchor, 256-corridor graph', operations: 4032,
    prepare: api => scaledWorld(api, 64, 0),
    run(api, world) { const routes = []; for (const a of world.nodes) for (const b of world.nodes) if (a !== b) routes.push(api.findRoute(world, a.id, b.id)); return routes; },
  },
  queue: {
    improvements: ['P01', 'P02', 'P04'], description: '1,000 vessels competing for one capacity-1 corridor, 300 ticks', operations: 300,
    prepare(api) { const world = api.createWorld('first', 73); world.vessels = []; world.events = []; api.connect(world, world.nodes[0].id, world.nodes[1].id, { capacity: 1 }); api.stepWorld(world, 6); for (let i = 0; i < 1000; i++) api.dispatch(world, world.nodes[0].id, world.nodes[1].id, 'passenger', { repeat: true }); return world; },
    run(api, world) { for (let i = 0; i < this.operations; i++) api.stepWorld(world); return world; },
  },
  metrics: {
    improvements: ['P05'], description: '10,000 metrics reads over a running 1,000-vessel world', operations: 10000,
    prepare(api) { const world = api.createWorld('thousand', 73); api.stepWorld(world, 6); return world; },
    run(api, world) { let checksum = 0; let last; for (let i = 0; i < this.operations; i++) { last = api.metrics(world); checksum += last.waiting + last.inTransit * 3 + last.reachablePairs * 7; } return { checksum, last }; },
  },
};

const report = { schemaVersion: 1, measuredAt: new Date().toISOString(), runtime: { node: process.version, platform: platform(), arch: arch(), cpu: cpus()[0]?.model }, baseline: { ref: args.baseline ? null : baselineRef, sourceSha256: hash(baselineSource) }, candidate: { sourceSha256: hash(candidateSource) }, method: 'One untimed full-workload warmup per implementation. Five samples by default, alternating execution order. Fixture construction, cloning and SHA-256 are outside timing. Every measured result must match the baseline result. CPU wall time only; no renderer or FPS claim.', samples, scenarios: [] };
for (const [name, workload] of Object.entries(workloads)) {
  if (args.workload && args.workload !== name) continue;
  const fixture = workload.prepare(baseline);
  const expected = hash(workload.run(baseline, clone(fixture)));
  assert.equal(hash(workload.run(candidate, clone(fixture))), expected, `${name}: candidate warmup output diverged`);
  const times = { baseline: [], candidate: [] };
  for (let sample = 0; sample < samples; sample++) {
    const order = sample % 2 ? [['candidate', candidate], ['baseline', baseline]] : [['baseline', baseline], ['candidate', candidate]];
    for (const [label, api] of order) {
      const world = clone(fixture), start = performance.now();
      const result = workload.run(api, world), elapsed = performance.now() - start;
      assert.equal(hash(result), expected, `${name}: ${label} output diverged at sample ${sample}`);
      times[label].push(elapsed);
    }
  }
  const before = median(times.baseline), after = median(times.candidate);
  const result = { name, description: workload.description, improvements: workload.improvements, seed: fixture.seed, nodes: fixture.nodes.length, corridors: fixture.edges.length, vessels: fixture.vessels.length, operations: workload.operations, baselineMs: times.baseline, candidateMs: times.candidate, baselineMedianMs: before, candidateMedianMs: after, speedup: before / after, reductionPercent: (1 - after / before) * 100, identicalOutputSha256: expected };
  report.scenarios.push(result);
  process.stdout.write(`${name}: ${before.toFixed(3)} ms → ${after.toFixed(3)} ms (${result.speedup.toFixed(2)}×); outputs identical\n`);
}
assert.ok(report.scenarios.length, 'No matching benchmark workload.');
if (args.output) { const destination = resolve(args.output); await mkdir(dirname(destination), { recursive: true }); await writeFile(destination, JSON.stringify(report, null, 2) + '\n'); }
