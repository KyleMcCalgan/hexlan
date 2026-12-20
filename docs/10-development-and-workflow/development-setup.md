# Development Setup

> **Maturity:** Planning baseline v0.1 · **Area:** Workflow · **Phases:** 1+ · **Last reviewed:** 2026-12-20

## Purpose

How a developer or agent gets a working environment. The commands are **planned** and become real in P1-M1; this document is corrected against `package.json` at that milestone.

## Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Node.js | 24 (`.node-version`); minimum 22.12 | Everything (Vitest 5 needs 22.12+, Capacitor 8 needs 22+, Capacitor 9 needs 24+) |
| npm | bundled with Node | Package manager (single lockfile) |
| Git | any recent | |
| JDK | 21 | Android build (not needed until P1-M4); CI sets it explicitly |
| Android Studio | Otter 2025.2.1+ with SDK 36 and platform tools | Android build and device debugging |
| Chrome / Chromium | current | Web debugging, `chrome://inspect` |
| Playwright browsers | `npx playwright install` | E2E tests |
| A Mac with Safari (optional) | | Web Inspector for the iPhone (via USB), Safari testing |
| Real devices | see [real-device-testing](../09-testing-and-quality/real-device-testing.md) | Anything networked |
| Python 3 + `segno` (optional) | | Re-run the payload measurement script |

Windows, macOS and Linux all work for the web and Android builds. iPhone debugging needs a Mac; without it, use on-screen diagnostics and the exported report ([ice-and-connectivity](../04-networking/ice-and-connectivity.md)).

## First-time setup

```text
git clone <repo>
cd <repo>
npm ci
npx playwright install --with-deps chromium webkit   # from P1-M3; not needed before then
npm run dev            # Vite dev server
```

The dev server is HTTP on localhost, which is a secure context for camera and service-worker experiments. **Testing on a phone against a dev server needs HTTPS on a LAN address** (camera and WebRTC secure-context rules): use `vite --host` with a locally trusted certificate (for example `mkcert`) or `npm run preview:lan`. Document the exact steps in P1-M1.

## Commands

**Available since P1-M1:** `dev`, `build`, `build:web`, `preview`, `lint`, `typecheck`, `test`, `test:watch`, `format`, `format:check`, `check:banned` (P1-M1), `check:docs` and `licences` (P1-M2), `test:e2e` and `icons` (P1-M3), `check:contrast` (P4-M1, early). Everything else in the table is **planned** and arrives with the milestone that needs it (Android scripts P1-M4, `sim` Phase 3).

`npm run test:e2e` builds the app twice (v1 and v2 commit strings) into `.e2e/`, serves them under `/hexlan/` with a tiny server that mimics GitHub Pages, and runs Playwright on Chromium and WebKit. Run `npx playwright install chromium webkit` once first (about 300 MB). Run one browser with `-- --project=chromium`. On Windows Git Bash, `VITE_BASE=/hexlan/ ...` is rewritten into a filesystem path; the e2e setup avoids this by setting the variable from Node.

`npm run lint` is type-aware and strict, and forbids inline `eslint-disable`. `npm test` includes `tests/lint/boundaries.test.ts`, which lints deliberately wrong fixtures (`tests/fixtures/lint/*.txt`, stored as text so normal lint ignores them) to prove that the import-boundary and engine-purity rules are enforced. `npm run check:banned` scans file names and contents for the reference game's names using stored hashes (see [legal-and-ip](../01-project-overview/legal-and-ip.md)); never add the plain words to the repository.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Alias for `build:web` |
| `npm run build:web` | Production PWA build, service worker on, `VITE_BASE` honoured |
| `npm run build:android` | Production build without service worker for Capacitor |
| `npm run preview` | Serve the production build locally under the sub-path |
| `npm run lint` | ESLint including boundary rules |
| `npm run typecheck` | `tsc -b` across projects |
| `npm test` | Vitest unit/property/component tests |
| `npm run test:e2e` | Playwright |
| `npm run sim -- <args>` | Bot simulation CLI ([simulation-and-bots](../03-game-engine/simulation-and-bots.md)) |
| `npm run cap:sync` | `build:android` then `npx cap sync android` |
| `npm run android:debug` | Gradle `assembleDebug` |
| `npm run android:release` | Gradle `assembleRelease` (needs signing environment) |
| `npm run licences` | Dependency licence report |
| `npm run check:docs` | Link, heading and label check over `docs/` |

## Environment variables

| Variable | Used for |
|---|---|
| `VITE_TARGET` | `web` or `android` (set by the scripts) |
| `VITE_BASE` | Base path for GitHub Pages |
| `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Release signing (CI only; never in the repo) |

No `.env` file with secrets is committed; `.env.example` lists names only.

## Running on a phone

- **Android:** USB debugging; `npm run android:debug`, install with `adb install`; inspect with `chrome://inspect`.
- **iPhone:** deploy a preview build to GitHub Pages or a LAN HTTPS server; add to Home Screen; Safari Web Inspector from a Mac.
- For pairing work, always have **two phones in hand**.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Camera not available on a phone | Page is HTTP on a LAN address; use HTTPS |
| `cap sync` fails | Node under 22 or mismatched Capacitor majors |
| Gradle fails | JDK not 21; Android SDK 36 missing |
| Service worker interfering in dev | Use a separate profile; the dev server does not register it |
| Wasm not found in Android | Not copied into `dist-android`; see the Vite config asset rules |

## Related Documents

[ci-cd](ci-cd.md) · [technology-stack](../02-architecture/technology-stack.md) · [repository-and-coding-conventions](repository-and-coding-conventions.md)
