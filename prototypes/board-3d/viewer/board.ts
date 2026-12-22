// Viewer 2: the whole mixed board on a plain blue background, without the island. Built by scripts/viewer/build.mjs.
import { BoardScene } from '../../../src/board3d/BoardScene';
import type { HexCoord } from '../../../src/board3d/layout';
import { SAMPLE_HARBOURS, SAMPLE_PIECES, SAMPLE_TILES } from '../src/sample-board';
import { button, element } from './ui';

const board = new BoardScene(element('view') as HTMLCanvasElement);
await board.setBoard({ tiles: SAMPLE_TILES, pieces: SAMPLE_PIECES, harbours: SAMPLE_HARBOURS }, (path) => `assets/${path}`);
// The robber starts on the empty tile and can be walked over a few numbered ones.
const STOPS: HexCoord[] = [{ q: 0, r: 0 }, { q: -1, r: 1 }, { q: 1, r: 0 }, { q: 0, r: 1 }, { q: 0, r: 2 }, { q: -2, r: 1 }];
let stop = 0;
await board.setRobber(STOPS[0] ?? null);
board.start();
window.addEventListener('resize', () => { board.resize(); });

function toggle(names: string[]): (on: boolean) => void {
  return (on) => {
    for (const name of names) {
      const part = board.scene.getObjectByName(name);
      if (part) part.visible = on;
    }
    board.invalidate();
  };
}
const tools = element('tools');
button(tools, 'Show numbers', toggle(['tokens', 'robber-number']), true);
button(tools, 'Pieces', toggle(['pieces', 'robber']), true);
button(tools, 'Ports', toggle(['harbours']), true);
button(tools, 'Move robber', () => {
  stop = (stop + 1) % STOPS.length;
  void board.setRobber(STOPS[stop] ?? null);
});
const mode = button(tools, 'Mode: Detailed', () => {
  const next = board.getQuality() === 'high' ? 'low' : 'high';
  board.setQuality(next);
  mode.textContent = next === 'high' ? 'Mode: Detailed' : 'Mode: Fast';
});
button(tools, 'Reset view', () => { board.resetCamera(); });
document.body.dataset.ready = 'true';
