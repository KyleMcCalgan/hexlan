# Technology Stack

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 1+ · **Last reviewed:** 2026-12-20

## Purpose

Validate the handoff's proposed stack, add what is missing, and record what was considered and rejected. Exact versions are **pinned in Phase 1 milestone P1-M1**; this document fixes the major lines and constraints known on 2026-12-20.

## Validated stack

| Area | Technology | Handoff status | Review status | Notes |
|---|---|---|---|---|
| UI | React | PROPOSED | RECOMMENDED | Current stable major at Phase 1. |
| Language | TypeScript (strict) | PROPOSED | RECOMMENDED | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. |
| Build | Vite | PROPOSED | RECOMMENDED | Vite 8 exists (E-16). Use a version supported by the PWA plugin. |
| Styling | Tailwind CSS | PROPOSED | RECOMMENDED | v4, CSS-first config; design tokens as CSS variables ([design-system](../05-interface-and-design/design-system.md)). |
| PWA | `vite-plugin-pwa` (Workbox) | PROPOSED | RECOMMENDED | 1.3 or newer for Vite 8 (E-16). `registerType: 'prompt'`. |
| Android | Capacitor 8 | DECIDED (Capacitor) | RECOMMENDED | minSdk 24, target SDK 36, Node 22+, JDK 21, AGP 8.13, Android Studio Otter 2025.2.1+ (E-13). |
| Transport | WebRTC data channels | PROPOSED | RECOMMENDED, gated | [ADR-003](architecture-decisions/adr-003-webrtc-transport.md). |
| UI state | Zustand | PROPOSED | RECOMMENDED | UI and session mirrors only; never rule state. |
| Persistence | IndexedDB via `idb` | PROPOSED | RECOMMENDED | `idb` is a ~1 KB promise wrapper. Dexie not needed. |
| Engine | Pure TypeScript | PROPOSED | DECIDED (3.1 "must be independent") | |
| Unit tests | Vitest | PROPOSED | RECOMMENDED | |
| E2E tests | Playwright | PROPOSED | RECOMMENDED | Chromium and WebKit. WebKit is a proxy for Safari, **not** iOS Safari. |
| VCS | Git and GitHub | PROPOSED | RECOMMENDED | |
| Hosting | GitHub Pages | PROPOSED | RECOMMENDED | Free for public repositories. |
| CI | GitHub Actions | PROPOSED | RECOMMENDED | |

## Additions (RECOMMENDED)

| Need | Choice | Why |
|---|---|---|
| Protocol and save validation | **Zod** | Types and runtime validation from one schema; widely known. Revisit Valibot only if bundle size matters. |
| Immutable updates in the engine | **Immer** | Ergonomic reducers over a large nested state; returns structurally shared copies. |
| Seeded PRNG | In-house `sfc32` or `pure-rand` (serialisable state) | The engine needs a PRNG whose state is stored and replayable. ~30 lines; fully tested. |
| Property-based testing | **fast-check** | Invariants over generated action sequences. |
| QR generation | **uqr** or `qrcode` (tiny, no DOM dependency) | Render to SVG/canvas. |
| QR decoding | **`barcode-detector` polyfill (zxing-wasm)** with native `BarcodeDetector` when available | Safari's detector is disabled by default (E-14). Self-host the `.wasm`; never use the default CDN path. |
| 3D board | **three** (MIT) | Draws the board ([ADR-011](architecture-decisions/adr-011-3d-board-in-the-app.md)). About 178 KB gzip with our renderer, loaded on demand. |
| Lint boundaries | ESLint flat config + `eslint-plugin-boundaries` or `import/no-restricted-paths` | [application-structure](application-structure.md). |
| Formatting | Prettier | |
| Android keep-awake | `@capacitor-community/keep-awake` (or equivalent) | Wake lock in the WebView; verify in Phase 1. |
| Android file export | Capacitor Filesystem and Share | Save export. |
| Docs diagrams | Mermaid | Renders on GitHub. |
| Compression (fallback codec) | `fflate` (deflate) | If compact codec cannot be used ([qr-payload-codec](../04-networking/qr-payload-codec.md)). |

## Considered and rejected

| Option | Why not |
|---|---|
| PeerJS, Socket.io, Firebase, any signalling server | Violates "no backend" and offline-first. |
| Plain WebSocket server on the host | iOS web apps cannot listen; HTTPS pages cannot open `ws://` to a LAN host. |
| Web Bluetooth, Wi-Fi Aware, Nearby Share | Not available in iOS Safari or cross-platform. |
| Ionic UI components | Adds a design language fighting our own; Capacitor alone is enough. |
| PixiJS, Phaser | Not needed for a board of 19 tiles. Three.js was rejected here too, until the owner chose the 3D board ([ADR-011](architecture-decisions/adr-011-3d-board-in-the-app.md)). |
| Redux, MobX | Zustand is sufficient; the engine already owns rule state. |
| React Router with `BrowserRouter` | GitHub Pages has no SPA fallback. Use a small screen state machine (browser back handled explicitly). |
| Native iOS wrapper | US$99 per year, App Store or TestFlight limits; contradicts G-7. Re-open only if Gate G2 fails ([roadmap](../01-project-overview/roadmap.md)). |

## Toolchain constraints

| Tool | Requirement |
|---|---|
| Node.js | 22.12 or newer; the project uses 24 (`.node-version`). Capacitor 8 CLI requires 22+, Capacitor 9 CLI 24+ |
| JDK | 21 |
| Android Studio | Otter 2025.2.1 or newer, Android SDK 36 |
| Gradle / AGP | As generated by Capacitor 8 (AGP 8.13, Gradle 8.14) |
| Browsers for tests | Playwright's Chromium and WebKit |
| Devices | See [real-device-testing](../09-testing-and-quality/real-device-testing.md) |

