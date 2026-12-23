import type { MapShape } from '@/engine';

/** An example of the finished board for a drawn shape: another seed, another draw. */
export function MapPreview({ shape, seed }: { shape: MapShape; seed: string }) {
  return <div data-testid="map-preview" data-seed={seed} data-tiles={shape.tiles.length} />;
}
