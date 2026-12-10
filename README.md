# STARSILK — Woven in One Piece

**Across the All · Stinky Weasel Productions**

Construct a connection. Follow the journey it makes possible. Manufacture a textile that remembers it.

Woven in One Piece is an experimental browser instrument linking a transportation graph, persistent vessel journeys and procedural woven artwork. Its observatory, anchor foundry, travel scenes, archive, loom and exhibition read the same underlying state. The artistic textile is ordinary manufactured cloth. It is **not literal Starsilk**.

[Open the experience](https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/) · [Repository](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE) · [Evidence](EVIDENCE.md) · [Feature status](FEATURE_MATRIX.md)

**Current status:** published and verified. The application checkpoint `fb0ce500d8adce48a420acdf2daf2cf524c1e2da` passed both GitHub workflows, and the public build identity matched it. All 17 deployed application files matched the tested build byte for byte. The hosted controls completed the connection → arrival → textile → exhibition → same vessel path. All 55 JavaScript tests, seven local Python checks and the complete build pass; the full WebGL2 suite passed 22 scenarios, with subsequent focused findings resolved. See [evidence and release state](EVIDENCE.md) for the exact proof scopes, including the hosted cloud browser's disabled WebGL.

## Begin with one connection

Choose **Begin with one connection** in the observatory. Two experimental inhabited studies already exist; a vessel waits between them. Establish a corridor in the foundry, let its commissioning complete, then follow the vessel through acquisition, launch, magnetic lock, tension, transit, arrival, release, retraction and reorientation.

Capture the resulting arrival in **Traffic weaving**. Its woven motif retains both the recorded journey identity and the persistent vessel identity. Selecting a motif can return to its source. An unconnected network records no fictional arrival.

Optional live traffic capture adds newly completed journeys to unused crossings and can extend the draft to 192 rows. It preserves manufactured crossings and existing motif identities. Ordinary captures remain fixed unless that option is enabled.

The creative tools have no puzzle or progression gates. Five editable demonstrations provide different starting arrangements:

| Demonstration | Purpose |
| --- | --- |
| First Connection | A disconnected control and the first real arrival. |
| The Great Interchange | Shared hubs, alternate routes, capacity and queues. |
| A Thousand Departures | One thousand persistent vessel entities using bounded simulation and instanced distant rendering. |
| The Silence Between Stars | Existing worlds, sparse routes and journeys that must wait. |
| Woven in One Piece | The combined network, journey, loom and exhibition workflow. |

## Instruments

- **Observatory / The All:** inspect, orbit and approach the astronomical instrument and schematic network.
- **Foundry:** create anchors, connect them, adjust capacity, provide maintenance and suspend or restore routes.
- **Network / Journey:** inspect six traffic categories, follow real vessel state, adjust simulation time and operate optional manual phase advancement.
- **Archive of Absence:** read source-grounded historical exhibits. The historical Syrin anomaly cannot be repaired with an invented upgrade.
- **Loom / Exhibition:** select six materials, eight interlacing drafts and five mapping modes; manufacture crossings, inspect threads, edit a draft, retain source snapshots and export artwork.

Use mouse or touch to orbit and approach; semantic instrument controls provide a keyboard route to selection and editing. Sound starts only after an explicit gesture. Music, ambience and effects have separate controls.

Automatic quality starts at low detail on narrow screens and can reduce desktop detail when sustained frame times exceed its threshold. Manual quality choices override that adaptation. This is a rendering policy, not a guaranteed frame rate.

## Run locally

Node.js 24 and Python 3 are used by the project checks. Install the one pinned runtime dependency and build the complete static application:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run validate
python3 -m http.server --bind 127.0.0.1 --directory dist-pages 8000
```

Open <http://127.0.0.1:8000/>. Serve the **built directory**, not the source root: the build places the pinned Three.js modules and their license in a local vendor directory. There is no runtime CDN or authenticated reference fetch.

## Data and continuity

IndexedDB stores named local sessions and two rotating autosave checkpoints. A session contains the world, current textile, exhibition collection and relevant preferences. JSON import validates the full packet before changing the active state. The schema starts at version 1; unsupported versions are rejected rather than silently reinterpreted.

The application supports twelve named save slots and twelve saved artworks per exhibition packet. Browser storage can be unavailable or cleared by the browser. The storage adapter reports its volatile fallback explicitly; downloadable JSON remains the portable record.

All player coordinates, capacities, transit durations, populations, arrangements and authored routes are experimental. They do not modify Starsilk canon. [Reference boundaries and source-to-feature mapping](docs/REFERENCES.md) distinguish public canon, explicit author constraints and privately inspected visual influence. No private reference originals are bundled.

## Scope of the instrument

The astronomical and inhabited environments are bounded procedural compositions. Observation scales use staged local frames; they are not a continuous physically scaled universe. Distant vessels use efficient signals, while selected travel uses articulated vessel geometry. Textile folds are analytic drape approximations, with explicit thread crossings at close range rather than a full cloth-physics solver. Transportation models routes, capacity and journeys; it does not simulate an entire society or claim that connectivity resolves its problems.

## Validation and release

`npm test` runs deterministic simulation, textile, storage and audio-contract checks. Python checks validate the actual application shell, local module graph, pinned dependency and complete deployment artifact. These checks are not substitutes for browser playtesting or actual-device performance measurement.

See [EVIDENCE.md](EVIDENCE.md) for the measured proof states and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the release process. Read [OPERATIONAL_STATE.md](OPERATIONAL_STATE.md) and the [project bible](STARSILK_WOVEN_IN_ONE_PIECE_bible.md) before continuing development.

Project code retains the [MIT license](LICENSE). Three.js retains its own included MIT notice. Underlying Starsilk authorship and source restrictions are not replaced by the software license.
