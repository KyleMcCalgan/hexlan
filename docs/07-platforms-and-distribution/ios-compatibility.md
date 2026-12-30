# iOS Compatibility

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 2, 6 · **Last reviewed:** 2026-12-20

## Purpose

One place for everything iOS-specific: what works, what does not, and what to test.

## Environment

All browsers on iOS use WebKit. The installed PWA runs in a standalone WebKit web view with its own storage. Recommended minimum: **iOS 17 to join, iOS 18.4 or later to host** (OPEN Q-03). iPad is supported as a larger iPhone.

## Capability notes

| Area | Behaviour | Source | Design response |
|---|---|---|---|
| WebRTC data channels | Supported in Safari and standalone PWAs | | Core transport; validated in Phase 2 |
| Camera (`getUserMedia`) | Supported in standalone from iOS 13.4+; permission may be asked each launch | | Pairing explains why; denial handled |
| Real IP candidates | Hidden behind mDNS unless capture permission is held (E-02) | | Pairing mode keeps camera active |
| QR detection | `BarcodeDetector` disabled by default in Safari (E-14) | | Bundled WASM decoder |
| Wake Lock | Broken in standalone web apps until **iOS 18.4** (E-07) | | Minimum for hosts; below that the lobby says so and names the settings (D-124) |
| Background execution | Networking suspended soon after leaving the app (E-08) | | Host foreground, rejoin |
| Storage | IndexedDB available; eviction risk (E-09) | | `persist()`, export, status |
| Install | Add to Home Screen only; iOS 26 default-web-app behaviour (E-10) | | Guide, detect standalone |
| Local Network permission | Native apps get a prompt; Safari WebRTC behaviour on local IPs must be observed | | Phase 2 observation; re-run each major iOS |
| Hotspot | Personal Hotspot gives the iPhone `172.20.10.1/28`; client limit about 5 (low confidence, E-05) | | Test; document |
| Audio | Requires a user gesture to start; follows the silent switch for some APIs | | Unlock on first tap |
| Vibration | `navigator.vibrate` not supported | | Haptics no-op on iOS |
| Fullscreen | Not needed (standalone) | | |
| Orientation lock | Not supported | | UI works in both |
| File download | Share sheet / Files; Blob downloads work in standalone with caveats | | Export uses share where available |
| Clipboard | Needs user gesture | | Copy buttons |
| Safe areas | Notch, Dynamic Island, home indicator | | `env(safe-area-inset-*)` |
| Pull-to-refresh / overscroll | Rubber-band in Safari tabs; standalone differs | | `overscroll-behavior`, prevent gestures on board |
| Dark mode | OS-driven | | Theme tokens support later |

## Seen on a device

iPhone 13 Pro Max, iOS 17.6.1, installed app, 2026-12-30: joining in one room failed, online play connected and later dropped ([PF-30](../12-project-management/playtest-feedback.md#pf-30-first-test-on-an-iphone)). Older Safari also starts every button with `align-items: flex-start`; `src/app/styles.css` sets it back, because Playwright's WebKit is too new to show it.

## Known WebKit pitfalls to test

1. Data channel `negotiated: true, id: 0` in both roles.
2. Reconstructed SDP acceptance (attribute ordering, `a=max-message-size`).
3. `setRemoteDescription` timing with no STUN: gathering completes quickly or sits at 2 s.
4. A video element must be `playsinline` and muted for the scanner.
5. Camera released when navigating between scan screens (leaks cause permission glitches).
6. The standalone PWA is killed in the background more aggressively than Safari: resume logic must not assume warm state.
7. Memory pressure with a camera plus WASM decoder on older iPhones (iPhone SE class): cap scanner resolution at 640 x 480.

## Test devices and versions

Minimum two physical iPhones: one on the minimum supported iOS (17.x), one on the latest (18.4+/26). Simulator is not sufficient: it cannot test camera, hotspot or sleep ([real-device-testing](../09-testing-and-quality/real-device-testing.md)).

## User guidance (in-app)

Install steps with pictures; "Keep the screen on and the app open while hosting"; "If your iPhone is the hotspot, expect fewer players than on Android"; "Allow the camera when asked".

## Related Documents

[pwa-overview](pwa-overview.md) · [app-lifecycle-and-keep-awake](app-lifecycle-and-keep-awake.md) · [platform-compatibility](../04-networking/platform-compatibility.md) · [evidence-log](../00-review/evidence-log.md)
