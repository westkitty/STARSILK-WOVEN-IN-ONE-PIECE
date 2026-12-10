# Evidence

This record distinguishes domain execution, actual browser behavior, publication and physical-device performance. Source presence alone is not verification.

## Current sweep · release 0.1.1 · 2026-12-09 America/Detroit

The detailed [bug sweep and twenty improvements](docs/BUG_SWEEP_2026-12-09.md) supersede the original release's current-code claims while preserving its historical evidence below. The sweep starts from exact clean local/remote baseline `86648b5806e12667ac5f91136f874e3ca3323b93` and keeps a frozen source checkout and built artifact for comparisons.

The domain suite contains **85 passing tests**: 27 simulation, 31 textile, 15 storage, five audio and seven rendering-resource checks. Seven Python checks pass; the optional local Ruby/Psych check is skipped. The lockfile installs with lifecycle scripts disabled. [Sweep evidence](docs/evidence/sweep-2026-12-09/) contains the current validation records; final browser/source-hash reports and the release readback are added after their respective runs complete. Each browser run identifies its own build.

Measured final simulation workloads improve by **4.27×** for 1,200 traffic ticks, **10.20×** for 100,000 position reads, **48.02×** for 4,032 routes, **10.67×** for a capacity queue and **4.93×** for 10,000 metrics reads. All comparison output hashes match. [Exact samples](benchmarks/simulation-performance.json) and the [isolated change ledger](benchmarks/simulation-ledger.json) distinguish final combined results from per-change measurements.

The textile/storage comparisons establish **57.3% less generation time**, **99.84% less journey-lookup time**, **67.6% less browser manufacturing-redraw time**, **45.6% less packet-validation time** and **99.35% less save-list time** on their recorded workloads. All eight structures and six materials pass **1,347 exact pixel comparisons**. [CPU evidence](tests/benchmarks/textile-storage-results.json) and [browser/IndexedDB evidence](tests/benchmarks/textile-storage-browser-results.json) retain source hashes and scope. The separate [complete migration check](tests/benchmarks/storage-migration-results.json) verifies unchanged raw hashes and byte counts for all fourteen stored records, not only a sampled save.

The resource sweep found an instance-buffer leak that the earlier geometry-only counters had missed. Explicit instance disposal now keeps warmed live-buffer samples bounded. Final UI probes demonstrate zero redraw work for an unchanged or hidden preview, no whole-panel rebuild on crossing selection, skipped unchanged checkpoints and about 70% less direct textile serialization volume in the eight-edit history workload. Both comparison runs include one background autosave. A dirty checkpoint rotation followed by two unchanged requests produces two puts rather than six. Serialization counts UTF-16 code units, not measured heap allocation or elapsed-time improvement; the earlier targeted 90% result is superseded by this cleaner final comparison.

A **simulated one-hour** 1,000-vessel run completes 95,132 arrivals and produces a 10,786,540-byte valid world. Reload and another 120 ticks produce identical state. This is CPU simulation, not one hour of browser wall time. [Endurance evidence](benchmarks/simulation-endurance.json). A valid 43,531,962-byte session rejects a 54,413,613-byte proposed installation before mutation; named save and recovery points survive. [Capacity evidence](tests/benchmarks/exhibition-capacity-results.json).

The artifact/asset benchmark records exact payload totals and compatible procedural mesh reductions in [renderer-assets.json](benchmarks/renderer-assets.json). Application payload decreases from **2,427,389 to 1,043,177 bytes (57.0%)**; the gzip estimate decreases from **508,361 to 291,928 bytes (42.6%)**. Those totals exclude the two diagnostic JSON files. Gzip values are estimates; scene submissions and texture sizes are not hardware FPS measurements. Dynamic canvas caching adds bounded auxiliary pixel storage, documented in the sweep report. The current release identity and Actions/public verification are recorded in [PROJECT_STATE.md](PROJECT_STATE.md).

The current browser evidence covers all **22 distinct general scenarios** across an interrupted broad snapshot (15 observed passes) and the final-patch closeout (seven remaining scenarios plus one setup, eight passes). Focused UI **17/17** and capacity **10/10** use the broad snapshot; null-art import **3/3** and final captures **3/3** use the final patch. Only app.js differs between those runtime snapshots. Four final native captures were individually inspected. Zero console/page/asset errors were recorded in the final closeout and focused runs; the interrupted partial run does not retain its complete session accumulators. The [sweep evidence index](docs/evidence/sweep-2026-12-09/README.md) identifies the retained pre-fix failures and async-harness timing correction separately.

