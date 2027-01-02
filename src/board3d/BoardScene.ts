import * as THREE from 'three';
import type { ModelUrl } from './assets';
import { BoardCamera } from './BoardCamera';
import { extentOf, shadowBox, type Extent } from './extent';
import type { ScreenPoint, ScreenRect } from './framing';
import { DROP_HEIGHT, DROP_MS, dropAt } from './drop';
import { Dust } from './Dust';
import { FogLift } from './FogTile';
import {
  cornerToWorld,
  hexToWorld,
  pieceToWorld,
  type BoardData,
  type BoardTile,
  type HexCoord,
  type Piece,
} from './layout';
import { TokenRenderer, type TokenStyle } from './NumberToken';
import { BACKDROP } from './palette';
import { PieceFactory } from './Pieces';
import { DOCK_TOP, portMatrices, portPlace, SIGN_RADIUS } from './Ports';
import { seaSurface } from './Sea';
import { TILE_HEIGHT, TerrainRenderer, tileYaw, WATER } from './TerrainRenderer';

/** Height of the ground that pieces and tokens stand on. Tiles have a circumradius of 1. */
export const TILE_TOP = TILE_HEIGHT;
const SIZE = 1;
/** How high the robber is held before it is put down, in tile sizes. */
const HELD = 0.4;
/** How far ships reach out from the middle of a tile, where its edge is 1. */
const SHIPS_OUT = 1.35;
/** From the board to the sun. */
const SUN = new THREE.Vector3(9, 16, 7);
/** How far a picked-up ship is lifted out of the water, and how far the pirate moves aside for a harbour sign. */
const LIFTED = 0.34;
const ASIDE = 0.4;

/** 'high' has shadows and full sharpness; 'low' drops the shadows and draws fewer pixels, for slower phones. */
export type Quality = 'high' | 'low';
const PIXEL_RATIO: Record<Quality, number> = { high: 2, low: 1.5 };

export interface BoardSceneOptions {
  /** Colour behind the board, or null to let the page show through. */
  background?: number | null;
  /** Element that receives the touches. Default: the canvas. */
  surface?: HTMLElement;
  /** Look of the number tokens. Default: 'card'. */
  tokenStyle?: TokenStyle;
  /** Paint patterns on the ground of the tiles (default: yes). */
  groundPatterns?: boolean;
}

type FigureName = 'robber' | 'pirate';
/** `held`: somebody has the figure in their hand. `dropped`: it has just been let go. */
type How = 'stands' | 'held' | 'dropped';
interface Figure {
  at: HexCoord | null;
  held: boolean;
  /** Counts the moves: only the last one is shown. */
  turn: number;
  /** On its way down, and the height at which it stands. */
  falls: { figure: THREE.Object3D; ground: number; since: number } | null;
}

/** Which parts of the board came from models (as opposed to greybox fallbacks). */
export interface ModelReport {
  terrain: string[];
  tokens: boolean;
  pieces: string[];
}

/** Frees what a removed part of the scene holds on the graphics card. Shared models upload again when needed. */
function release(root: THREE.Object3D, everything: boolean): void {
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (!everything || !(o instanceof THREE.Mesh)) return;
    const mesh = o as THREE.Mesh;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) {
      if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose();
      material.dispose();
    }
  });
}

/**
 * Draws a board from plain data. It knows nothing about game rules, networking or the app, so the
 * game and the prototype share it.
 */
