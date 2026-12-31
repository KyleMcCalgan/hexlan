# ICE and Connectivity

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2 · **Last reviewed:** 2026-12-20

## Purpose

Explain which network conditions allow two phones to connect with no internet, what we do about the ones that do not, and what the PoC must measure. Most of the project's technical risk lives here.

## What ICE does on a LAN

Each side lists its own IP addresses and ports (host candidates), sends them through the QR, and then tries pairs until one works. With no STUN/TURN, only host candidates exist. This works when the two devices can reach each other's IP directly on one network.

## Network scenarios

| # | Scenario | Expected | Notes |
|---|---|---|---|
| N1 | All phones on one home or venue Wi-Fi router (no isolation) | Works | Typical |
| N2 | Router with **client/AP isolation** (guest Wi-Fi, some cafes, hotel Wi-Fi) | **Fails**: devices cannot see each other | Not fixable in the app. When checks were sent and nothing came back, both phones suggest the same Wi-Fi, a hotspot or online play (D-126) |
| N3 | **Android** phone hotspot, others joined to it | Probably works; host on the hotspot owner is the lowest-risk case | PoC; E-06 reports a case where the AP interface was invisible to native WebRTC |
| N4 | **iPhone** Personal Hotspot, others joined | Probably works; limited clients; iPhone as host or client | PoC; E-05 (about 5 clients, low confidence) |
| N5 | Hotspot owner is a **client**, not the host | Works in principle; the hotspot owner's interface address must appear among its candidates | PoC; the single most important test |
| N6 | Offline Wi-Fi router with no uplink | Works | The best home setup |
| N7 | Wi-Fi with VPN active on a phone | Risky: VPN interfaces confuse candidates | Warn the user; disable VPN |
| N8 | Mobile data on, Wi-Fi hotspot | Fine if Wi-Fi interface is used | Android may prefer cellular for some traffic; test |
| N9 | Devices on different subnets (VLANs, mesh Wi-Fi with separate SSIDs) | Fails | Same-SSID, same-subnet only |
| N10 | IPv6-only or IPv4 link-local (169.254) | Possible | Candidate filter includes them as low priority; test |

## Known behaviours to design around

### mDNS-obfuscated candidates (F-03)

Chromium and WebKit replace local IP addresses with random `<uuid>.local` names unless the page has an **active media capture permission** (E-01, E-02). The remote side must resolve `<uuid>.local` through multicast DNS, which some networks and OS versions block, and which on macOS 26 triggers a local-network prompt (E-04).

Mitigation: **pairing mode** keeps the camera stream active during gathering, so candidates contain real IPv4 addresses. The PoC measures this on every browser; if a browser still returns mDNS candidates, the codec carries them in the mDNS form and the PoC records the success rate.

### Hotspot owner as host or client

A phone acting as a Wi-Fi access point has an AP interface (Android typically `wlan1` or `ap0`, address like `192.168.43.1` or `10.x.x.1`; iPhone `bridge100`, `172.20.10.1`, E-05). Browsers enumerate local interfaces to build host candidates. It is **not guaranteed** that the AP interface is enumerated in a WebView or Safari (E-06). If it is missing, the hotspot-owner device cannot be reached or cannot offer a path.

Test variants (host × client × hotspot owner) and the **Android native helper** fallback are in [poc-plan](poc-plan.md) and [platform-compatibility](platform-compatibility.md). The helper would read interface addresses natively and add synthetic host candidates for the AP interface to the QR payload (the peer needs only a reachable IP and the matching port, which the browser's UDP port for ICE is not known to the helper; ports of synthetic candidates are therefore a hard problem. Mark the helper INVESTIGATING and prefer solutions that keep the browser-generated candidates).

### Local network permission

Android 17 introduces `ACCESS_LOCAL_NETWORK`; it applies when the app targets API 37 or higher, otherwise an implicit grant applies (E-12, F-09). Chrome plans local network access prompts that may eventually cover WebRTC (E-03). iOS shows a Local Network prompt for some native local-network use; behaviour for Safari WebRTC data channels must be observed on real devices.

**Action:** every OS major release triggers the full PoC matrix again ([real-device-testing](../09-testing-and-quality/real-device-testing.md)).

### Background and sleep

A phone that locks its screen or switches app may suspend network sockets; on iOS this is aggressive (E-08). The **host must be kept in the foreground** with the screen on; clients also should, but their loss is recoverable by rejoin ([app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md)).

## Candidate filtering rules

1. Keep UDP host candidates only.
2. Prefer IPv4 private ranges (192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12) over link-local (169.254/16). When there is a private address, leave out public ones: on a phone they belong to the mobile network (D-126).
3. Include IPv6 if there is no IPv4 (at most two), or **one** address as a second way when there are at most two IPv4 (D-126; flag bit set). Never link-local IPv6 beside IPv4, and addresses from fc00::/7 last, because a VPN often has one.
4. Remove loopback, unspecified, and docker/VPN-like patterns when detectable (e.g. 10.8.x tunnels is **not** safe to guess; do not filter by guesswork, only by type and range).
5. Cap at 3 (default) so the QR stays at version 6; if more than 3 distinct private IPv4 addresses exist, keep those sharing a /24 with the other side's candidates once known (not at OFFER time) or order by interface type (Wi-Fi first) if the platform exposes it; otherwise keep the first three by priority.

## Diagnostics (REQ-NET-16, REQ-NET-17)

The diagnostics screen shows: local candidate list with types, `iceGatheringState`, `iceConnectionState`, selected candidate pair, round-trip time from the heartbeat, data channel state, bytes sent, browser and OS, whether camera permission was held during gathering, and a "copy report" button (no secrets). A failed pairing automatically produces a one-line likely cause using this table:

| Observation | Likely cause | Suggested action |
|---|---|---|
| No candidates | Not on a network | Join Wi-Fi or enable hotspot |
| Only `.local` candidates | Camera permission missing | Allow camera; retry |
| Candidates found, ICE `failed` within 15 s | AP isolation, wrong network, VPN | Use a hotspot; disable VPN |
| Candidates on different subnets | Devices on different networks | Join the same Wi-Fi |

## Constraints and Limitations

Some networks cannot be made to work; the app must say so clearly rather than loop. The documentation for players recommends: **one phone creates a hotspot** or use a home Wi-Fi without guest isolation ([tutorial-and-help](../06-application-features/tutorial-and-help.md)).

## Testing and Validation

[poc-plan](poc-plan.md) test matrix; [networking-testing](../09-testing-and-quality/networking-testing.md).

## Related Documents

[webrtc-architecture](webrtc-architecture.md) · [platform-compatibility](platform-compatibility.md) · [evidence-log](../00-review/evidence-log.md)
