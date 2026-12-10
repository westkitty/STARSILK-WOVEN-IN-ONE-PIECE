# STARSILK — Woven in One Piece · Project Bible

## Purpose and governing commission

**Across the All · Stinky Weasel Productions**

This experience makes a reversible causal relationship playable:

1. An experimental infrastructure connection admits a valid route.
2. A persistent vessel actually travels that route and records arrival.
3. A textile manufactures a source-linked artistic record.
4. That record can lead back to the original journey and network.

The observatory, foundry, loom, exhibition and their mechanics are experience-design inventions. No puzzle, prescribed solution or progression gate is permitted. Scale and beauty do not excuse fabricated simulation outcomes.

## Baseline and authorized target

- Repository: <https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE>.
- Verified starting commit: `2f47ecd04b2fdf553ed50cabcac65de2df8a44c5`.
- Default and authorized publication branch at admission: `main`.
- Expected Pages destination: <https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/>.
- Current author commission explicitly authorizes implementation, staging, commits, push and Pages updates for this target.
- No force-push, unrelated repository mutation, canon-source mutation, private-original publication or sharing changes are authorized.

Reverify the target and head before each publication. Preserve unrelated user changes. A changed remote or repository identity is a stop condition for mutation.

## Source hierarchy and canon boundaries

The current author commission governs the delivered experience. The pinned public Dossier supplies authored prose authority; machine-enforced invariants are only a subset. The existing Map supplies precedent with explicit cartographic limits. Reference collection completion and QA receipts do not constitute human approval.

See [docs/REFERENCES.md](docs/REFERENCES.md) for exact public source paths and pins. Public code separates public canon, author-commission constraints and privately inspected visual-reference influence. No private identifier belongs in this Bible or the build.

Protected distinctions:

- Hookshot is anchored, connection-dependent infrastructure. A temporary physical line is not an abstract mapped corridor.
- Starsilk is the literal underlying substrate. Routine transportation never extracts it from stars; extraction causes immediate collapse.
- The ordinary manufactured textile is artistic representation, not Starsilk manipulation.
- The Siege Wall appears as appropriate missing sky, not a fence, net or decorative grid.
- Blood Rings are rigid vitrified atrocity remains, not ornamental halos.
- Tiger's heliocide and the later Starbinding remain separate events.
- Syrin biological inerting is concentration-dependent. Historical Hookshot isolation is not an upgrade puzzle. Conventional starship access remains a distinct concept.
- All simulation coordinates, operating capacities, timings, populations, vessels, arrangements and routes are experimental.
- No Dexter, unrelated universe, new canonical protagonist, invented historical campaign or factual claim inferred from an unapproved illustration.

## Architecture decisions

Vanilla ES modules preserve the starter's JavaScript lane. Three.js is pinned at 0.187.0 and served as local production assets. No additional UI framework, runtime CDN, paid service, backend or telemetry is required.

| Owner | Responsibility |
| --- | --- |
| `app.js` | Sole animation lifecycle, domain command routing, DOM state, undo/redo orchestration and presentation state. |
| `src/simulation.js` | Serializable graph, infrastructure lifecycle, deterministic routing, capacity, vessel phases and arrival history. |
| `src/textile.js` | Persistent crossing plan, manufactured crossing flags, mapping modes and motif provenance. |
| `src/renderer.js` | Renderer, staged camera frames, input-to-selection, derived scene state and resource disposal. |
| `src/render-resources.js` | Instance-aware resource disposal, protected static batching, quality budgets and tested picking/layout helpers. |
| `src/environments.js` | Original procedural observatory, anchors, vessels, worlds, loom and exhibition geometry. |
| `src/canon.js` | Read-only public exhibit/reference data and source distinctions. |
| `src/storage.js` | Validated session admission, atomic IndexedDB storage and explicit volatile fallback. |
| `src/audio.js` | Gesture-unlocked original synthesis, independent buses, phase cues and bounded voice cleanup. |
| `scripts/build.mjs` | Explicit complete production allowlist and build identity. |

The simulation uses fixed 0.1-unit steps. Rendering reads it; it cannot create arrival history. A capped rendering catch-up policy protects responsiveness. Spatial scales are bounded staged frames, not a single literal astronomical coordinate system. Persistent groups and shared geometry bound resources; replacement owns disposal.

## Network and transit contract

Five demonstrations share one original celestial atlas. First Connection begins with two nodes, no corridor and a waiting vessel. No arrival can occur before valid operational connectivity.

Each vessel retains a persistent identity. Each completed journey has its own identity and actual route. Six categories are passenger, freight, research, exploration, maintenance and humanitarian.

