# Real-Device Testing

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** 1, 2, 5, 6 · **Last reviewed:** 2026-12-20

## Purpose

A repeatable procedure for the tests that emulators and browsers cannot do. Required because camera, hotspots, sleep, install flows and storage eviction behave differently on real phones.

## Device inventory (D-034, D-037; OS versions PROVISIONAL, fill in)

| ID | Platform | Model | OS | Browser / WebView | Role | Owner |
|---|---|---|---|---|---|---|
| A1 | Android | Samsung Galaxy S22 | not yet recorded | Chrome / WebView | primary; performance reference (D-037) | owner |
| A2 | Android | | 10 to 12 | | older / low-end | |
| I1 | iPhone | iPhone 13 (borrowed from the owner's partner) | not yet recorded | Safari / PWA | primary; performance reference (D-037); formal iPhone results | partner (borrowed) |
| I2 | iPhone | | 17.x | Safari / PWA | older | |
| T1 | iPad | iPad 10th generation | not yet recorded | Safari / PWA | early PWA install checks only; not an iPhone result | owner |
| X1 | any | | | | 4th device for soak | |

At least **two Android and two iPhones** before Gate G2. **Current gap (D-034): one Android, one borrowed iPhone, one iPad.** The A2 and I2 rows are empty; raise this before Phase 2 starts. Record exact versions on every run; keep devices on fixed OS versions during a test campaign.

## When to run

| Trigger | Scope |
|---|---|
| P1-M5 | Install, offline launch, update, version display |
| P2 | Full PoC matrix ([poc-plan](../04-networking/poc-plan.md)) |
| Each phase gate G4 to G6 | Smoke + lifecycle |
| Any OS major release (iOS, Android) | Re-run the pairing matrix (E-03, E-04, E-12 may change behaviour) |
| Release candidate | Full checklist below |

## Preparation checklist

- [ ] All devices charged; Auto-Lock set to "Never" or 5 min (record); battery saver off
- [ ] Wi-Fi router with WAN unplugged (offline), plus a client-isolation network for the negative control
- [ ] Hotspots tested at least once independent of the app (two phones can ping/browse each other)
- [ ] App installed fresh from the candidate build (PWA via Add to Home Screen; APK via sideload)
- [ ] Notification do-not-disturb on; other apps closed; VPNs off
- [ ] A results sheet ready ([networking-testing](networking-testing.md) columns)

## Procedures

### R1 Install and offline
1. Fresh install (iPhone: Safari → Add to Home Screen; Android: install APK).
2. Launch online, wait for "Ready to play offline".
3. Airplane mode (or Wi-Fi without internet), kill the app, relaunch: it starts; hot-seat game playable.
4. Check About: version, build, protocol, rules.

### R2 Pairing (per matrix cell)
Host creates a game; each client joins by QR; note attempt time and result; repeat for the number of attempts specified. Include camera permission denial and the text fallback once per device.

### R3 Play session
Play a full game of at least 30 turns with 4 devices (or 3), mixed platforms, host rotating between iOS and Android across runs; verify: views consistent, no leaks (spot check the clients' hands and the log), trades, robber, dev cards, awards, victory.

### R4 Lifecycle
For client and for host: lock the screen 10 s, 60 s, 5 min; switch apps 5 s and 60 s; incoming call/notification; airplane toggle 5 s; Wi-Fi toggle; hotspot toggle (if owner); kill the app; low-battery state. Record behaviour and recovery path (auto, rejoin, resume).

### R5 Storage
Create saves; kill; relaunch; export and import a save across platforms; (iOS) check persistence status; (Android) clear cache but not data.

### R6 Accessibility spot-check
VoiceOver and TalkBack navigate the home, lobby and a game turn; 150% text; colour-blind simulation on screenshots; reduced motion.

### R7 Performance
Frame rate when panning/zooming the board; time to first interaction; battery drop over 30 minutes of hosting; memory/thermal notes.

## Recording and evidence

- One Markdown file per campaign in `docs/04-networking/poc-results/` (PoC) or `docs/09-testing-and-quality/reports/` (others) with the tables above.
- Attach photos/screen recordings (kept outside the repository, linked) for failures.
- Each failure gets a risk-register or issue entry with the device matrix cell.

## Pass criteria

Defined per milestone in [acceptance-criteria](acceptance-criteria.md). Anything not demonstrated on a real device is recorded as **UNVERIFIED**, not PASS.

## Related Documents

[poc-plan](../04-networking/poc-plan.md) · [offline-testing](offline-testing.md) · [app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md)
