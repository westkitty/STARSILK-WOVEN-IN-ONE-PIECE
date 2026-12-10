# Contributing

## Preserve the relationship

Every meaningful change must preserve the connection between infrastructure, actual journeys and artwork. Presentation may approximate scale and material, but it must not invent a successful journey or silently turn experimental coordinates into canonical geography.

Before editing, read `OPERATIONAL_STATE.md`, the project bible, `docs/ARCHITECTURE.md`, `docs/REFERENCES.md` and the current evidence. Verify the exact repository, branch, HEAD, remote and working-tree state. Preserve unrelated edits.

## Working boundaries

- `src/simulation.js` owns graph validity, commissioning, routing, vessel phases, capacity and arrival records.
- `src/textile.js` owns crossing drafts, manufactured crossings and source identities.
- `app.js` owns application interaction and the single animation lifecycle.
- Rendering reads those models. It does not become a second simulation.
- `src/storage.js` validates before accepting snapshots and owns local persistence.
- Public canon and source repositories remain read-only references.
- Private artwork, source addresses, credentials and account information do not belong in the repository or deployment artifact.

Keep changes scoped to an observable user result. Use a topic branch for ordinary independent contributions. A directly authorized maintainer release may use the publication branch; no template convention creates an extra approval gate. Respect actual branch protection and required checks.

## Verification

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run validate
python3 -m http.server --bind 127.0.0.1 --directory dist-pages 8000
```

Test the affected user path in a browser. For state changes, include a negative control and serialization check where relevant. For rendering changes, inspect actual output and repeat navigation for resource growth. Test the deployed repository subpath, narrow viewport, keyboard focus, reduced motion and any changed touch interaction. Do not infer mobile frame rates from desktop emulation.

Record source-present, test-passing, runtime-observed and user-path-verified separately. Update the feature matrix, evidence and operational state after material changes.

## Release review

Review the complete diff and staged files. Run all required checks, commit meaningful work, push only to the verified authorized target and verify the deployment run against the released commit. Follow the live URL and compare `build.json` with that commit. A successful push is not proof of a successful Pages deployment.
