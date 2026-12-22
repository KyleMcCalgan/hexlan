import * as THREE from 'three';
import { BoardCamera } from './BoardCamera';
import { createIslandEnvironment, type Environment } from './IslandEnvironment';
import type { BoardTile, Harbour, HexCoord, Piece } from './layout';
import { TokenRenderer, type TokenStyle } from './NumberToken';
import { BACKDROP, SEA } from './palette';
import { PieceFactory } from './Pieces';
import { TILE_HEIGHT, TerrainRenderer } from './TerrainRenderer';

export interface BoardData {
  tiles: BoardTile[];
  pieces: Piece[];
  harbours: Harbour[];
}

/** 'high' has shadows and full sharpness; 'low' drops the shadows and draws fewer pixels, for slower phones. */
export type Quality = 'high' | 'low';
const PIXEL_RATIO: Record<Quality, number> = { high: 2, low: 1.5 };

export interface BoardSceneOptions {
  /** 'none' (default) shows the board alone on a plain colour; 'island' sets it on the old sculpted island. */
  setting?: 'island' | 'none';
  /** Background colour when there is no island. */
  background?: number;
  /** Look of the number tokens. Default: 'card'. */
  tokenStyle?: TokenStyle;
  /** Paint patterns on the ground of the tiles (default: yes). */
  groundPatterns?: boolean;
}

/** Which parts of the last board came from models (as opposed to greybox fallbacks). */
export interface ModelReport {
  terrain: string[];
  tokens: boolean;
  pieces: string[];
  environment: string[];
}

/**
 * Draws a board from plain data. It knows nothing about game rules, networking or the app, so the
 * game can import this folder (and the GLBs in public/assets) without the prototype's dev setup.
 */
export class BoardScene {
  readonly scene = new THREE.Scene();
  readonly cameraRig: BoardCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private environment: Environment | null = null;
  private readonly terrain: TerrainRenderer;
  private readonly tokens: TokenRenderer;
  private readonly tokenStyle: TokenStyle;
  private data: BoardData | null = null;
  private assetBase = '';
  private readonly pieces = new PieceFactory();
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 3.0);
  private readonly timer = new THREE.Timer();
  private frame = 0;
  private dirty = true;
  /** Draw every frame even when nothing changes, to measure the frame rate. */
  continuous = false;
  private quality: Quality = 'high';
  private readonly size = 1;
  private readonly boardRadius = this.size * Math.sqrt(3) * 2.5;
  /** Frames drawn in the last full second, for the debug counter. */
  fps = 0;
  /** Draw calls and triangles of the last frame, for the debug counter. */
  drawCalls = 0;
  triangles = 0;
  private fpsFrames = 0;
  private fpsStart = performance.now();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: BoardSceneOptions = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // the board stands still: see invalidate()
    canvas.addEventListener('webglcontextrestored', () => { this.invalidate(); });
    if (options.setting !== 'island') {
      this.scene.background = new THREE.Color(options.background ?? BACKDROP);
      this.setCutHeight(TILE_HEIGHT - 0.27); // slabs as thick as the reference sheets draw them
    } else {
      this.scene.background = new THREE.Color(SEA.horizon);
      this.scene.fog = new THREE.Fog(SEA.horizon, 42, 78);
    }

    this.cameraRig = new BoardCamera(canvas, this.boardRadius + 0.55 * this.size);
    this.terrain = new TerrainRenderer(this.size, options.groundPatterns ?? true);
    this.tokenStyle = options.tokenStyle ?? 'card';
    this.tokens = new TokenRenderer(this.tokenStyle);

    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 0.9));
    this.sun.position.set(9, 16, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const reach = options.setting === 'island' ? 13 : 6.5; // a tighter fit gives sharper shadows
    this.sun.shadow.camera.left = -reach;
    this.sun.shadow.camera.right = reach;
    this.sun.shadow.camera.top = reach;
    this.sun.shadow.camera.bottom = -reach;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    // A soft cool fill from the camera side, so faces turned away from the sun are shaded, not black.
    const fill = new THREE.DirectionalLight(0xb9dcff, 0.7);
    fill.position.set(-6, 5, 12);
    this.scene.add(this.sun, fill);
    this.resize();
    // Frame the board for the real canvas shape (portrait phones need more distance than desktops).
    this.resetCamera();
  }

  /** Loads the models that exist, then builds the board. Anything missing falls back to a greybox. */
  async setBoard(data: BoardData, assetBase: string): Promise<ModelReport> {
    const [environment, terrain, tokens, pieces] = await Promise.all([
      this.options.setting === 'island' ? createIslandEnvironment(this.boardRadius, assetBase) : null,
      this.terrain.loadModels(assetBase),
      this.tokens.load(assetBase),
      this.pieces.load(assetBase),
    ]);
    this.environment = environment;
    this.data = data;
    this.assetBase = assetBase;
    if (environment) this.scene.add(environment.group);

    const board = new THREE.Group();
    board.name = 'board';
    board.add(this.terrain.buildBoard(data.tiles));
    board.add(this.tokens.build(data.tiles, this.size, TILE_HEIGHT));
    board.add(this.pieces.build(data.pieces, data.harbours, this.size));
    this.scene.add(board);
    this.invalidate();
    return { terrain, tokens, pieces, environment: environment?.models ?? [] };
  }

  /** 'vivid' (default) keeps the models' colours closer to how they were painted; 'soft' is the muted AgX look. */
  setColourMode(mode: 'soft' | 'vivid'): void {
    this.renderer.toneMapping = mode === 'vivid' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
    this.invalidate();
  }

  /** Hides everything below this height (the buried part of the tiles), for showing a board without ground. */
  setCutHeight(y: number): void {
    this.renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -y)];
    this.invalidate();
  }

  /** Puts the robber on a tile, or takes it off the board with null. */
  async setRobber(hex: HexCoord | null): Promise<void> {
    const tile = hex && this.data?.tiles.find((t) => t.q === hex.q && t.r === hex.r);
    const next = tile ? await this.pieces.buildRobber(this.assetBase, tile, this.size, tile.token === null ? null : { value: tile.token, style: this.tokenStyle }) : null;
    this.scene.getObjectByName('robber')?.removeFromParent();
    if (next) this.scene.add(next);
    this.invalidate();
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

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio, PIXEL_RATIO[this.quality]);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.cameraRig.resize(w / h);
    this.invalidate();
  }

  resetCamera(): void {
    this.cameraRig.reset((this.canvas.clientWidth || 1) / (this.canvas.clientHeight || 1));
    this.dirty = true;
  }

  start(): void {
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.timer.update();
      this.environment?.update(this.timer.getElapsed());
      const moved = this.cameraRig.update();
      if (!moved && !this.dirty && !this.environment && !this.continuous) return;
      this.dirty = false;
      this.renderer.render(this.scene, this.cameraRig.camera);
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

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.cameraRig.dispose();
    this.renderer.dispose();
  }
}