The nine transit phases are lock-on, launch, mag-lock, tension, transit, arrival, release, retraction and reorientation. Manual mode pauses at phase boundaries; time controls never bypass route validity.

New departures cannot use closed infrastructure. An uncommitted departure is canceled when its corridor becomes unavailable. A magnetically committed leg may complete using retained suspended/retiring infrastructure. Removed infrastructure remains only until committed traffic releases it, and admits no new traffic. Tests exercise these distinctions.

Graph crossings do not create interchanges. An interchange requires actual shared node identity. Route tie breaking is deterministic.

## Textile and artistic provenance

Six material responses: spun linen, brushed wool, ordinary silk, copper filament, glass fiber and carbon fiber. Eight structural drafts: plain, twill, five-shaft satin, basket, warp rib, herringbone, double-cloth study and jacquard study.

The default grid contains 64 × 96 = 6,144 crossings. Bounds are 128 columns and 192 rows. Each crossing records its over/under relation and actual manufactured flag. Shuttle direction alternates across rows. Bare warp exists ahead of production; the renderer must not present a completed texture mask as manufacturing.

Five mapping modes:

- Topology: source nodes and edges.
- Traffic: actual recorded arrivals only.
- Regional: selected experimental regions and their relationships.
- Comparative: changed network relationships against another saved configuration.
- Free: authored pattern without implied transport.

Each artwork retains an independent network snapshot and source motifs. A journey motif carries arrival and vessel IDs. Cell edits change the weave, never the network. Dense captures are bounded and disclose omitted motif count. `complete: true` in the Canvas renderer is explicitly a draft preview and must not be represented as manufactured output.

Optional living capture is an explicit opt-in to `appendTrafficJourneys`. Only newly recorded actual arrivals can be appended. It protects all made crossings and existing motif-bearing cells, uses unused ground bands, then extends to at most 192 rows. Exact previously captured arrival records survive live-history eviction. `source.liveFull` and the omitted count expose capacity exhaustion. The artwork identity remains stable; render caches must observe revision and row-count changes. Ordinary captures are unchanged unless this operation is enabled.

## Persistence

Session schema version 1 contains world, current art, collection and allowlisted preferences. Every import validates before changing the active session. Unsupported versions fail rather than guessing a migration.

The local database is `starsilk-woven-v1`; named sessions and two rotating autosave checkpoints share a snapshots store. Database version 2 adds a metadata key index without changing schema-1 packet values. Twelve named slots and up to twelve artworks within a 50 MiB aggregate packet are supported. Large captured worlds can reach the byte bound before the work-count bound. An invalid current checkpoint may recover the independently validated previous checkpoint. Failed reads/writes must surface; read requests resolve only after their transaction completes. The memory adapter is explicitly volatile and never described as a durable save.

JSON export is the portable record. A failed import must leave both current state and last good recovery data intact.

## Sound and interaction

No audio begins before user unlock. Music, ambience and effects are independent; silence remains available. The original synthesizer uses one context, a small set of shared ambient/music oscillators and bounded transient phase cues. At most16 total voices are active, with explicit disconnect/stop ownership. The archive suppresses transit cues and fades its beds.

Semantic DOM instruments accompany visual picking. Preserve visible focus, keyboard operation, touch targets, reduced-motion alternatives, pause/step, reset camera and confirmation of destructive local-save actions.

