import * as THREE from 'three';
import { BoardCamera } from './BoardCamera';
import { createIslandEnvironment, type Environment } from './IslandEnvironment';
import type { BoardTile, Harbour, Piece } from './layout';
import { TokenRenderer } from './NumberToken';
import { SEA } from './palette';
import { PieceFactory } from './Pieces';
import { TILE_HEIGHT, TerrainRenderer } from './TerrainRenderer';

export interface BoardData {
  tiles: BoardTile[];
  pieces: Piece[];
  harbours: Harbour[];
}

export type Quality = 'high' | 'low';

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
  private readonly tokens = new TokenRenderer();
  private readonly pieces = new PieceFactory();
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 3.0);
  private readonly timer = new THREE.Timer();
  private frame = 0;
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

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(SEA.horizon);
    this.scene.fog = new THREE.Fog(SEA.horizon, 42, 78);

    this.cameraRig = new BoardCamera(canvas, this.boardRadius);
    this.terrain = new TerrainRenderer(this.size);

    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 0.9));
    this.sun.position.set(9, 16, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -13;
    this.sun.shadow.camera.right = 13;
    this.sun.shadow.camera.top = 13;
    this.sun.shadow.camera.bottom = -13;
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
      createIslandEnvironment(this.boardRadius, assetBase),
      this.terrain.loadModels(assetBase),
      this.tokens.load(assetBase),
      this.pieces.load(assetBase),
    ]);
    this.environment = environment;
    this.scene.add(environment.group);

    const board = new THREE.Group();
    board.name = 'board';
    board.add(this.terrain.buildBoard(data.tiles));
    board.add(this.tokens.build(data.tiles, this.size, TILE_HEIGHT));
    board.add(this.pieces.build(data.pieces, data.harbours, this.size));
    this.scene.add(board);
    return { terrain, tokens, pieces, environment: environment.models };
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
    const ratio = Math.min(window.devicePixelRatio, this.quality === 'high' ? 2 : 1);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.cameraRig.resize(w / h);
  }

  resetCamera(): void {
    this.cameraRig.reset((this.canvas.clientWidth || 1) / (this.canvas.clientHeight || 1));
  }

  start(): void {
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.timer.update();
      this.environment?.update(this.timer.getElapsed());
      this.cameraRig.update();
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
