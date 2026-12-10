# Operational state — Woven in One Piece

## Admitted target and authorization

- Exact target: westkitty/STARSILK-WOVEN-IN-ONE-PIECE, public, default/publication branch main.
- Current sweep starts from clean local/remote commit 86648b5806e12667ac5f91136f874e3ca3323b93. A detached source checkout and built artifact preserve the baseline comparison.
- The user explicitly requests a detailed bug sweep, corrections, twenty implemented performance/asset improvements, staging, commits, push and Pages. No additional publication permission is required for that ordinary branch update.
- Primary workflow remains Three.js Project Engineer. Authorization preflight and comparative scout recon support this continuation.
- Canon repositories, source pins and private reference originals remain read-only. No private originals or identifiers belong in the public repository or artifact. No force push, unrelated repository changes or sharing changes are authorized.

## Implementation contract

Vanilla ES modules, pinned Three.js 0.187.0, local static vendor files and development-only esbuild 0.28.2. No runtime CDN, remote private-reference fetch, framework, telemetry, paid service or backend. WebGL2 is the primary renderer; semantic controls remain when graphics are unavailable.

One authoritative serializable simulation uses fixed 0.1-second steps. Rendering reads state and never fabricates arrivals. Journey identity links graph, vessel and crossing. Coordinates, populations, capacities and timings are experimental. Caches are private derived state, not serialized schema changes.

One application animation lifecycle and one renderer own resource lifetime. Scene assets are lazy, compatible static siblings are instanced, hidden views skip derived work and dynamic cloth quality is bounded. Instance attributes, geometry, material and textures each have explicit cleanup. Graphics loss suspends execution; restoration resets the clock and preserves the prior pause intent.

Packet schema 1 remains current. IndexedDB version 2 adds metadata indexing without rewriting packet records. Reads complete with their transactions, writes abort atomically, and last good checkpoints survive failed admission/writes. New draft/installation admission respects the 50 MiB aggregate bound as well as the twelve-work count. Undo stores detached versioned art snapshots and restores defensive copies.

## Current verification state

PUBLISHED_AND_VERIFIED application release 0.1.1. The domain suite has 85 passing checks: 27 simulation, 31 textile, 15 persistence, five audio and seven rendering-resource tests. Seven Python application/build checks pass; optional Ruby/Psych parsing is skipped locally. The lockfile installs with scripts disabled. Recorded npm audit reports zero known vulnerabilities.

The [sweep report](docs/BUG_SWEEP_2026-12-09.md) owns the exact twenty-item ledger and defect details. Simulation performance comparisons retain identical outputs, twenty released-state parity fixtures and 1,200 seeded mutation actions. Textile drawing has 1,347 exact pixel comparisons; IndexedDB migration preserves twelve records and both checkpoints. Browser general, focused, capacity and capture reports each retain their own built-source hashes.

All 22 distinct browser integration scenarios are covered: 15 observed passes on the broad snapshot and the remaining seven on the final patch; that closeout also passes one setup. Focused UI 17/17 and capacity 10/10 use the broad snapshot. Null-art import 3/3, final captures 3/3 and domain/build checks use the final patch. Four final captures were individually inspected. Only app.js differs between those runtime snapshots. Application checkpoint f7efaae220f3a7aeec875e3300e6dd59cb737d65 has matching successful validation and Pages runs and exact public 20-file readback. CI passed all eight Python checks, including the parser skipped locally. Hosted fallback controls completed the new journey-to-textile-to-same-vessel roundtrip. Do not relabel a previous snapshot's successful run as proof of a later changed build. Original release history is retained in EVIDENCE.md and the additive Bible ledger.

## Subsequent release procedure

1. Preserve the completed exact-source checks, final screenshots and per-snapshot evidence.
2. Verify repository, branch, remote head, intended diff and absence of private reference data.
3. Stage intended files and create the release commit. Reproduce/compare the exact tree if the authenticated Git object API is required; use an expected-head-guarded ordinary branch update.
4. Observe successful validation and Pages runs for that exact commit.
5. Read public build.json and every deployed application file back; verify commit and hashes against the tested build.
6. Exercise representative hosted controls, keeping a disabled-WebGL fallback run distinct from local WebGL2 proof.
7. Append actual release evidence, publish the documentation checkpoint if needed, and verify that final public SHA too.

The Pages configuration action remains in the deploy job after complete artifact validation and upload. The old starter site-lookup 404 is historical; the initial application deployment already resolved it. Push, upload or build success alone is not deployment proof.

The completed application publication is recorded in docs/evidence/sweep-2026-12-09/release-verification.json: validation run 48471370886, Pages run 48471370855, exact tree a89703b28a61b8d5ec3626634e9dfdf43a589541. This later evidence checkpoint changes no runtime/build input. The release engineer must verify its own final public build identity after publishing it.

## Evidence and limitations

The relevant current record is docs/evidence/sweep-2026-12-09 plus benchmarks/ and tests/benchmarks/. The [main evidence index](EVIDENCE.md) separates the original release and current sweep. Record host timings and work counts precisely: no hardware FPS, heap-memory reduction or network transfer measurement should be inferred from CPU timings, string lengths, renderable counts or gzip estimates.

The simulated one-hour, 1,000-vessel run is a CPU test, not an hour of browser wall time. Physical-device rendering, listening quality, actual disk exhaustion and an hour-long browser session remain unverified. Incremental canvas caches intentionally add bounded auxiliary pixel storage; full export/static gallery rendering avoids those caches.
