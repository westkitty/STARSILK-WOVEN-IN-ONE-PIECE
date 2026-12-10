import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { SCENARIOS, runScenario } from '../tests/fixtures/simulation-scenarios.mjs';

const ref = '86648b5806e12667ac5f91136f874e3ca3323b93';
const source = execFileSync('git', ['show', `${ref}:src/simulation.js`], { encoding: 'utf8' });
const api = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const hash = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const report = { schemaVersion: 1, baselineCommit: ref, sourceSha256: hash(source), description: 'Twenty released-state oracles: all five demos, four seeds, 480 ticks, live suspension/restoration/retirement/reconnection, capacity changes and commissioning.', cases: SCENARIOS.map(scenario => {
  const world = runScenario(api, scenario);
  return { ...scenario, sha256: hash(world), arrivals: world.totalArrivals, departures: world.totalDepartures };
}) };
if (!process.argv.includes('--write-fixture')) throw new Error('Use --write-fixture only when deliberately recording the named released baseline.');
await writeFile(new URL('../tests/fixtures/simulation-baseline-states.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(`Recorded ${report.cases.length} baseline scenarios from ${ref}.`);
