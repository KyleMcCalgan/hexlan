# ADR-004: Distribute iOS as an installable PWA

> **Status:** DECIDED (handoff 2.1) · **Date:** 2026-12-20 · **Deciders:** owner · **Phases:** 1, 6

## Context

No App Store, no paid Apple account (G-7). iPhone users must still get a full-screen, offline-capable app.

## Decision

Ship a PWA on GitHub Pages: web app manifest, service worker precache, `display: standalone`, Apple touch icons. Users install via Safari's **Share → Add to Home Screen**. The service worker runs in prompt-update mode and never swaps versions during a game.

## Consequences and constraints

- **iOS has no install prompt**; the app shows instructions ([ios-compatibility](../../07-platforms-and-distribution/ios-compatibility.md)).
- **Storage can be evicted** under iOS browser rules; installed web apps have their own counter, but evidence conflicts (E-09). Request persistence, show its status and offer export/import (F-16).
- **Wake Lock in standalone apps works from iOS 18.4** (E-07). Older iOS needs a fallback and a prominent warning for hosts.
- iOS 26 treats every Home Screen site as a web app by default (E-10); the installed-vs-tab distinction matters less but test both.
- **WebKit only**: all iOS browsers use WebKit. Playwright WebKit is a proxy, not iOS Safari.
- GitHub Pages is served from a sub-path (`/<repo>/`); the manifest `start_url`, `scope` and Vite `base` must match, and there is **no SPA fallback** (F-14).
- No background execution, no push. Both are out of scope.

## Alternatives considered

| Option | Why not |
|---|---|
| Native iOS app via App Store | Cost, review, contradicts G-7. |
| TestFlight or enterprise or EU alternative marketplaces | Cost, regional, not stable. |
| Plain website without install | No offline guarantee, browser chrome, tab eviction. |

## Validation

P1-M5: install on a physical iPhone, go airplane mode, cold-launch. P6: repeat on the minimum and current iOS versions ([offline-testing](../../09-testing-and-quality/offline-testing.md)).

## Related

[pwa-overview](../../07-platforms-and-distribution/pwa-overview.md) · [service-worker-and-offline](../../07-platforms-and-distribution/service-worker-and-offline.md) · [github-pages-deployment](../../07-platforms-and-distribution/github-pages-deployment.md)
