# App Lifecycle and Keep-Awake

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

## Purpose

The game depends on live connections that phones are eager to kill. This document says how the app behaves across foreground, background, lock and kill, and how it keeps the host alive (F-06).

## Lifecycle events handled

| Event | Source | Handling |
|---|---|---|
| Foreground / visible | `visibilitychange`, `pageshow`, Capacitor `appStateChange` | Re-acquire wake lock; check heartbeat; request resync if away > 5 s |
| Background / hidden | `visibilitychange`, `pagehide`, Capacitor `appStateChange` | Log; host shows a warning on return; pause camera if active |
| Freeze / resume | `freeze`/`resume` page lifecycle | Same as hidden |
| Network change | `online`/`offline`, `RTCPeerConnection` state | Update connection indicators |
| Low battery | Battery API where present | Hint to plug in |
| Memory pressure / kill | none observable | Autosave makes it safe; rejoin handles clients |

All of these go through `platform.onForeground/onBackground` ([platform-abstraction](../02-architecture/platform-abstraction.md)).

## Keep the screen awake

| Platform | Approach |
|---|---|
| Web (Chrome, Android) | Screen Wake Lock API (`navigator.wakeLock.request('screen')`); re-request on `visibilitychange` because the lock is released when the page is hidden |
| iOS Safari tab | Wake Lock supported in recent versions for tabs |
| iOS standalone PWA | **Broken before iOS 18.4**; fixed in 18.4 (E-07). Below that, a documented fallback (a tiny hidden looping video, `NoSleep.js` technique) is INVESTIGATING and unreliable; otherwise instruct the user to set Auto-Lock to Never while hosting |
| Android APK | Keep-awake plugin or `FLAG_KEEP_SCREEN_ON` while a game/lobby screen is shown |

A **status indicator** on the host's lobby and game screens: "Screen kept awake" (green) or "Screen may turn off. Change Auto-Lock" (amber, with help link). When acquisition fails, the app does not pretend.

## Who needs what

| Role | Foreground required | Wake lock | Reason |
|---|---|---|---|
| Host | **Yes**, strictly | Yes | Hosts the state; losing it ends the live session |
| Client | Strongly recommended | Yes (so the screen does not sleep during others' turns) | Backgrounding drops the connection; rejoin needed |
| Hot-seat | Not needed beyond normal | Yes | Avoid sleeping mid-turn |

## Host return from background

If the host app was hidden: on return, the host runs a **health check**: for each client send `PING` and wait 3 s; those that respond are fine; the rest show offline and the game remains paused until they rejoin. A banner explains "You left the app for N seconds. Players may need to rejoin." Log entries record the event for diagnostics.

## Client return from background

On foreground: if the connection is alive (a `PONG` within 3 s), request resync and continue; if not, show **Rejoin**. The client keeps the rejoin record at all times.

## Camera lifecycle

Close the camera stream when leaving pairing screens, on `pagehide`, and on a timeout of 120 s; re-open on return. Never leave a stream open in the background (battery, privacy indicator).

## Android specifics

Foreground service is **not** used (it would imply background hosting and a notification; out of scope). Battery optimisation exemptions are not requested. If needed after testing, the hosting guide advises disabling battery saver.

## Measurements to take in the PoC (P2-M6)

| Measure | Why |
|---|---|
| How long the host's channels survive screen lock (10 s, 60 s, 5 min) on each OS | Sets expectations and messaging |
| Whether the wake lock holds for 60 min (iOS 17, 18.4+, 26; Android 10, 14) | Confirms minimum versions |
| Battery drain per hour while hosting with 3 clients | Hosting advice |
| Time to recover after app switch of 5 s | Tune thresholds |

## Related Documents

[disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md) · [host-lifecycle](../04-networking/host-lifecycle.md) · [ios-compatibility](ios-compatibility.md)