## Verified sweep publication

Application checkpoint **f7efaae220f3a7aeec875e3300e6dd59cb737d65** is published. [Validation 48471370886](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48471370886) and [Pages 48471370855](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48471370855) succeeded. CI passed **85/85 JavaScript and 8/8 Python checks**; the optional parser skipped locally ran successfully there. All **20 public files** (18 application assets and two diagnostic JSON files) match the local build byte-for-byte.

The hosted controls created a connection, produced a real arrival, captured and installed the textile for **journey-00117 / vessel-00100**, then returned to that same vessel. WebGL is explicitly disabled in the cloud browser, so this establishes hosted fallback behavior; local WebGL2 reports/captures establish rendering. [Complete publication evidence](docs/evidence/sweep-2026-12-09/release-verification.json). This evidence-only checkpoint changes no runtime files; its later deployed branch-head identity must be read back separately.

## Historical initial-release evidence

The following sections describe the original application checkpoint and its own run snapshots. They are retained for continuity rather than relabeled as tests of 0.1.1.

## Admitted baseline · 2026-12-09 America/Detroit

Exact public target: `westkitty/STARSILK-WOVEN-IN-ONE-PIECE`, default branch `main`. The clean isolated checkout and remote matched starting commit `2f47ecd04b2fdf553ed50cabcac65de2df8a44c5`. The current commission explicitly authorizes implementation, staging, commits, push and Pages deployment for this repository. Canon repositories and private reference originals remained read-only.

## Executed validation

| Check | Observed result |
| --- | --- |
| JavaScript domain suite | **55 passed**, zero failures: 19 simulation, 22 textile, 11 persistence and three audio-contract tests. |
| Python application/build checks | **Seven passed**, one optional Ruby/Psych YAML-parser check skipped locally. |
| Independent YAML parse | Both workflow files also parsed successfully with the installed PyYAML parser. |
| Complete static build | **Passed**; all local runtime imports, copied source hashes, pinned Three.js files and build identity were checked. |
| Full Chromium regression | **22 passed**, zero failures, on its recorded built-source snapshot. |
| Final source and visual followups | **Zero unresolved findings**; exact snapshots and resolved harness observations retained in the consolidated report. |
| Browser errors and requests | Zero console errors, page exceptions or failed assets in the recorded runs. |
| Privacy check | 37 private reference identifiers scanned against public candidate files; no matches. No private original image is shipped. |

Raw execution: [validation output](docs/evidence/validation.txt). Full browser evidence, exact SHA-256 source hashes, inputs, observations and screenshot hashes: [browser-qa.json](docs/evidence/browser-qa.json). The final built files were independently compared with the latest visual-run hashes before release preparation.

### What the browser actually exercised

The built application ran beneath `/STARSILK-WOVEN-IN-ONE-PIECE/` in Chromium **158.0.8127.0**, with real WebGL2. Desktop viewport: 1440 × 1000. Touch viewport: 390 × 844. This was software rendering in the included Linux environment.

The full suite used actual controls to commission a corridor, observe every Hookshot phase, record a real arrival, manufacture a 6,144-crossing textile, install it, select a woven crossing and return to the same vessel. A disconnected negative control recorded no arrival. It also exercised all five demonstrations, all five observation scales, all five vessel cameras, the complete presentation, read-only historical exhibits, audio unlock and independent buses, IndexedDB save/load and real reload, keyboard controls, reduced motion, touch drag/pinch and repeated environment navigation.

The final focused checks established:

- A saved textile restores its captured journey and operational source when a reset has reused the same vessel ID. Undo returns to the disconnected configuration; a rejected edit preserves Redo.
- A ground crossing cannot fabricate a journey or replace the network.
- A distant selected crossing changes the actual displayed thread neighborhood. Three-dimensional picking resolves the global cell, and the close-up renders in **two draw calls**.
- Manufacturing updates existing resources instead of rebuilding the cloth and thread geometry every tick.
- PNG and JSON downloads contain actual produced artwork and the complete session; the JSON was reimported through the UI.
- Presentation at the 1,000-vessel cap reuses an eligible actual vessel, tracks its exact journey, and cancels safely.
- The actual architectural carrier moves first; unfolding begins only after transport. The newest of two installed works is centered and unobscured.

