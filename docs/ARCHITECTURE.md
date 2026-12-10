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

## Sweep decisions · 0.1.1

The [bug sweep](BUG_SWEEP_2026-12-09.md) retains the ownership model and adds derived caches at the boundaries that showed repeated work. Simulation indexes and shortest-path trees are private and invalidated by world/revision changes. World serialization remains ordinary schema-1 data. Waiting route plans do not replace the actual traveled path, and historical arrivals remain valid after infrastructure removal.

The renderer lazily builds its bounded scene assets. Compatible opaque sibling meshes are instanced only when geometry, material and render state match. Returned animated parts and sockets retain their hierarchy; the existing procedural triangles remain. Instance-owned GPU buffers have explicit disposal separate from geometry/material disposal. Visibility gates map work, and world ticks/revisions gate dynamic instance uploads. Actual context loss pauses execution and restoration resets elapsed time and derived caches.

Cloth quality controls texture dimensions and tessellation. Dynamic manufacturing textures avoid mipmaps and update at no more than 20 Hz, with immediate edit/completion invalidation. Incremental canvas caches reuse two auxiliary surfaces; their bounded CPU pixel cost is documented instead of being treated as free. Static gallery and export drawings use the full rendering path without those auxiliary caches.

The application retains HUD nodes and preview canvases, patches crossing details and shares only detached immutable-version artwork snapshots in history. Restore always clones admitted data. Autosave tokens include every persisted domain/version/preference change; unchanged checkpoints perform no packet serialization or transaction.

IndexedDB database version 2 adds a compound metadata key index. It does not rewrite schema-1 packet records. Reads resolve at transaction completion, and errors abort atomically. Aggregate capacity is checked before new drafts or installations are adopted. The 50 MiB packet bound can be reached before the twelve-work count bound.

The production build uses pinned development-only esbuild 0.28.2 to minify separate modules and CSS. A manifest records source/output hashes and sizes. Import discovery is parser-based; it does not execute source. Three.js 0.187.0 remains the only runtime dependency, served locally. See the sweep's primary-source recon links and reproducible benchmark reports for the evidence supporting these choices.
