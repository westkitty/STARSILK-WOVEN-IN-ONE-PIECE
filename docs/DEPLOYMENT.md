# Build and deploy Woven in One Piece

## Production artifact

`npm run build` executes `scripts/build.mjs` and recreates `dist-pages/` from an explicit allowlist:

| Output | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js`, `.nojekyll` | Entry shell and application lifecycle. |
| `src/` | All application modules, including simulation, textile, renderer, environments, storage, audio and public source data. |
| `vendor/three.module.js`, `vendor/three.core.js` | Locally served, pinned Three.js runtime. |
| `vendor/OrbitControls.js` | Matching upstream camera controls. |
| `LICENSE`, `vendor/THREE-LICENSE.txt` | Project and dependency notices. |
| `build.json` | Project, version, pinned Three.js/minifier versions and build commit identity. |
| `asset-manifest.json` | Per-file source/output SHA-256 hashes, byte totals and gzip estimates. |

Do not restore the starter's four-file staging command. It omits the application modules and rendering runtime.

All runtime references are relative to the project path. The import map resolves `three` to `./vendor/three.module.js`. Private reference assets, source records, credentials, node_modules and Git metadata are not uploaded.

Exact development dependency esbuild 0.28.2 minifies JavaScript and CSS without bundling away the local module boundaries. The runtime dependency remains Three.js 0.187.0. Build tests parse emitted imports, check source/output hashes and preserve included notices. Gzip totals are diagnostic estimates; the server decides transfer compression. `scripts/list-imports.mjs` parses metadata without executing application source.

## Local validation

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run validate
python3 -m http.server --bind 127.0.0.1 --directory dist-pages 8000
```

For repository-subpath testing, serve a parent directory containing a copy or link named `STARSILK-WOVEN-IN-ONE-PIECE` that points to the built output. Open that subpath, inspect requests and exercise the connection → journey → textile path. A root-only preview does not establish subpath correctness.

## GitHub Actions

`pages.yml` uses Node.js 24, installs the lockfile with scripts disabled, runs the JavaScript and Python validation, builds the complete static artifact, verifies that `build.json.commit` matches `GITHUB_SHA` and uploads `dist-pages`. The separate deploy job then runs `configure-pages@v5` and the official deployment action. Thus validation and artifact upload can complete even when repository-level Pages configuration blocks the deployment job.

The build job runs only when the event is a branch whose name equals the repository's configured default branch. Deployment depends on that build. The independent validation workflow runs on pushes and pull requests.

Repository permissions remain `contents: read`, `pages: write` and `id-token: write`; the build job has narrower permissions. Deployment concurrency prevents overlapping releases.

## Repository settings

The repository must use **GitHub Actions** as its Pages source. The `github-pages` environment must allow the authorized publication branch and satisfy any configured protection rules. Those settings are separate from workflow files; the presence of a workflow is not proof they are correct.

Target repository: <https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE>

Expected destination, subject to deployment verification: <https://westkitty.github.io/STARSILK-WOVEN-IN-ONE-PIECE/>

### Verified configuration and historical failure

The initial application deployment [run 48455914116](https://github.com/westkitty/STARSILK-WOVEN-IN-ONE-PIECE/actions/runs/48455914116) succeeded, including Pages configuration and deployment. It supersedes the starter's historical site-lookup 404. There is no active configuration blocker established by that old run. Current release identities belong in PROJECT_STATE.md and the matching release evidence; later deployments must still verify their own final SHA and public artifact.

## Release evidence

After validation:

1. Recheck the remote, branch, HEAD and diff. Stage only intended project changes.
2. Create the release commit and push using the already authorized repository and branch. Never force-push.
3. Find the deployment workflow run for that exact commit.
4. Verify both the build and deployment jobs succeeded; record the run URL.
5. Open the public destination and `build.json`. Confirm its commit equals the released commit.
6. Exercise representative public functionality and check for failed requests and console errors.
7. Record the released branch, SHA, run URL, live URL, browser evidence and remaining limitations in `EVIDENCE.md` and `PROJECT_STATE.md`.

A push, uploaded artifact or successful build alone does not satisfy the release contract.

## Recovery

If CI fails, fix the recorded failure before publishing another release. If deployment is blocked by repository settings or provider permissions, retain the validated commit and report the exact blocker. Do not change unrelated repositories or sharing settings. A corrective release should be a new ordinary commit, preserving history and the prior deploy evidence.