export class BoardScene {
  readonly scene = new THREE.Scene();
  readonly cameraRig: BoardCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly terrain: TerrainRenderer;
  private readonly tokens: TokenRenderer;
  private readonly tokenStyle: TokenStyle;
  private readonly pieces = new PieceFactory();
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 3.0);
  private data: BoardData | null = null;
  private modelUrl: ModelUrl = (path) => path;
  private outline: THREE.Vector3[] = [];
  private frameId = 0;
  /** New pieces on their way down, and all pieces to stand there afterwards. */
  private falling: { pieces: Piece[]; parts: THREE.Group[]; since: number } | null = null;
  private dust: Dust | null = null;
  private lifting: FogLift | null = null;
  private dirty = true;
  /** The side the numbers and signs face, in radians about the board. */
  private facing = 0;
  private standing: Piece[] = [];
  private previewed: Piece | null = null;
  private carried: { piece: Piece; faint: boolean } | null = null;
  /** The robber and the pirate. Either may be off the board. */
  private readonly figures: Record<FigureName, Figure> = {
    robber: { at: null, held: false, turn: 0, falls: null },
    pirate: { at: null, held: false, turn: 0, falls: null },
  };
  private boardTurn = 0;
  private disposed = false;
  private width = 1;
  private height = 1;
  private quality: Quality = 'high';
  /** Draw every frame even when nothing changes, to measure the frame rate. */
  continuous = false;
  /** Called after every drawn frame: the moment to move page elements that sit on the board. */
  onDraw: (() => void) | null = null;
  /** The screen areas the default view must keep clear, measured when the board is framed. */
  obstacles: () => ScreenRect[] = () => [];
  /** Frames drawn in the last full second, for the debug counter. */
  fps = 0;
  /** Draw calls and triangles of the last frame, for the debug counter. */
  drawCalls = 0;
  triangles = 0;
  private fpsFrames = 0;
  private fpsStart = performance.now();

  /** Throws when the browser has no WebGL. */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    options: BoardSceneOptions = {},
  ) {
    const background = options.background === undefined ? BACKDROP : options.background;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: background === null,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // the board stands still: see invalidate()
    this.renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER)];
    canvas.addEventListener('webglcontextrestored', () => {
      this.invalidate();
    });
    if (background !== null) this.scene.background = new THREE.Color(background);

    this.cameraRig = new BoardCamera(options.surface ?? canvas);
    this.terrain = new TerrainRenderer(SIZE, options.groundPatterns ?? true);
    this.tokenStyle = options.tokenStyle ?? 'card';
    this.tokens = new TokenRenderer(this.tokenStyle);

    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 0.9));
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    // A soft cool fill from the camera side, so faces turned away from the sun are shaded, not black.
    const fill = new THREE.DirectionalLight(0xb9dcff, 0.7);
    fill.position.set(-6, 5, 12);
    this.scene.add(this.sun, this.sun.target, fill);
  }

  /**
   * Loads the models that exist, then builds the board. Anything missing falls back to a greybox. Another board may
   * take its place later; the view is only framed anew when that one has another shape.
   */
  async setBoard(data: BoardData, modelUrl: ModelUrl): Promise<ModelReport> {
    const turn = (this.boardTurn += 1);
    const [terrain, tokens, pieces] = await Promise.all([
      this.terrain.loadModels(modelUrl),
      this.tokens.load(modelUrl),
      this.pieces.load(modelUrl),
    ]);
    if (!this.disposed && turn === this.boardTurn) {
      const before = this.data;
      this.removeBoard();
      this.data = data;
      this.modelUrl = modelUrl;
      const board = new THREE.Group();
      board.name = 'board';
      board.add(this.terrain.buildBoard(data.tiles));
      board.add(seaSurface(data.sea ?? [], data.tiles, SIZE, WATER));
      this.scene.add(board);
      this.addSigns(board, data);
      this.outline = this.outlineOf(data);
      const extent = extentOf([...data.tiles, ...(data.sea ?? [])], SIZE);
      this.placeSun(extent);
      this.setPieces(data.pieces);
      const shapeOf = ({ tiles, harbours, sea = [] }: BoardData) =>
        JSON.stringify([
          [tiles, sea].map((all) => all.map((t) => [t.q, t.r])),
          harbours.map((h) => [h.hex, h.edge]),
        ]);
      if (before === null || shapeOf(before) !== shapeOf(data)) {
        this.cameraRig.setExtent(extent);
        this.resize();
        this.resetCamera();
      }
    }
    return { terrain, tokens, pieces };
  }

  /** Other land or numbers on the same tiles: what came out of the fog. The clouds over it lift, unless `calm`. */
  setTiles(tiles: BoardTile[], calm: boolean): void {
    const board = this.scene.getObjectByName('board');
    const before = this.data;
    if (before === null || board === undefined) return;
    const old = board.getObjectByName('tiles');
    if (old !== undefined) {
      release(old, false);
      old.removeFromParent();
    }
    this.removeSigns(board);
    this.data = { ...before, tiles };
    board.add(this.terrain.buildBoard(tiles));
    this.addSigns(board, this.data);
    const hidden = new Set(
      before.tiles.filter((t) => t.terrain === 'fog').map((t) => `${String(t.q)},${String(t.r)}`),
    );
    const cleared = tiles.filter(
      (t) => t.terrain !== 'fog' && hidden.has(`${String(t.q)},${String(t.r)}`),
    );
    if (cleared.length > 0 && !calm) {
      this.lifting?.dispose();
      const places = cleared.map((t) => ({ ...hexToWorld(t, SIZE), yaw: tileYaw(t) }));
      this.lifting = new FogLift(places, TILE_HEIGHT, performance.now());
      this.scene.add(this.lifting.group);
    }
    this.standAgain();
    this.invalidate();
  }

  private removeBoard(): void {
    const old = this.scene.getObjectByName('board');
    if (old === undefined) return;
    this.removeSigns(old);
    const sea = old.getObjectByName('sea');
    if (sea !== undefined) release(sea, true); // made for this board alone
    release(old, false);
    old.removeFromParent();
  }

  /** The numbers and the harbours: they are painted to be read from one side. */
  private addSigns(board: THREE.Object3D, data: BoardData): void {
    board.add(this.tokens.build(data.tiles, SIZE, TILE_HEIGHT, this.facing));
    const harbours = this.pieces.build([], data.harbours, SIZE, this.facing);
    harbours.name = 'harbours';
    board.add(harbours);
  }

  private removeSigns(board: THREE.Object3D): void {
    for (const name of ['tokens', 'harbours']) {
      const old = board.getObjectByName(name);
      if (old === undefined) continue;
      release(old, false);
      const faces = old.getObjectByName('token-faces');
      if (faces) release(faces, true); // the only part of a board that is made for it alone
      old.removeFromParent();
    }
  }

  /** Turns numbers, signs, houses and the robber towards the default view when that looks from another side. */
  private face(): void {
    if (this.facing === this.cameraRig.yaw) return;
    this.facing = this.cameraRig.yaw;
    const board = this.scene.getObjectByName('board');
    if (board === undefined || this.data === null) return;
    this.removeSigns(board);
    this.addSigns(board, this.data);
    this.setPieces(this.standing);
    this.setPreview(this.previewed);
    this.setCarried(this.carried?.piece ?? null, this.carried?.faint);
    this.standAgain();
  }

  /** Puts the sun over the middle of the board and fits its shadows around the outline. */
  private placeSun({ x, z }: Extent): void {
    const { sun } = this;
    sun.target.position.set(x, 0, z);
    sun.position.copy(SUN).add(sun.target.position);
    const { shadow } = sun;
    shadow.camera.position.copy(sun.position);
    shadow.camera.lookAt(sun.target.position);
    shadow.camera.updateMatrixWorld();
    const seen = this.outline.map((p) => p.clone().applyMatrix4(shadow.camera.matrixWorldInverse));
    const box = shadowBox(seen, Math.min(4096, this.renderer.capabilities.maxTextureSize));
    shadow.camera.left = box.left;
    shadow.camera.right = box.right;
    shadow.camera.top = box.top;
    shadow.camera.bottom = box.bottom;
    shadow.camera.updateProjectionMatrix();
    if (shadow.mapSize.x !== box.width || shadow.mapSize.y !== box.height) {
      shadow.mapSize.set(box.width, box.height);
      shadow.dispose();
      shadow.map = null; // made anew in the new size
    }
  }

  /** Replaces the roads, houses and cities. Those in `dropped` fall into place. */
  setPieces(pieces: Piece[], dropped: Piece[] = []): void {
    this.standing = pieces;
    const old = this.scene.getObjectByName('pieces');
    if (old) {
      release(old, false);
      old.removeFromParent();
    }
    const same = (a: Piece, b: Piece) =>
      a.kind === b.kind && a.corner === b.corner && a.hex.q === b.hex.q && a.hex.r === b.hex.r;
    const still = pieces.filter((p) => !dropped.some((d) => same(d, p)));
    const group = this.pieces.build(still, [], SIZE, this.facing);
    const parts = dropped.map((piece) => {
      const part = this.pieces.build([piece], [], SIZE, this.facing);
      const at = pieceToWorld(piece, SIZE);
      part.userData = { x: at.x, z: at.z, y: piece.kind === 'ship' ? WATER : TILE_HEIGHT };
      group.add(part);
      return part;
    });
    this.scene.add(group);
    const since = performance.now();
    this.falling = parts.length === 0 ? null : { pieces, parts, since };
    if (parts.length > 0) {
      this.dust?.dispose();
      const places = parts.map((part) => part.userData as { x: number; y: number; z: number });
      this.dust = new Dust(places, TILE_HEIGHT, since);
      this.scene.add(this.dust.group);
    }
    this.fall();
    this.invalidate();
  }

  /** One frame of the clouds that lift, and of the robber that is put down. */
  private lift(): void {
    if (this.lifting !== null) {
      if (!this.lifting.update(performance.now())) {
        this.lifting.dispose();
        this.lifting = null;
      }
      this.dirty = true;
    }
    for (const moving of Object.values(this.figures)) {
      if (moving.falls === null) continue;
      const { figure, ground, since } = moving.falls;
      const ms = performance.now() - since;
      const { lift, tall, wide } = dropAt(ms);
      figure.position.y = ground + lift * (HELD / DROP_HEIGHT);
      figure.scale.set(wide, tall, wide);
      if (ms >= DROP_MS) moving.falls = null;
      this.invalidate();
    }
  }

  /** One frame of the dust around pieces that have landed. */
  private settle(): void {
    if (this.dust === null) return;
    if (!this.dust.update(performance.now())) {
      this.dust.dispose();
      this.dust = null;
    }
    this.dirty = true; // the dust casts no shadow, so the shadows can stay as they are
  }

  /** One frame of the falling pieces. */
  private fall(): void {
    if (this.falling === null) return;
    const { pieces, parts, since } = this.falling;
    const ms = performance.now() - since;
    if (ms >= DROP_MS) {
      this.setPieces(pieces); // back to one group per kind, which is cheaper to draw
      return;
    }
    const { lift, tall, wide } = dropAt(ms);
    for (const part of parts) {
      // Stretched about the foot of the piece, not about the middle of the board.
      const { x, y, z } = part.userData as { x: number; y: number; z: number };
      part.scale.set(wide, tall, wide);
      part.position.set(x * (1 - wide), y * (1 - tall) + lift, z * (1 - wide));
    }
    this.invalidate();
  }

  /** Shows a piece that is not placed yet, see-through, or takes it away with null. */
  setPreview(piece: Piece | null): void {
    this.previewed = piece;
    const old = this.scene.getObjectByName('preview');
    if (old) {
      this.pieces.disposeGhost(old);
      old.removeFromParent();
    }
    if (piece) this.scene.add(this.pieces.buildGhost(piece, SIZE, this.facing));
    if (old || piece) this.invalidate();
  }

  /** Lifts a ship out of the water: it is being moved. `faint` once it is shown in another place. Null puts it back. */
  setCarried(piece: Piece | null, faint = false): void {
    this.carried = piece === null ? null : { piece, faint };
    const old = this.scene.getObjectByName('carried');
    if (old) {
      this.pieces.disposeGhost(old);
      old.removeFromParent();
    }
    if (piece) {
      const ship = this.pieces.buildGhost(piece, SIZE, this.facing, faint ? 0.4 : 1);
      ship.name = 'carried';
      if (!faint) ship.position.y = LIFTED;
      this.scene.add(ship);
    }
    if (old || piece) this.invalidate();
  }

  /** The robber and the pirate anew where they are, because the board or the side it is seen from has changed. */
  private standAgain(): void {
    const { robber, pirate } = this.figures;
    void this.setRobber(robber.at, robber.held ? 'held' : 'stands');
    void this.setPirate(pirate.at, pirate.held ? 'held' : 'stands');
  }

  /**
   * Puts the robber on a tile, or takes it off the board with null. `held`: somebody still has it in their hand over
   * that tile. `dropped`: it has just been let go there.
   */
  setRobber(hex: HexCoord | null, how: How = 'stands'): Promise<void> {
    return this.stand('robber', hex, how, TILE_HEIGHT, () => {
      const tile = hex && this.data?.tiles.find((t) => t.q === hex.q && t.r === hex.r);
      if (!tile) return Promise.resolve(null);
      const token = tile.token === null ? null : { value: tile.token, style: this.tokenStyle };
      return this.pieces.buildRobber(this.modelUrl, tile, SIZE, token, this.facing);
    });
  }

  /** The same for the pirate, on a space of the sea. */
  setPirate(hex: HexCoord | null, how: How = 'stands'): Promise<void> {
    return this.stand('pirate', hex, how, WATER, () =>
      Promise.resolve(
        hex && this.pieces.buildPirate(hex, SIZE, this.besideSigns(hex), this.facing),
      ),
    );
  }

  /** Which way, and how far, the pirate has to go so that it does not stand on a harbour sign. */
  private besideSigns({ q, r }: HexCoord): { x: number; z: number } {
    const aside = { x: 0, z: 0 };
    const centre = hexToWorld({ q, r }, SIZE);
    for (const harbour of this.data?.harbours ?? []) {
      const { x, z, angle } = portPlace(harbour, hexToWorld(harbour.hex, SIZE), SIZE);
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      const reach = (SIZE * Math.sqrt(3)) / 2;
      if (Math.hypot(x + dx * reach - centre.x, z + dz * reach - centre.z) > 0.01) continue;
      aside.x += dx * ASIDE;
      aside.z += dz * ASIDE;
    }
    return aside;
  }

  private async stand(
    name: FigureName,
    hex: HexCoord | null,
    how: How,
    ground: number,
    build: () => Promise<THREE.Group | null>,
  ): Promise<void> {
    const state = this.figures[name];
    state.at = hex;
    state.held = how === 'held';
    const turn = (state.turn += 1);
    const next = await build();
    if (turn !== state.turn || this.disposed) return; // it moved again while the model loaded
    const old = this.scene.getObjectByName(name);
    if (old) {
      const number = old.getObjectByName('robber-number');
      if (number) release(number, true);
      old.removeFromParent();
    }
    state.falls = null;
    const figure = next?.children[0];
    if (next && figure !== undefined) {
      this.scene.add(next);
      if (how === 'held') figure.position.y += HELD;
      if (how === 'dropped') {
        const since = performance.now();
        state.falls = { figure, ground: figure.position.y, since };
        this.dust?.dispose();
        this.dust = new Dust([next.position], ground, since);
        this.scene.add(this.dust.group);
        this.lift();
      }
    }
    this.invalidate();
  }

  /** Where a point of the board is on the screen, in CSS pixels from the top left of the canvas. */
  project(x: number, z: number, y = TILE_HEIGHT): ScreenPoint {
    return this.cameraRig.project(x, y, z, this.width, this.height);
  }

  /** The same for a point on the water, where ships, the pirate and the sea spaces are. */
  projectSea(x: number, z: number): ScreenPoint {
    return this.project(x, z, WATER);
  }

  /** The size of a tile on the screen, in CSS pixels, in the middle of the view. */
  tileSize(): number {
    return this.cameraRig.unit(TILE_HEIGHT, this.height) * SIZE;
  }

  /** Call after changing anything in `scene`: the picture and its shadows are only redrawn when needed. */
  invalidate(): void {
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.renderer.shadowMap.enabled = quality === 'high';
    this.sun.castShadow = quality === 'high';
    this.resize();
  }

  getQuality(): Quality {
    return this.quality;
  }

  /** Call when the canvas changes size. The default view is framed again; a view the person chose is kept. */
  resize(): void {
    this.width = this.canvas.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO[this.quality]));
    this.renderer.setSize(this.width, this.height, false);
    if (this.cameraRig.moved) this.cameraRig.resize(this.width, this.height);
    else this.resetCamera();
    this.invalidate();
  }

  /** Back to the default view. `glide` moves there instead of jumping. */
  resetCamera(glide = false): void {
    if (this.outline.length === 0) return; // no board yet
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cameraRig.frame(this.outline, this.width, this.height, this.obstacles(), glide && !calm);
    this.face();
    this.dirty = true;
  }

  /** Call when the controls around the board have changed. A view the person chose is kept. */
  reframe(): void {
    if (!this.cameraRig.moved) this.resetCamera(true);
  }

  /** Glides closer to a point of the board, until a tile has this size on the screen. */
  flyTo(point: { x: number; z: number }, size: number): void {
    // The middle of the room between the controls at the top and those at the bottom.
    const middle = this.height / 2;
    const rects = this.obstacles();
    const top = Math.max(0, ...rects.filter((r) => r.bottom < middle).map((r) => r.bottom));
    const bottom = Math.min(this.height, ...rects.filter((r) => r.top > middle).map((r) => r.top));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const centre = { x: this.width / 2, y: (top + bottom) / 2 };
    this.cameraRig.flyTo(point, size / SIZE, centre, this.width, this.height, !calm);
    this.dirty = true;
  }

  start(): void {
    const loop = () => {
      this.frameId = requestAnimationFrame(loop);
      const moving = this.cameraRig.update();
      this.fall();
      this.settle();
      this.lift();
      if (!moving && !this.dirty && !this.continuous) return;
      this.dirty = false;
      this.renderer.render(this.scene, this.cameraRig.camera);
      this.onDraw?.();
      this.drawCalls = this.renderer.info.render.calls;
      this.triangles = this.renderer.info.render.triangles;
      this.fpsFrames += 1;
      const now = performance.now();
      if (now - this.fpsStart >= 1000) {
        this.fps = this.fpsFrames;
        this.fpsFrames = 0;
        this.fpsStart = now;
      }
    };
    loop();
  }

  /** Stops drawing and gives the graphics context back. The canvas cannot be used again. */
  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.cameraRig.dispose();
    release(this.scene, true);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** Points around and across the board, port signs included, that the default view keeps in sight. */
  private outlineOf(data: BoardData): THREE.Vector3[] {
    const points = new Map<string, THREE.Vector3>();
    const add = (x: number, y: number, z: number) => {
      points.set(`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`, new THREE.Vector3(x, y, z));
    };
    for (const tile of data.tiles) {
      const centre = hexToWorld(tile, SIZE);
      add(centre.x, TILE_HEIGHT, centre.z);
      for (let k = 0; k < 6; k += 1) {
        const a = cornerToWorld(tile, k, SIZE);
        const b = cornerToWorld(tile, (k + 1) % 6, SIZE);
        add(a.x, TILE_HEIGHT, a.z);
        add(a.x, WATER, a.z);
        add((a.x + b.x) / 2, TILE_HEIGHT, (a.z + b.z) / 2);
      }
    }
    // Ships on the shore at the edge of the map lie a little outside it.
    for (const tile of data.sea === undefined ? [] : data.tiles)
      for (let k = 0; k < 6; k += 1) {
        const [at, a, b] = [
          hexToWorld(tile, SIZE),
          cornerToWorld(tile, k, SIZE),
          cornerToWorld(tile, k + 1, SIZE),
        ];
        add(
          at.x + ((a.x + b.x) / 2 - at.x) * SHIPS_OUT,
          WATER,
          at.z + ((a.z + b.z) / 2 - at.z) * SHIPS_OUT,
        );
      }
    for (const space of data.sea ?? [])
      for (let k = 0; k < 6; k += 1) {
        const a = cornerToWorld(space, k, SIZE);
        const b = cornerToWorld(space, k + 1, SIZE);
        add(a.x, WATER, a.z);
        add((a.x + b.x) / 2, WATER, (a.z + b.z) / 2);
      }
    for (const harbour of data.harbours) {
      const at = new THREE.Vector3().setFromMatrixPosition(
        portMatrices(portPlace(harbour, hexToWorld(harbour.hex, SIZE), SIZE)).sign,
      );
      const reach = SIGN_RADIUS * 1.6; // the dock and its posts stick out from under the sign
      for (let k = 0; k < 6; k += 1) {
        const angle = (k * Math.PI) / 3;
        add(at.x + Math.cos(angle) * reach, DOCK_TOP, at.z + Math.sin(angle) * reach);
      }
    }
    return [...points.values()];
  }
}
