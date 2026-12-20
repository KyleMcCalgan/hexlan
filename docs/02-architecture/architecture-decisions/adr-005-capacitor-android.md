# ADR-005: Capacitor 8 for the Android APK

> **Status:** DECIDED (handoff 2.2) · **Date:** 2026-12-20 · **Deciders:** owner · **Phases:** 1, 6

## Context

Android needs an installable file, an icon and splash, and (ideally) native wake lock and file APIs, reusing the web code.

## Decision

Wrap the production web build with **Capacitor 8** (E-13): minSdk 24, compileSdk and targetSdk 36, Node 22+, JDK 21, AGP 8.13. The Android project is committed in `android/`. **No service worker** is registered inside the WebView; assets ship in the APK.

## Rationale for no service worker

Assets are local to the APK, so a service worker adds a second cache that can go stale, complicates updates and gives nothing. Updates arrive with a new APK (F-15).

## Consequences

- **Camera in the WebView needs three things**: `CAMERA` in the manifest, a runtime permission request, and a WebView `onPermissionRequest` grant for `getUserMedia` (E-15, F-18). Phase 2 proves it.
- **Keep targetSdk at 36** until `ACCESS_LOCAL_NETWORK` behaviour (Android 17, targetSdk 37) is tested (F-09, E-12).
- Manifest permissions are minimal: `CAMERA`, `INTERNET` (needed by the WebView and for update checks), and any wake-lock permission the chosen plugin needs. Do not request location.
- A debug or Release APK differs in signing only; the pipeline is in [apk-build-and-signing](../../07-platforms-and-distribution/apk-build-and-signing.md).
- Capacitor major upgrades are tied to the Play target-SDK cadence and require a milestone.
- An optional **native helper** (a Capacitor plugin) can expose local interface addresses to work around hotspot candidate gaps (E-06). Built **only if** Phase 2 shows it is needed.

## Alternatives considered

| Option | Why not |
|---|---|
| Trusted Web Activity (TWA) | Needs Play listing or Digital Asset Links; less native control; wake lock and file APIs limited. |
| Cordova | Older, weaker maintenance than Capacitor. |
| PWA install on Android only | No APK, contradicts the confirmed handoff decision. |
| React Native | Different codebase. |

## Validation

P1-M5 builds a debug APK in CI and runs it on a physical device; P2-M2 proves camera and WebRTC inside the WebView.

## Related

[android-and-capacitor](../../07-platforms-and-distribution/android-and-capacitor.md) · [ADR-008](adr-008-android-distribution-and-signing.md)
