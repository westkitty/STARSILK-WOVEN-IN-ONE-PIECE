# Bug sweep and performance evidence

This directory preserves the baseline, reproduced failures, corrected checks, and final browser evidence. Reports keep their original statuses. Coverage is scoped to the exact snapshots below; it is not a universal claim that the application has no bugs.

## Snapshot identity

The baseline is commit `86648b5806e12667ac5f91136f874e3ca3323b93`. Two later runtime snapshots are used in the release evidence:

| Snapshot | Source app.js SHA256 | Emitted app.js SHA256 |
| --- | --- | --- |
| A: broad regression snapshot | `0974f56a4d68abac95f310b86c3d666d35db3f6b6bb776c012b9608e503b571f` | `73ff674481d89500aa9ecc9150b07290a1e677c65fdb13b5d95fb6c06801b865` |
| B: final null-art import admission patch | `1b7c09f70ecce8ab1ffcafea5c5468100a61c5ab3656b133b5c92d20788287af` | `83cfc6971cf19d5d5bc6c11deba9ff2a83b13d6c3d0bbe2374fe5b4aacc705c5` |

Only `app.js` changed between A and B: import admission checks the generated fallback draft and merged preferences before mutating history or live state. The final API and build version both report `0.1.1`. [runtime-snapshots.json](runtime-snapshots.json) gives every emitted application asset hash; individual browser reports include source and runtime fingerprints. [tested-asset-manifest.json](tested-asset-manifest.json) records the final build artifact.

## Coverage ledger

| Evidence | Snapshot | Result and scope |
| --- | --- | --- |
| [browser-integration-partial.json](browser-integration-partial.json) | A | 15 original general scenarios observed passing before the process was interrupted; 7 remained unfinished in that session. |
| [browser-integration-closeout.json](browser-integration-closeout.json) | B | The 7 remaining original scenarios passed, plus one actual UI import/save continuation setup: 8/8. |
| [browser-ui.json](browser-ui.json) | A | 17/17 UI, focus, Undo, context-loss recovery, retained preview, autosave and GPU-handle checks passed. |
| [final-capacity-boundaries.json](final-capacity-boundaries.json) | A | 10/10 history and aggregate-capacity boundary checks passed. |
| [null-import-after.json](null-import-after.json) | B | 3/3 passed: oversized fallback draft rejection, valid small null-art import, browser health. |
| [browser-final-captures.json](browser-final-captures.json) | B | 3/3 capture scenarios passed, producing four native JPEGs; all four were individually reviewed. |

**All 22 distinct original general scenarios passed across the 15 observed results on A and 7 final-source closeout results on B.** This was not one uninterrupted 22-scenario run. The partial report was reconstructed from observed PASS output and exact frozen hashes after the command session vanished. It does not invent outcomes for unfinished checks. Its complete console/network accumulators were unavailable, so it makes no whole-session zero-error claim.

The final B closeout independently recorded 15 local runtime requests, zero external runtime requests, and zero console errors, page exceptions or failed assets. Four navigation/resource cycles remained at 65 geometries, 4 textures and 17 programs. It also completed real reload persistence, the presentation sequence, all five demos including 1,000 vessels, 390×844 reduced-motion touch flow, and touch drag/pinch with paused simulation time unchanged.

The capacity tests compare complete state hashes, selection, and Undo/Redo counts around rejected immediate transitions. The presentation test intentionally allows its real journey to advance before draft admission; it preserves the prior artwork/collection and history when the later draft is rejected. It does not claim that the earlier journey caused no simulation change.

## Retained failures and harness correction

