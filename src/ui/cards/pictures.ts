import type { DevCardType } from '@/engine';

// The pictures of the development cards, made by tools/make-card-pictures.mjs. Bundled with the app and precached, so
// they work offline. Never inlined, so that each one has an address of its own.
const urls = import.meta.glob<string>('./pictures/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

export const cardPicture = (name: DevCardType | 'back' | 'frame-small' | 'frame-large') =>
  urls[`./pictures/${name}.webp`] ?? `missing/${name}`;

/** Fetches every picture before the first card shows. All of them, so it says nothing about who holds what. */
export function loadCardPictures(): void {
  for (const src of Object.values(urls)) new Image().src = src;
}
