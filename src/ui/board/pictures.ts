import type { GameView } from '@/engine';

// The pictures of the flat board, taken from the 3D models (tools/make-tile-pictures.mjs). Bundled with the app and
// precached, so the board works offline. Never inlined, so that each one has an address of its own.
const urls = import.meta.glob<string>('./pictures/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

type Terrain = GameView['board']['hexes'][string]['terrain'];
const TERRAIN: Record<Terrain, string> = {
  forest: 'timber',
  pasture: 'fleece',
  fields: 'grain',
  hills: 'clay',
  mountains: 'stone',
  desert: 'barren',
  gold: 'gold',
  unknown: 'fog',
};

const picture = (name: string) => urls[`./pictures/${name}.webp`] ?? `missing/${name}`;

/** A tile as it stands on the board, or turned a quarter with a turned board. */
export const terrainPicture = (terrain: Terrain, turned: boolean) =>
  picture(`${TERRAIN[terrain]}${turned ? '-turned' : ''}`);
/** A dock with its blank sign, pointing this way (degrees clockwise from east, a multiple of 30). */
export const harbourPicture = (angle: number) => picture(`harbour-${angle}`);
export const robberPicture = () => picture('robber');
export const piratePicture = () => picture('pirate');
