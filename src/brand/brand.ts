// The ONLY place with product name and brand strings (ADR-009, D-032).
// "Hexlan" is a codename. A rebrand is a change to this file plus an asset swap.
export const BRAND = {
  name: 'Hexlan',
  shortName: 'Hexlan',
  tagline: 'Island trading for friends in one room',
  codename: true,
  /** Stable web-app identity in the manifest (docs/07-platforms-and-distribution/pwa-overview.md). */
  manifestId: 'hexlan',
  /** Placeholder colours; keep in step with src/app/styles.css and tools/make-icons.mjs. */
  themeColor: '#1f2a33',
  backgroundColor: '#f4efe3',
} as const;
