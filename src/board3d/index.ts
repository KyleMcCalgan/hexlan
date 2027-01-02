// The 3D board renderer (ADR-011). Draws plain data and knows no game rules. It pulls in three.js, so the app
// loads it with import(), never with a static import; the prototype in prototypes/board-3d uses the same files.
export { BoardScene, TILE_TOP } from './BoardScene';
export type { BoardSceneOptions, ModelReport, Quality } from './BoardScene';
export { HIDDEN_NUMBER } from './layout';
export { bundledModel } from './models';
export type { ModelUrl } from './assets';
export type { ScreenPoint, ScreenRect } from './framing';
export type { BoardData, BoardTile, Harbour, HexCoord, Piece, SeaSpace, Terrain } from './layout';
