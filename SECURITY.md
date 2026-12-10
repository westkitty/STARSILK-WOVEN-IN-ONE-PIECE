# Security policy

## Scope

This static browser application has no application server, user accounts, telemetry or paid runtime service. It imports user-selected JSON and persists sessions in the browser. The current maintained code is the repository's publication branch; released builds identify their exact commit in `build.json`.

## Reporting

Use **Security → Report a vulnerability** if private vulnerability reporting is enabled for this repository. No separate public reporting address is configured here. If that form is unavailable, contact the maintainer through an established private channel before sharing sensitive details. Do not include credentials or sensitive imported files in a public issue.

A useful report states the affected commit, browser, reproduction steps, expected behavior and observed impact.

## Implementation boundaries

Imported sessions are size-bounded and validated before admission. Imported strings are data, not executable code. Invalid data must leave the active session and last good recovery checkpoint intact. Uploaded source references are never runtime dependencies, and no private reference originals are redistributed.

The build stages an explicit application allowlist. It excludes Git metadata, development dependencies, private provenance, documents and execution logs. The dependency lockfile pins Three.js; CI installs with lifecycle scripts disabled. Review dependency changes and retain upstream license notices.

Browser storage is local to the origin and browser profile. JSON export is the intended portable backup. Never describe a failed or volatile save as durable.
