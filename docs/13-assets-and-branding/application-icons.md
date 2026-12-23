# Application Icons and Splash Screens

> **Maturity:** Planning baseline v0.1 · **Area:** Assets · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Specify required icon and splash outputs for the PWA and the Android app, and how they are generated from one master.

## Master artwork

**Now (D-076):** `assets-src/icon/icon-master.png`, 1024 x 1024 with a transparent background: a painted island with a snowy mountain and sea in an ochre-gold hexagon. The owner made it with ChatGPT and chose it; the source and terms are in the [asset register](asset-register.csv). Its outline was cleaned of stray pixels before it was stored. It is a picture, not an SVG, so there is no `favicon.svg`.

**Still to make for Android (S1-M7, P6-M1):** separate foreground and background layers, and a single-colour version for themed icons.

## Outputs

| Target | Files | Notes |
|---|---|---|
| PWA manifest | 192x192 and 512x512 PNG (`purpose: any`), 512x512 PNG (`purpose: maskable`) | Maskable has full-bleed background |
| Favicon | 16x16, 32x32 and 48x48 PNG | Transparent; the mark fills the height |
| Apple touch icon | 180x180 PNG, opaque, no transparency | iOS adds its own mask; no rounded corners in the source |
| iOS splash (optional) | A set of launch images or a colour via `background_color` | Not made: an iPhone shows a plain start screen, then our own splash (D-095) |
| Android launcher | Adaptive icon: foreground + background layers (108dp canvas, safe zone 66dp), legacy PNGs for `mdpi` to `xxxhdpi`, round variant, monochrome layer (Android 13+) | Place in `android/app/src/main/res/mipmap-*` |
| Android splash | Capacitor splash screen: background colour + centred logo, light/dark variants | Android 12+ uses the system splash API with the adaptive icon; configure to match |
| Social/README image | 1200 x 630 PNG | For the release page |

## Generation

`npm run icons` runs `tools/make-icons.py` (Python 3 with Pillow, needed only when the icon changes, never for a build or in CI). It reads the master and writes every PNG in `public/icons/`. The favicons are transparent. The other icons are opaque, on `ocean-600`, with the mark at 88% of the height, or 66% for the maskable one, and use a 256-colour palette to stay small in the offline cache. There is no CI check yet that the outputs are up to date.

## Design rules

1. Recognisable at 48 px; no fine text; strong silhouette.
2. High contrast against both light and dark launchers.
3. Original mark: avoid the number-disc-on-hexagon arrangement that evokes the reference game ([legal-and-ip](../01-project-overview/legal-and-ip.md)).
4. Colours from the design tokens; work in monochrome.
5. Same mark in all outputs; version with the brand.

## Checks

- Manifest passes Lighthouse installability.
- Maskable icon verified with a maskable preview tool.
- Visual check on a physical iPhone Home Screen and an Android launcher with a round mask and a themed icon.
- File sizes small (each PNG under 30 KB where possible; the painted 512 px icons are about 100 KB and 58 KB).

## Related Documents

[brand-direction](brand-direction.md) · [pwa-overview](../07-platforms-and-distribution/pwa-overview.md) · [android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md)