## Validation commands

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
python3 -m unittest discover -s tests -v
npm run build
python3 -m http.server --bind 127.0.0.1 --directory dist-pages 8000
```

The aggregate command is `npm run validate`. Domain tests, build checks, browser observation, complete user path and actual-device measurements are separate proof states. Reference [EVIDENCE.md](EVIDENCE.md) before making any claim.

## Build and deployment contract

The build includes all source modules, the local Three.js runtime and matching controls, notices, `build.json` and `asset-manifest.json`. Development-only esbuild 0.28.2 minifies modules/CSS while retaining relative module paths; the manifest records source/output hashes and sizes. The artifact excludes private references, provenance, development dependencies, Git metadata and execution logs. All runtime paths are relative.

CI uses Node.js 24 and installs the pinned lockfile with scripts disabled. Only the configured default branch passes the Pages deployment gate. The released commit, matching Actions run, live `build.json` and public interactive check are required evidence. Push success alone is insufficient.

## Limitations and continuation

The atlas, environments and staged travel frames are bounded authored approximations. They do not establish full astrophysical geography, population behavior or a canon-approved industrial design. Distant traffic uses identity-preserving signals; the selected vessel has articulated geometry. Textile folds are analytic drape approximations rather than full cloth physics. The historical archive preserves source constraints, not a playable reenactment of atrocities. No target-device frame rate is claimed without measurement.

To continue:

1. Read this Bible, operational state, feature matrix and latest evidence.
2. Verify repository identity, branch, head and the actual current files.
3. Resume the earliest incomplete acceptance path; keep the shared domain state authoritative.
4. Add a focused regression only for a concrete protected behavior.
5. Record measured outcomes and preserve unknowns.
6. After authorized release, verify the exact deployed commit and live user path.

## Additive ledger

### 2026-12-09 · Foundation and domain proof

The clean template baseline was admitted. Source access and private visual review established the canon boundaries and procedural-only art policy. The deterministic graph/vessel, textile, persistence and audio modules were implemented.

At this checkpoint, `npm test` ran 48 tests with zero failures or skips. The integrated CPU fixture proved the disconnected negative control, a commissioned connection, real arrival, 6,144 manufactured crossings and preserved identity after reload. Browser rendering, audible output, actual IndexedDB and hosted deployment remained unverified. No release SHA or live-deployment claim was invented.

Future work should append a dated evidence-backed ledger entry; preserve this original checkpoint.

### 2026-12-09 · Complete artifact packaging

The Pages and validation workflows now install the pinned runtime with Node.js 24 and invoke the project validation/build path. The old four-file staging command is removed. The built artifact includes all local modules, Three.js core/module files, matching OrbitControls, notices and build identity. Seven Python shell/module/packaging checks passed; the optional Ruby/Psych syntax check was skipped because that parser was unavailable. Browser, hosted deployment and actual-device claims remain separate pending evidence.

### 2026-12-09 · Living traffic and release-candidate status

Five focused live-weaving tests were added and the full JavaScript suite now passes 53 tests: 18 simulation, 21 textile, 11 persistence and three audio. The new opt-in capture grows from real arrival records without rewriting made crossings, remains bounded, and reloads with its earlier source records intact.

Initial Chromium 158 / WebGL2 desktop observation exercised the real causal path and IndexedDB. A consolidated browser QA pass is active; its final report must be read before broadening proof states. The old missing-browser-executable limitation is no longer the active blocker.

The original starter Pages run 48449204541 failed at configure-pages with a site lookup 404 and skipped deployment. Pages Actions configuration requires an administrative capability absent from the current authenticated code-write path; the workflow token cannot enable the site. No release commit, successful application deployment or verified live build is recorded at this checkpoint. The release engineer owns the next evidence entry.

### 2026-12-09 · Initial browser findings and publication separation

The initial software-WebGL2 Chromium 158 report records 17 passed scenarios and one failed save/restore harness assertion, which selected the first anchor rather than the actual selected destination. The harness was corrected and a final run is active; that assertion does not establish an application restore defect. Separately, an application audit found a cross-reset vessel identity-lineage collision in artwork return. Its repair and focused regression remain pending. Do not mark all browser paths verified before the final current-build readback.

Automatic quality now starts low on narrow screens and reduces desktop medium to low after a qualifying sustained frame-time sample; manual settings override it. This is an adaptive policy, not a frame-rate guarantee. GPU resource counts were stable in the initial warmed navigation sample, but later changed builds still need their own readback.

Pages configuration checking moved into the deploy job. Build validation and artifact upload can now produce a recoverable candidate even when the repository still lacks enabled Pages configuration. This preserves the publication gate and does not claim the site is live.

### 2026-12-09 · Verified release candidate

All 55 JavaScript tests pass: 19 simulation, 22 textile, 11 persistence and three audio. The new regressions prove atomic anchor metadata validation and executable source restoration after more than 2,700 actual arrivals. Seven Python checks and the complete build pass; both YAML files were additionally parsed with PyYAML.

The completed Chromium158/WebGL2 full suite passed 22 scenarios. Focused source repairs and latest visual readbacks leave zero unresolved failures. Each run retains its own exact runtime hashes in `docs/evidence/browser-qa.json`; the latest build matches the final visual snapshot. Real exports, IndexedDB reload, touch, all phases/cameras/demonstrations, full-pool presentation, identity collision recovery, Undo/Redo preservation and source-linked crossings were exercised.

Close thread inspection now uses two instanced batches and shows the selected global cell neighborhood. The carrier physically translates before unfolding; the newest work is centrally mounted. Three representative final scene cycles retained identical GPU resource counts. The CPU-only 1,000-vessel benchmark averaged1.48ms per fixed tick in this environment; no physical-device frame rate is implied.

The application is validated for publication. The release engineer must still record the actual pushed SHA, matching Actions outcome and public build identity, or the exact provider/configuration blocker. The earlier starter failure is not evidence of the new release outcome.

### 2026-12-09 · Published and publicly verified

Application checkpoint `fb0ce500d8adce48a420acdf2daf2cf524c1e2da` was published to the verified `main` after exact local/remote tree comparison and an expected-head-guarded, non-force update. Validation run 48455914150 and Pages run 48455914116 both succeeded, including Pages configuration and actual deployment. The historical starter configuration failure is superseded.

The public build identity matched this application commit. All 17 hosted application files matched the tested local artifact by SHA-256. The public controls commissioned a corridor, produced the first passenger arrival, captured `journey-00101` from `vessel-00100`, manufactured and installed its textile, and returned to that same vessel. The cloud browser explicitly disables WebGL; it exercised the designed semantic fallback. Local WebGL2 tests and inspected screenshots remain the source of rendered-scene evidence. These scopes must not be merged into an unobserved hosted GPU claim.

Exact release observations and deployed-file hashes are in `docs/evidence/release-verification.json`. This ledger entry is a later documentation-only checkpoint. Future deployments must verify their own final SHA through public `build.json`.

### 2026-12-09 · Repository sweep and twenty improvements

The author explicitly requested a thorough repository bug sweep, fixes, twenty performance/asset improvements and another stage/commit/push/Pages cycle. Clean local and remote baseline `86648b5806e12667ac5f91136f874e3ca3323b93` was verified before changes. A detached source checkout and built artifact preserve the released comparison. The primary Three.js Project Engineer workflow continues; authorization preflight and a lightweight primary-source recon supported this phase.

The [complete sweep report](docs/BUG_SWEEP_2026-12-09.md) records exactly P01–P20. Fixes protect phase/route chronology, actual departure provenance, atomic edits, source/crossing identities, honest live omissions, IndexedDB transaction completion, aggregate packet capacity, keyboard/native controls, history, audio initialization and GPU lifecycle. Normal simulated output remains identical across the comparison fixtures. A vessel that reaches 128 actual visited anchors waits without discarding its origin or fabricating arrival.

The domain suite now contains 85 passing checks: 27 simulation, 31 textile, 15 storage, five audio and seven render-resource tests. The one-hour CPU simulation completes 95,132 arrivals with 1,000 vessels, validates its 10,786,540-byte world and resumes identically after reload. It is not a one-hour browser wall-clock claim. Textile raster verification passes 1,347 exact comparisons across eight structures and six materials. IndexedDB v1→v2 preserves twelve named records and both recovery points unchanged.

Combined simulation benchmarks show 4.27× faster traffic stepping on the recorded workload, with identical hashes. Representative browser manufacture drawing takes 67.6% less time. These measurements, production payload counts, before/after UI work probes, source hashes and remaining limits are retained in the sweep evidence rather than generalized into hardware FPS claims. Incremental canvas caches add bounded auxiliary pixel storage, a deliberate documented tradeoff.

The candidate uses release 0.1.1. Publication must append the actual checkpoint, matching Actions success and public file/build verification; local success alone does not complete that boundary. Previous release and source/canon ledgers remain intact. No private references, canonical sources or unrelated repositories were changed.

### 2026-12-09 · Sweep release published and verified

Release 0.1.1 application checkpoint `f7efaae220f3a7aeec875e3300e6dd59cb737d65` was published to main with exact local/remote tree `a89703b28a61b8d5ec3626634e9dfdf43a589541`, a guarded expected-head update and no force push. Validation run 48471370886 and Pages run 48471370855 succeeded, including actual deployment. CI passed 85 JavaScript and eight Python checks.

All 20 public files match the local final-source build byte-for-byte. The hosted fallback controls commissioned a connection, recorded an actual arrival, manufactured and installed the textile for journey-00117 / vessel-00100, and returned to that same vessel. Cloud graphics are explicitly disabled; local WebGL2 tests and inspected native captures retain the rendering proof. The two scopes are not conflated.

All 22 distinct general browser scenarios are covered across 15 observed broad-snapshot passes and seven final-patch closeout passes. The closeout also passes one setup. Focused UI 17/17 and capacity 10/10 belong to the broad snapshot; final null-art import 3/3 and captures 3/3 belong to the final patch. Exact hashes and retained pre-fix failures are indexed in the sweep evidence. Complete publication observations are in `docs/evidence/sweep-2026-12-09/release-verification.json`.

This ledger entry is an evidence-only checkpoint. Runtime and build inputs remain identical to the verified application release; the final documentation deployment must read back its own build identity after publication.
