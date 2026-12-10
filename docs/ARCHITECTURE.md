# Architecture and comparative decisions

## Ownership

The fixed-step domain model owns connectivity, commissioning, routing, queues, transit and arrivals. `app.js` owns the sole animation lifecycle, event-to-control dispatch, presentation sequence and low-frequency DOM updates. The renderer reads the model and owns all Three.js resources. The textile module owns a persistent crossing grid, its manufactured crossing count and source links. Storage owns schema admission and atomic IndexedDB writes. Audio is a user-gesture-unlocked synthesizer with independent buses.

Spatial scales use staged coordinate frames. The astronomical graph uses bounded schematic coordinates; the instrument has a scaled graph representation; a selected environment and articulated vessel use a local frame. No numerical position is an assertion of canonical geography. All scenes read the same vessel and graph IDs.

## Scout recon — decision impact: validate and adapt

The decision was how to retain identity across scales, hundreds of journeys and persistent textile objects while keeping a browser-only static deployment and modest resource ownership.

- **Adopt:** explicit resource disposal and renderer counters. Three.js documents that geometry, texture and material GPU resources are not released by removing scene objects or ordinary garbage collection. [Three.js resource lifecycle](https://threejs.org/manual/pages/how-to-dispose-of-objects.html).
- **Adapt:** bounded scene residency and separate coordinate scales. NASA-AMMOS's tile renderer offers a useful contrasting large-world architecture, with camera-driven updates and disposal events. This project has a small authored atlas, so it uses reusable staged scene groups and bounded procedural resources instead of introducing a tile-network dependency. [Usage and load/dispose contracts](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/USAGE.md), [recorded lifecycle fixes](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/CHANGELOG.md).
- **No change:** one model for all views, fixed stepping, instanced distant traffic and explicit textile data already follow the commission. No renderer dependency beyond Three.js is justified.

These are architecture lessons, not evidence that this implementation meets a performance target. NASA's streaming geometry use case differs materially from the bounded schematic atlas here. A tiling library would add network/cache complexity with no corresponding content scale. A single giant astronomical coordinate system would introduce precision costs without adding canonical knowledge.

Missing-opportunity pass: atomic recovery saves and lifecycle measurements are included explicitly. External physics, character systems and general-purpose simulation libraries are excluded because the current mechanics are graph and finite-state operations. Runtime validation must still test the real connection → journey → textile path.

## Acceptance and recovery

Domain tests cover disconnected negative controls, commissioning, phase order, capacity and disruption. Textile tests cover structural drafts, progress and source identity. Browser checks exercise controls, multiple views, persistence, export, narrow layouts, keyboard and reduced motion. A failed import leaves the current session untouched. Persisted snapshots use schema version 1; incompatible future versions fail with an explicit error rather than guessing a migration.