## Pinned versions (verified 2026-12-20, P1-M1)

Checked against the npm registry on the scaffold date. "Installed" means it is in `package.json` and the lockfile now; the rest are pinned here and installed in the milestone that first uses them.

| Package | Version | Status | Note |
|---|---|---|---|
| Node.js | 24.22.3 | installed on the dev machine (D-039) | Docs said 22+; 24 satisfies every tool below. `engines` requires `>=22.12.0` |
| TypeScript | 6.0.3 | installed | **7.1.2 exists but is not used**: `typescript-eslint` 8.76 accepts `>=4.8.4 <6.1.0` only. Revisit when typescript-eslint supports 7 |
| React, React DOM | 19.3.1 | installed | |
| Vite | 8.4.4 | installed | Needs Node `^20.19 \|\| >=22.12` |
| `@vitejs/plugin-react` | 6.3.1 | installed | |
| Tailwind CSS, `@tailwindcss/vite` | 4.3.5 | installed | CSS-first config, no `tailwind.config` |
| Vitest | 5.1.2 | installed | Needs Node `^22.12 \|\| ^24 \|\| >=26` |
| fast-check | 5.0.1 | installed | Needs Node 22.12+ |
| jsdom | 31.3.0 | installed | For component tests later; needs Node 22.22+ |
| ESLint, `@eslint/js` | 10.17.0, 10.0.1 | installed | Flat config |
| typescript-eslint | 8.76.0 | installed | `strictTypeChecked` with `projectService` |
| `eslint-plugin-import-x` | 4.20.4 | installed | `no-cycle`, `no-default-export` |
| `eslint-plugin-react-hooks` | 7.1.1 | installed | |
| Prettier | 3.10.3 | installed | `docs/` and Markdown are excluded |
| `vite-plugin-pwa`, `workbox-build`, `workbox-window` | 2.0.0, 7.4.1, 7.4.1 | installed (P1-M3) | Docs said "1.3 or newer". 2.0.0 works with Vite 8 (e2e passes). `workbox-build` pulls `glob` and `minimatch` with 4 moderate advisories (see below) |
| Zustand | 5.1.0 | installed (P1-M3) | Stores hold UI and platform status only |
| Zod | 4.6.7 | installed (S1-M1) | Config, protocol and lobby schemas |
| Immer | 11.2.15 | installed (S1-M5) | The engine applies each action to a draft |
| `idb` | 8.0.4 | later | Install when first imported |
| Playwright | 1.66.1 | installed (P1-M3) | Chromium and WebKit |
| `@axe-core/playwright` | 4.14.1 | installed (P4-M1 early) | Accessibility scans in e2e. MPL-2.0, dev-only (a licence-report warning, not shipped) |
| `three`, `@types/three` | 0.187 | installed (D-063) | Only through `import('@/board3d')`; the prototype uses the same copy |
| `uqr` | 0.1.3 | installed (S1-M4) | QR generation (MIT). Draws an SVG path |
| `barcode-detector` (with `zxing-wasm` 3.1.9) | 3.2.6 | installed (S1-M4) | QR scanning fallback (MIT). The `.wasm` (about 940 KB) is bundled and precached; the default CDN `locateFile` is overridden in `src/platform/qr-scanner.ts` |
| Capacitor | **8.7.1** latest 8.x (9.2.0 also exists) | P1-M4, **owner decision pending** | Capacitor 9's CLI needs Node 24+ and may change the target SDK; D-020 says target 36. See the P1-M4 notes in the milestone tracker |

**Known advisories (accepted, D-042):** `npm audit` reports 4 moderate advisories in `glob` and `minimatch`, reached only through `workbox-build` (a build-time tool that runs on our own file globs). Nothing from them ships and runtime dependencies have none. `npm audit --omit=dev` in CI stays advisory. The only automatic fix downgrades `workbox-build` to 7.3.0, which is a breaking change, so it is not applied.

**Deviations from the original plan (all recorded in D-039):**

- `eslint-plugin-jsx-a11y` is **not installed**: its latest release (6.10.2) does not list ESLint 10 as a peer. Add it in Phase 4 when the UI exists, or replace it with another accessibility check.
- `eslint-plugin-boundaries` and `eslint-import-resolver-typescript` are **not used**. The boundary matrix is enforced with `@typescript-eslint/no-restricted-imports` (no extra dependency), and `import-x/no-cycle` uses the node resolver. Cross-module cycles are also impossible by construction under the matrix.
- Inline `eslint-disable` comments are forbidden (`noInlineConfig`), which is how "no `any` lint exceptions" is enforced.

## Version policy

1. Pin majors in Phase 1 and record them here.
2. Capacitor core, CLI, Android and plugin packages stay on one major.
3. Treat any change of Vite, the PWA plugin, Tailwind or Capacitor major as a milestone with a device re-test.
4. Re-verify E-13 and E-16 before upgrading; Capacitor ships a new major yearly for the target SDK.

## Constraints and Limitations

- Android 17 enforces `ACCESS_LOCAL_NETWORK` for apps targeting API 37; stay on 36 until tested (F-09).
- Playwright cannot emulate hotspots, mDNS or iOS lifecycle behaviour.

## Related Documents

[application-structure](application-structure.md) · [development-setup](../10-development-and-workflow/development-setup.md) · [evidence-log](../00-review/evidence-log.md)
