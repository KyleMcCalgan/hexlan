# ADR-001: One shared TypeScript codebase for PWA and Android

> **Status:** DECIDED (handoff 2.1, 2.2) · **Date:** 2026-12-20 · **Deciders:** owner · **Phases:** 1+

## Context

The product must run on iPhone (no store, no native toolchain) and Android (APK). Two native apps would double the rules, UI and network code and make cross-platform play fragile. REQ-DIST-01, REQ-DIST-03, goal G-3.

## Decision

A single React + TypeScript web application is built twice from the same `src/`: a PWA for the web and a Capacitor-wrapped build for Android. Differences are confined to `src/platform/` and build flags (`VITE_TARGET`).

## Alternatives considered

| Option | Pros | Cons | Why not |
|---|---|---|---|
| Two native apps | Best native APIs | Two codebases, two rule implementations, needs Apple Developer Programme | Cost, drift risk, contradicts G-3 and G-7 |
| React Native / Flutter | One codebase, native feel | iOS needs Apple distribution; web target weaker; WebRTC plugins vary | Cannot ship to iOS without the App Store/TestFlight path |
| PWA only (no APK) | Simplest | Android users lose native wake lock and a stable offline install; Android PWA install is fine but the handoff wants an APK | Owner decision to ship an APK; also keeps an option for native helpers |
| Capacitor for iOS too | Same shell both sides | Needs Apple Developer account and Xcode | Contradicts G-7 |

## Consequences

- One engine, one UI, one protocol: both ends of the network are guaranteed to agree.
- The WebView on Android (Chromium) and Safari on iOS (WebKit) are different engines. Test both.
- The PWA auto-updates, the APK does not: **version skew is possible** (F-07), so the protocol version is carried in every handshake ([ADR-006](adr-006-qr-signalling-compact-codec.md)).
- Platform-specific code must be behind interfaces ([platform-abstraction](../platform-abstraction.md)).

## Validation

P1-M5 walking skeleton builds both artefacts from one commit in CI and runs them on a real iPhone and Android phone.

## Related

[system-architecture](../system-architecture.md) · [application-structure](../application-structure.md) · F-07