- [baseline-ui.json](baseline-ui.json) retains six reproduced baseline failures and one passing health check. These failures document why fixes were needed.
- [boundaries-before-confirmed.json](boundaries-before-confirmed.json) retains five confirmed application failures and one passing health check before the late boundary fixes.
- [null-import-before.json](null-import-before.json) retains the final import bug: one failure and two passing checks before B.
- [browser-before-wait-correction.json](browser-before-wait-correction.json) retains its original 21-pass/1-fail result on an earlier snapshot. Its failed IndexedDB assertion read before the asynchronous load finished. The harness subsequently awaited actual load completion; the later A import/load scenario and B real reload scenario passed. The old report remains marked failed rather than being rewritten.
- [browser-integration-partial.json](browser-integration-partial.json) remains explicitly interrupted. The separate closeout report supplies the previously unfinished coverage.

## Five UI performance improvements

[ui-performance-summary-final.json](ui-performance-summary-final.json) compares the fixed interaction probes against the exact baseline.

| ID | Measured work | Baseline | Final A |
| --- | --- | ---: | ---: |
| P11 | Paused journey-caption replacements |5|0|
| P12 | Paused preview Canvas2D operations over 2.4 seconds |123,408|0|
| P12 | Collapsed preview Canvas2D operations over 1.2 seconds |30,852|0|
| P13 | IndexedDB puts for one dirty checkpoint rotation plus two unchanged requests |6|2|
| P14 | Whole-panel rebuilds for six crossing selections |6|0|
| P15 | Serialized textile volume during eight topology edits |26,872,464|8,061,732|

P15 is a 70% reduction in serialized UTF-16 code units, not measured heap memory. The legacy field name `textileCloneBytes` is misleading; the recorded unit is explicitly corrected in the report. Both eight-edit probes include one background autosave. Elapsed edit time was 1,596 ms baseline and 1,799 ms final, so no wall-time speedup is claimed.

The real WebGL buffer-handle probe changed from baseline 302→332→362→390 live handles to final 299→299→299→291, showing bounded final behavior in this probe. Geometry counters alone would not establish this.

## Comparable native captures

| View | Baseline | Final B |
| --- | --- | --- |
| Observatory | [before/observatory.jpg](before/observatory.jpg) | [after/observatory.jpg](after/observatory.jpg) |
| Loom | [before/loom.jpg](before/loom.jpg) | [after/loom.jpg](after/loom.jpg) |
| Two-work exhibition | [before/exhibition.jpg](before/exhibition.jpg) | [after/exhibition.jpg](after/exhibition.jpg) |
|390×844 mobile observatory | [before/mobile-observatory.jpg](before/mobile-observatory.jpg) | [after/mobile-observatory.jpg](after/mobile-observatory.jpg) |

[visual-review.json](visual-review.json) records actual image hashes and qualitative pixel-review notes. Final desktop captures are 1,440×1,000; the mobile capture is 390×844. The final loom panel opens at its title, correcting the clipped title observed in the baseline's retained scroll position. Both reviewers observed the final complete loom textile/preview, central newest gallery hanging, observatory architecture, and mobile entry/navigation without a blocking visual loss.

The five [closeout-captures](closeout-captures/) JPEGs preserve the final presentation gallery, 1,000-vessel demo, mobile observatory, mobile journey and touch atlas. Their capture hashes are verified; this agent does not claim an individual pixel review for those five additional images. The earlier [broad-captures](broad-captures/) keep journey cameras and transit evidence with the review status recorded per image.

## Limits

Testing used headless Chromium 158.0.8127.0 with WebGL2/SwiftShader. No physical Safari, Firefox, iOS or Android device was available. Audio checks establish Web Audio state and voice accounting, not a human listening assessment. The reports make no physical-device FPS, heap reduction, universal bug-free, or live-deployment claim. Final clean-install, unit, Python, static-build, dependency, privacy and workflow checks are preserved in the adjacent reports with their own scopes.

## Verified publication

[release-verification.json](release-verification.json) records application commit `f7efaae220f3a7aeec875e3300e6dd59cb737d65`, successful validation/Pages workflows, all 20 public files matching the final build, and the hosted fallback roundtrip. The cloud browser has WebGL disabled; rendered-scene proof remains the local WebGL2 evidence above. This later evidence-only commit changes no application files and requires its own final public build-identity readback.