The full suite predates the late repairs. The report retains its hashes, a focused final-source run and a latest visual run separately; it does not pretend they tested identical builds. Two focused-run observations were resolved by the latest run: a screenshot timeout under simultaneous software-rendered browsers, and a sparse carrier sample that missed its intermediate interval. The latest run recorded the physical carrier positions from -18.4 through intermediate positions to zero, with reveal remaining zero during transport and increasing afterward. There are no unresolved browser failures.

## Bounded state and performance observations

[Simulation benchmark](docs/evidence/simulation-benchmark.json): 1,000 actual vessels, 1,200 fixed ticks / 120 simulated seconds, **1,770.25 ms total CPU execution**, averaging **1.48 ms per tick** in that run. It produced 2,686 completed journeys, retained 2,400 arrival records, and serialized to 3,737,059 bytes. This measures CPU simulation; it is not a browser frame-rate result.

Three final representative scene cycles held at **108 geometries, four textures and 18 programs**. Twelve active-manufacturing samples held at 59 geometries, three textures and 15 programs while produced crossings increased from zero to 1,134. These are observed bounded counts for the tested configurations, not an assertion about every possible save.

The earlier full suite reported capped simulation deltas as frame samples. Final rendering records uncapped RAF intervals. Those mixed-interaction samples include software rendering, synchronous simulation advances and browser-test contention; they must not be converted into a physical-device FPS promise. Physical iOS, Android, Brave, Safari and Firefox execution remains untested. Web Audio state was verified, but no human listening assessment is claimed.

Automatic quality begins low on narrow screens and medium on desktop. A sustained median above 28 ms in its bounded sample reduces medium to low; manual presets override adaptation. The browser observed Auto reducing the effective tier to low.

## Source and canon verification

Public source hierarchy: [docs/REFERENCES.md](docs/REFERENCES.md).

- Dossier revision: `a3f6a32dd86da46054d6dbd6334a6408e7398e84`.
- Map precedent revision: `6705374c0c3b8dd66514827265dafb94643b9819`.

Private production reviews and actual reference pixels were inspected outside this public repository. No technical review was treated as human canon approval or redistribution permission. The runtime uses newly authored procedural geometry. Public canon, explicit commission constraints and visual-reference influence remain distinguishable. No canonical source repository, original reference asset or sharing permission was modified.

The historical Syrin exhibit cannot manufacture an operational solution. The Siege Wall is an appropriate missing-sky observation; Blood Rings are rigid vitrified remains. Routine Hookshot travel, stellar extraction and the ordinary artistic textile remain distinct.

## Release and hosted verification

**Verified application checkpoint:** `fb0ce500d8adce48a420acdf2daf2cf524c1e2da` on `main`.

- [Validation run 48455914150](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48455914150): **success**.
- [Pages run 48455914116](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48455914116): **success**, including complete artifact upload, Pages configuration and deployment.
- [Public experience](https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/) and [build identity](https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/build.json): opened successfully; the observed build commit matched the application checkpoint.
- All **17 deployed application files** were downloaded and compared by SHA-256 with the tested local build; every file matched. Exact hashes and observations are retained in [release-verification.json](docs/evidence/release-verification.json).
- Actual hosted controls commissioned the first connection, produced a real passenger arrival, captured `journey-00101` from `vessel-00100`, manufactured and installed the textile, then returned through that woven relationship to the same vessel.

The hosted cloud browser explicitly reports WebGL as disabled. It displayed the designed graphics fallback and completed the interaction path through semantic controls. Its expected WebGL context errors are recorded separately from the successful local WebGL2 tests; no hosted 3D screenshot or hosted GPU-performance claim is made. The public runtime files are byte-identical to the locally rendered and visually inspected build.

This release record is committed after the application checkpoint without changing runtime code. Its later documentation commit triggers another normal Pages deployment; live `build.json` remains the authoritative current deployment identity.

The starter's original [Pages run 48449204541](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48449204541) failed with a site lookup 404. The new release's successful configuration and deployment supersede that historical blocker. No additional account sign-in or Pages permission change was needed for this release.

## Practical limits

The atlas and local scenes are bounded procedural compositions. Observation uses staged coordinate frames instead of a continuous physically scaled universe. Textile drape is analytic; actual interlacing and manufacture are explicit persistent data. Transportation models capacity, routing, journeys and local activity rather than an entire society. Twelve save slots, up to twelve installed works within the aggregate byte limit, bounded histories and explicit import limits are deliberate constraints. Physical-device rendering, human listening quality and a one-hour browser wall-clock endurance session remain unverified. The later sweep's simulated-hour result is recorded above. Hosted control execution and local rendered execution retain their separate evidence scopes.
