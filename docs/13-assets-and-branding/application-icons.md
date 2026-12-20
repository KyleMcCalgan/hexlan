# Application Icons and Splash Screens

> **Maturity:** Planning baseline v0.1 · **Area:** Assets · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Specify required icon and splash outputs for the PWA and the Android app, and how they are generated from one master.

## Master artwork

One square SVG master (1024 x 1024) with the logo mark centred inside a **safe zone** of 66% (so adaptive and maskable crops never clip it), plus a flat background layer. Provide:
- `icon-foreground.svg` (mark only, transparent),
- `icon-background.svg` (flat colour or simple pattern),
- `icon-monochrome.svg` (single colour, for Android themed icons).

A **placeholder** icon (a simple geometric mark clearly not the final brand, colours from tokens) is created in P1-M3 so the walking skeleton is installable; the real icon replaces it in P6-M1.

## Outputs

| Target | Files | Notes |
|---|---|---|
| PWA manifest | 192x192 and 512x512 PNG (`purpose: any`), 512x512 PNG (`purpose: maskable`) | Maskable has full-bleed background |
| Favicon | `favicon.svg` and 32x32 PNG | |
| Apple touch icon | 180x180 PNG, opaque, no transparency | iOS adds its own mask; no rounded corners in the source |
| iOS splash (optional) | A set of launch images or a colour via `background_color` | Pure colour is acceptable; fancy splash is COULD |
| Android launcher | Adaptive icon: foreground + background layers (108dp canvas, safe zone 66dp), legacy PNGs for `mdpi` to `xxxhdpi`, round variant, monochrome layer (Android 13+) | Place in `android/app/src/main/res/mipmap-*` |
| Android splash | Capacitor splash screen: background colour + centred logo, light/dark variants | Android 12+ uses the system splash API with the adaptive icon; configure to match |
| Social/README image | 1200 x 630 PNG | For the release page |

## Generation

**P1-M3 choice:** the placeholder icons are drawn by `tools/make-icons.mjs` with no dependencies (a hexagon ring and a diamond, 4x4 supersampled, minimal PNG encoder), written to `public/`; run `npm run icons`. It was chosen to avoid adding `sharp` (bundled LGPL libvips) or `resvg` (MPL-2.0) for a throwaway asset. P6-M1 revisits the tool when the real SVG master exists. The CI icon check described below is not in place yet.

`tools/make-icons` (Node, `sharp` or `resvg`) reads the master SVGs and writes all sizes deterministically; run in CI to verify outputs are up to date (`git diff --exit-code`). Capacitor's `@capacitor/assets` may be used for Android and iOS resource generation if it fits; record the choice in P1-M3.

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
- File sizes small (each PNG under 30 KB where possible).

## Related Documents

[brand-direction](brand-direction.md) · [pwa-overview](../07-platforms-and-distribution/pwa-overview.md) · [android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md)
