# Evidence Log

> **Maturity:** Planning baseline v0.1 · **Area:** Review · **Phases:** 0, 2 · **Last reviewed:** 2026-12-20

## Purpose

Record every external fact the plan relies on, where it came from, how much to trust it, and how to re-check it. Future agents must **re-verify** anything marked "re-verify in Phase 2" before building on it. Platform behaviour changes with OS releases.

All sources were retrieved on **2026-12-20**.

Confidence: **High** = official documentation. **Medium** = credible engineering sources or bug trackers. **Low** = single anecdotal report. **Measured** = produced by this project.

| ID | Claim | Source | Confidence | Used by |
|---|---|---|---|---|
| E-01 | Chromium replaces private IPs in ICE host candidates with mDNS `.local` names, except for pages that hold getUserMedia (camera or microphone) permission. | [discuss-webrtc PSA](https://groups.google.com/g/discuss-webrtc/c/6stQXi72BEU), [IETF draft](https://www.ietf.org/archive/id/draft-ietf-mmusic-mdns-ice-candidates-03.html) | High | F-03, [ice-and-connectivity](../04-networking/ice-and-connectivity.md) |
| E-02 | WebKit does not hand host candidates to JavaScript unless capture permission exists; without it Safari uses mDNS names that only work between local peers. | [WebKit 189503](https://bugs.webkit.org/show_bug.cgi?id=189503), [WebKit 236357](https://bugs.webkit.org/show_bug.cgi?id=236357), [WebKit 174500](https://bugs.webkit.org/show_bug.cgi?id=174500) | Medium (bug-tracker threads of varying age; **re-verify** on current iOS) | F-03 |
| E-03 | On macOS 26+, any RTCPeerConnection triggers the OS Local Network prompt because of mDNS unless getUserMedia was used first. This permission is not yet withheld from websites. | [W3C public-webrtc, 2026-05](https://lists.w3.org/Archives/Public/public-webrtc/2026May/0010.html) | Medium | Risk R-09 |
| E-04 | Chrome's Local Network Access prompt does not yet cover WebRTC, but gating WebRTC is planned. | [Chrome blog](https://developer.chrome.com/blog/local-network-access), [blink-dev intent](https://groups.google.com/a/chromium.org/g/blink-dev/c/CDy8LAs-DoA) | High (status may have moved) | R-09 |
| E-05 | iPhone Personal Hotspot uses the `bridge100` interface, subnet 172.20.10.1/28. Device limits depend on model and carrier; about 5 is typical. | [developer log](https://github.com/vincenzobpt/MOTO-HUB-IOS-releases/issues/1), [Apple forum](https://discussions.apple.com/thread/250393935) | Low-Medium | F-05, [platform-compatibility](../04-networking/platform-compatibility.md) |
| E-06 | One native Android app found that the hotspot AP interface was visible to Java networking but not to libwebrtc candidate gathering. (Native library, not WebView.) | [issue #21](https://github.com/Dinesh210805/aura-android-use/issues/21) | Low | F-05 |
| E-07 | Screen Wake Lock works in iOS Safari 16.4+, but did not work in installed home-screen web apps until iOS 18.4. | [Progressier](https://progressier.com/pwa-capabilities/screen-wake-lock), [WebKit 254545](https://bugs.webkit.org/show_bug.cgi?id=254545) | Medium | F-06 |
| E-08 | iOS suspends apps shortly after backgrounding; low-level networking stops. Web sockets were observed closing after 10+ seconds in background. | [Apple forum 799259](https://developer.apple.com/forums/thread/799259), [WebKit 308073](https://bugs.webkit.org/show_bug.cgi?id=308073) | Medium | F-06 |
| E-09 | Safari 17+: a Home Screen web app has the same origin quota as the browser; eviction rules apply; persistent storage mode is supported. The 7-day cap applies to Safari tabs, and installed web apps keep their own days-of-use counter. Some bug reports claim deletions anyway. | [WebKit storage policy](https://webkit.org/?p=14403), [The Register](https://www.theregister.com/2020/03/26/apple_relax_were_not_totally/), [WebKit 232302](https://bugs.webkit.org/show_bug.cgi?id=232302) | Medium (conflicting) | F-16 |
| E-10 | iOS 26: every site added to the Home Screen opens as a web app by default (user can turn it off). | [iDownloadBlog](https://www.idownloadblog.com/?p=1042117) | Medium | [ios-compatibility](../07-platforms-and-distribution/ios-compatibility.md) |
| E-11 | Android developer verification: applies to certified Android devices; starts September 2026 in a few countries, global in 2027; free limited-distribution account for students and hobbyists (up to 50 devices, no fee, no government ID); US$25 full account; advanced install flow for unverified apps; sideloading by verified developers remains. | [Google support](https://support.google.com/android-developer-console/answer/16561738), [Android Developers Blog](https://android-developers.googleblog.com/2026/03/android-developer-verification.html) | High (details still evolving) | F-08, ADR-008 |
| E-12 | Android 17 (API 37): local-network access needs `ACCESS_LOCAL_NETWORK` for apps targeting 37+; apps targeting lower SDKs with INTERNET get an implicit grant. | [Android docs](https://developer.android.com/privacy-and-security/local-network-permission) | High | F-09 |
| E-13 | Capacitor 8: minSdk 24, compile/target SDK 36, Node 22+, JDK 21, AGP 8.13, Android Studio Otter 2025.2.1+. | [Capacitor 8 update guide](https://capacitorjs.com/docs/updating/8-0), [Capgo troubleshooting](https://capgo.app/blog/troubleshooting-capacitor-android-build-errors/) | High | F-22, [development-setup](../10-development-and-workflow/development-setup.md) |
| E-14 | Safari on iOS: Barcode Detection API is "disabled by default" (feature flag only). A ZXing WASM polyfill exists; its `.wasm` file must be self-hosted for offline use. | [caniuse](https://caniuse.com/mdn-api_barcodedetector_barcodedetector), [barcode-detector polyfill](https://www.Github.com/Sec-ant/barcode-detector) | High / Medium | F-17 |
| E-15 | Android WebView: getUserMedia needs the CAMERA manifest permission, the runtime permission, **and** a WebChromeClient `onPermissionRequest` handler. | [Google sample](https://github.com/googlesamples/android-permissionrequest) | High | F-18 |
| E-16 | vite-plugin-pwa 1.3.0 adds Vite 8 peer-dependency support. | [release notes](https://newreleases.io/project/npm/vite-plugin-pwa/release/1.3.0) | Medium | F-22 |
| E-17 | `RTCSctpTransport.maxMessageSize` is supported in Chrome 76+ and Safari 15.4+. Historic cross-browser interop problems with large messages. | [caniuse](https://caniuse.com/mdn-api_rtcsctptransport_maxmessagesize), [Mozilla WebRTC blog](https://blog.mozilla.org/webrtc/large-data-channel-messages) | High | [message-protocol](../04-networking/message-protocol.md) |
| E-18 | Prior art for QR-only WebRTC signalling: a naive approach needs several QR codes (about 3.8 KB SDP); the QWBP protocol cuts the payload to roughly 55-100 bytes using a binary format and derived ICE credentials. | [QWBP spec](https://magarcia.github.io/qwbp/spec.html), [write-up](https://magarcia-io.pages.dev/air-gapped-webrtc-breaking-the-qr-limit), [naive example](https://lilting.ch/en/articles/webrtc-qr-signaling) | Medium | F-04, ADR-006 |
| E-19 | Game mechanics are not copyrightable; written rules, art and board design may be; names are protected by trademark. The rights holder of the reference game has a history of enforcement against clones. | [ABA Landslide](https://www.americanbar.org/groups/intellectual_property_law/publications/landslide/2014-15/march-april/not-playing-around-board-games-intellectual-property-law/), Techdirt, 22 Feb 2011, article on takedowns of clones of voldemort (URL withheld from this public repo because its slug names the game; ask the owner or search the headline), [EU IP Helpdesk](https://intellectual-property-helpdesk.ec.europa.eu/news-events/news/board-games-revival-and-its-intellectual-property-challenge-pt-1-2023-11-06_en) | Medium. **Not legal advice.** | F-10 |
| E-20 | QR capacity by payload size, representative SDP size, compact-payload size, board topology counts, token-placement acceptance rates. | [evidence/measure_payloads.py](evidence/measure_payloads.py) | Measured. SDP is a hand-built sample; re-measure with real captures in Phase 2. | F-04, [board-generation](../03-game-engine/board-generation.md) |

## Key measured values (E-20)

| Quantity | Value |
|---|---|
| Representative raw offer SDP | 686 B, QR v21 (101 modules) at ECC M |
| Same, raw-deflate | 442 B, QR v16 (81 modules) |
| Compact payload (3 IPv4 candidates) | 94 B, QR v6 (41 modules) at ECC M |
| Radius-2 board | 19 hexes, 54 vertices, 72 edges, 30 coastal edges, 42 adjacent hex pairs |
| Number tokens | 18 tokens, 58 pips total |
| Random placement with no adjacent 6/8 | 13.66% accepted, about 7.3 tries per board |
| Same, plus no equal numbers adjacent | 2.50% accepted, about 40 tries per board |

## Evidence still to collect (Phase 2)

- Real SDP captures from Chrome, Android WebView and iOS Safari (sizes, candidate types, ice-ufrag/pwd lengths).
- Whether mDNS or raw IP candidates appear on each platform with and without live camera capture.
- Whether the hotspot owner's own interface appears as a host candidate on Android and iOS.
- Wake-lock behaviour on the actual test iPhones.

## Related Documents

[architecture-review.md](architecture-review.md) · [poc-plan.md](../04-networking/poc-plan.md) · [risk-register.md](../12-project-management/risk-register.md)
