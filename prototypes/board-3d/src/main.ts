import { BoardScene } from './board/BoardScene';
import { SAMPLE_HARBOURS, SAMPLE_PIECES, SAMPLE_TILES } from './board/sample-board';

const canvas = document.getElementById('board');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #board canvas');

const board = new BoardScene(canvas);
const modelled = await board.setBoard(
  { tiles: SAMPLE_TILES, pieces: SAMPLE_PIECES, harbours: SAMPLE_HARBOURS },
  import.meta.env.BASE_URL,
);
board.start();

const stats = document.getElementById('stats');
const params = new URLSearchParams(location.search);
if (stats && params.has('debug')) {
  setInterval(() => {
    stats.textContent = `${String(board.fps)} fps - models: ${modelled.length > 0 ? modelled.join(', ') : 'greybox'}`;
  }, 500);
}

document.getElementById('reset')?.addEventListener('click', () => {
  board.resetCamera();
});
const quality = document.getElementById('quality');
quality?.addEventListener('click', () => {
  const next = board.getQuality() === 'high' ? 'low' : 'high';
  board.setQuality(next);
  quality.textContent = `Quality: ${next}`;
});
window.addEventListener('resize', () => {
  board.resize();
});

// Test and screenshot hook: ?debug exposes the scene.
if (params.has('debug')) (window as unknown as { __board: BoardScene }).__board = board;
