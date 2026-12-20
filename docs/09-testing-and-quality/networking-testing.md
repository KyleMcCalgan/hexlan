# Networking Testing

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

## Purpose

Test the networking stack in layers: what can be automated, what needs two browsers on one machine, and what only real phones can show.

## Layers

| Level | What | Where | Automated? |
|---|---|---|---|
| L1 | Codec, message schemas, version logic, token logic | Vitest | Yes |
| L2 | Host/client sessions over the **in-memory transport** with fault injection | Vitest | Yes |
| L3 | Two real browser contexts doing real WebRTC on loopback/LAN with the **text-paste** signalling | Playwright (Chromium; WebKit when stable) | Yes (limited) |
| L4 | Real phones: QR scanning, cameras, hotspots, lifecycle | Devices | No (scripted manual, results logged) |

L3 uses Playwright with two browser contexts and fake media (`--use-fake-device-for-media-stream`) to exercise pairing code paths including the camera-active mode in Chromium. It proves the code runs, **not** that phones can connect.

## Fault-injection transport (L2)

`FaultyTransport` wraps the in-memory transport and can: delay (fixed/random), drop messages, duplicate, reorder (to simulate bugs), cut the connection, stall (no delivery for N ms), and limit message size. Scenarios:

| Scenario | Expectation |
|---|---|
| 5% drop (simulating a bug; real channel is reliable) | Version gaps trigger resync; final views equal |
| Duplicate `ACTION` | Idempotent response |
| Connection cut mid-turn | Presence offline in 15 s; pause; rejoin restores |
| 500 ms latency | UI waits; no double actions |
| Slow client | Host does not block; stale presence dropped |
| Malformed messages (fuzz) | Dropped, counted, no crash; repeated abuse disconnects |
| Oversize message | Dropped at the receiver and never sent by the sender |
| Wrong protocol/rules version | `REJECT` with the right code |
| Two clients claim one seat | One wins; other rejected |
| Old/forged seat token | `BAD_TOKEN`, rate-limited |

## Contract tests

One suite runs identically against `LocalSession` and `HostSession` + `ClientSession` ([session-abstraction](../02-architecture/session-abstraction.md)); every game-level behaviour is asserted from the client's view.

## Adversarial client tests (P5-M4)

A scripted malicious client sends: actions for another seat, out-of-turn actions, illegal actions, replayed `actionId`s, enormous payloads, deeply nested JSON, prototype-pollution keys (`__proto__`), non-UTF-8 text, floods at 1,000 messages/s, handshake abuse. The host must remain correct and responsive; the attacker is disconnected; no other seat's data is leaked.

## Real-device tests (L4)

Specified in [poc-plan](../04-networking/poc-plan.md) and [real-device-testing](real-device-testing.md). Each run records: date, devices (model, OS, browser/WebView versions), network (router model or hotspot owner), cell, attempt number, timings, result, failure code, notes; stored in `docs/04-networking/poc-results/`.

## Metrics collected in every networked test

Pairing time (offer shown → joined), scan durations, candidate types, RTT p50/p95/p99 from heartbeats, messages per minute and bytes, reconnect (rejoin) duration, disconnections per hour, memory trend.

## Soak test

60 minutes, one host and three clients playing scripted bot moves at human pace (one action per 5 to 20 s), automatic periodic checks of view hashes. Pass: no unrecovered disconnection, p95 RTT under 150 ms, memory growth under 50 MB, zero desyncs.

## Tools

`tools/net-harness` (simple pages/CLI to run scripted bots through real transport), packet/diagnostic export from the diagnostics screen, `chrome://webrtc-internals` and Safari Web Inspector for debugging, `adb logcat` for Android.

## Related Documents

[testing-strategy](testing-strategy.md) · [message-protocol](../04-networking/message-protocol.md) · [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md)
