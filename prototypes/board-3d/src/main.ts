import { BoardScene } from './board/BoardScene';
import { SAMPLE_HARBOURS, SAMPLE_PIECES, SAMPLE_TILES } from './board/sample-board';

const canvas = document.getElementById('board');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #board canvas');

const board = new BoardScene(canvas);
const report = await board.setBoard(
  { tiles: SAMPLE_TILES, pieces: SAMPLE_PIECES, harbours: SAMPLE_HARBOURS },
  import.meta.env.BASE_URL,
);
await board.setRobber(SAMPLE_TILES.find((t) => t.token === null) ?? null);
board.start();

const stats = document.getElementById('stats');
const params = new URLSearchParams(location.search);
if (stats && params.has('debug')) {
  board.continuous = true;
  setInterval(() => {
    const parts = [
      report.terrain.length > 0 ? `terrain ${report.terrain.join(',')}` : 'terrain greybox',
      report.tokens ? 'tokens' : 'tokens greybox',
      report.pieces.length > 0 ? `pieces ${report.pieces.join(',')}` : 'pieces greybox',
      report.environment.length > 0 ? `env ${report.environment.join(',')}` : 'no island',
    ];
    stats.textContent = `${String(board.fps)} fps - ${String(board.drawCalls)} draws - ${String(Math.round(board.triangles / 1000))}k tris - ${parts.join(' - ')}`;
  }, 500);
}

document.getElementById('reset')?.addEventListener('click', () => {
  board.resetCamera();
});
const quality = document.getElementById('quality');
quality?.addEventListener('click', () => {
  const next = board.getQuality() === 'high' ? 'low' : 'high';
  board.setQuality(next);
  quality.textContent = next === 'high' ? 'Mode: Detailed' : 'Mode: Fast';
});
window.addEventListener('resize', () => {
  board.resize();
});

// Test and screenshot hook: ?debug exposes the scene.
if (params.has('debug')) (window as unknown as { __board: BoardScene }).__board = board;
