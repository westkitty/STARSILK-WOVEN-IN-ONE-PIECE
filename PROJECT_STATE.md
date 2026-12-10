# Project state

| Item | Value |
| --- | --- |
| Project | STARSILK — Woven in One Piece · Across the All |
| Repository | [westkitty/STARSILK-WOVEN-IN-ONE-PIECE](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE) |
| Publication branch | main |
| Release version | 0.1.1 |
| Sweep baseline | 86648b5806e12667ac5f91136f874e3ca3323b93 |
| State | PUBLISHED_AND_VERIFIED |
| Application checkpoint | f7efaae220f3a7aeec875e3300e6dd59cb737d65 |
| Live site | https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/ |
| Current objective | Comprehensive bug sweep, repairs, twenty performance/asset improvements and verified Pages publication. |
| Domain validation | 85 passing JavaScript checks: 27 simulation, 31 textile, 15 storage, five audio, seven rendering resources. |
| Build validation | Seven Python checks, one optional local Ruby/Psych skip; clean lockfile installation with scripts disabled. |
| Browser | All 22 general scenarios covered (15 broad + seven final closeout); UI 17/17, capacity 10/10, null-art import 3/3 and final captures 3/3. Exact snapshot scopes retained; public artifact and hosted fallback roundtrip verified. |
| Dependency audit | Zero reported known vulnerabilities in the recorded npm audit. |
| Updated | 2026-12-09 · America/Detroit |

## Implemented

The seven principal environments retain one authoritative transportation model linked to real journeys and manufactured textiles. Five editable demonstrations include 1,000 actual vessels. The implementation continues to distinguish experiment from canon and procedural art from literal Starsilk.

The current sweep implements exactly P01–P20 in the [detailed report](docs/BUG_SWEEP_2026-12-09.md): simulation indexing/routing/occupancy; textile generation, lookup and incremental drawing; efficient validation and save listing; retained UI, autosave and detached history; lazy procedural assets, static instancing, visibility-gated rendering, cloth budgets and minified verified production files.

Repaired boundaries include malformed imports, actual route provenance, atomic edits, crossing/source identity, live omissions, IndexedDB transaction completion, collection capacity, native keyboard interaction, Undo, audio initialization and instance-buffer disposal. The new database metadata index preserves existing schema-1 records. No public packet fields or simulation exports were added for caches.

## Measured evidence

The final simulation comparison against the exact baseline completes the 1,000-vessel/1,200-tick workload 4.27× faster with an identical output hash. Representative incremental browser drawing takes 67.6% less time; 1,347 exact pixel comparisons pass. A one-hour CPU simulation produces 95,132 arrivals, validates its 10,786,540-byte world and resumes identically after reload. This is not a one-hour wall-clock browser run.

The [evidence index](EVIDENCE.md), [sweep reports](docs/evidence/sweep-2026-12-09/), [simulation benchmark](benchmarks/simulation-performance.json), [textile/storage browser report](tests/benchmarks/textile-storage-browser-results.json) and [asset benchmark](benchmarks/renderer-assets.json) retain the exact scope and source hashes. History measurements count serialization code units, not measured heap reductions. Texture and submission counts do not establish GPU FPS.

## Published release

Application checkpoint `f7efaae220f3a7aeec875e3300e6dd59cb737d65` was published to main after exact local/remote tree comparison and an expected-head-guarded, non-force update. [Validation 48471370886](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48471370886) and [Pages 48471370855](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48471370855) succeeded, including actual deployment. CI passed all 85 JavaScript and eight Python checks.

Public build.json identifies version 0.1.1 and that exact application commit. All 18 application assets plus both diagnostic files matched the local build byte-for-byte. The hosted controls completed a new connection → actual arrival → manufactured textile → exhibition → same vessel roundtrip. The cloud browser disables WebGL; local software-WebGL2 tests and inspected captures provide rendering proof. [Release evidence](docs/evidence/sweep-2026-12-09/release-verification.json).

This state record is a later evidence-only checkpoint; it does not alter runtime or build inputs. Any subsequent Pages publication must read back its own final build identity. Earlier release evidence remains intact and is explicitly historical.

## Practical limits and continuation

The atlas and environments are bounded procedural compositions; observation frames are staged and cloth drape is analytic. Physical iOS, Android, Brave, Safari and Firefox runs, human listening quality, hardware GPU performance and an hour-long browser wall-clock session remain unverified. The aggregate 50 MiB packet bound can be reached before twelve artworks. Capacity errors preserve the last good durable checkpoints and are reported to the user.

Read the operational state, project bible and latest evidence before continuing. Preserve the current source pins, strict identity/chronology validation, atomic capacity/history boundaries and instance-aware disposal. Do not recreate already verified systems or treat an earlier browser run as evidence of a changed runtime.
