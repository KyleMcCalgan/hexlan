import * as THREE from 'three';
import { BoardCamera } from './BoardCamera';
import { createIslandEnvironment, type Environment } from './IslandEnvironment';
import { hexToWorld, type BoardTile, type Harbour, type Piece } from './layout';
import { createNumberToken } from './NumberToken';
import { SEA } from './palette';
import { createHarbour, createPiece } from './Pieces';
import { TILE_HEIGHT, TerrainRenderer } from './TerrainRenderer';

export interface BoardData {
  tiles: BoardTile[];
  pieces: Piece[];
  harbours: Harbour[];
}

export type Quality = 'high' | 'low';

/**
 * Draws a board from plain data. It knows nothing about game rules, networking or the app, so the
 * game can import this folder (and the GLBs in public/assets) without the prototype's dev setup.
 */
export class BoardScene {
  readonly scene = new THREE.Scene();
  readonly cameraRig: BoardCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly environment: Environment;
  private readonly terrain: TerrainRenderer;
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  private readonly clock = new THREE.Clock();
  private frame = 0;
  private quality: Quality = 'high';
  private readonly size = 1;
  /** Frames drawn in the last full second, for the debug counter. */
  fps = 0;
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color(SEA.shallow);
    this.scene.fog = new THREE.Fog(SEA.shallow, 38, 80);

    const boardRadius = this.size * Math.sqrt(3) * 2.5;
    this.cameraRig = new BoardCamera(canvas, boardRadius);
    this.environment = createIslandEnvironment(boardRadius);
    this.terrain = new TerrainRenderer(this.size);

    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 1.1));
    this.sun.position.set(9, 16, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -14;
    this.sun.shadow.camera.right = 14;
    this.sun.shadow.camera.top = 14;
    this.sun.shadow.camera.bottom = -14;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.environment.group);
    this.resize();
    // Frame the board for the real canvas shape (portrait phones need more distance than desktops).
    this.resetCamera();
  }

  /** Loads any available terrain GLBs, then builds the board. Returns the terrains that used a model. */
  async setBoard(data: BoardData, assetBase: string): Promise<string[]> {
    const modelled = await this.terrain.loadModels(assetBase);
    const board = new THREE.Group();
    board.name = 'board';
    for (const tile of data.tiles) {
      const p = hexToWorld(tile, this.size);
      const group = this.terrain.build(tile);
      group.position.set(p.x, 0, p.z);
      board.add(group);
      if (tile.token !== null) {
        const token = createNumberToken(tile.token, this.size * 0.36);
        token.position.set(p.x, TILE_HEIGHT + 0.02, p.z + this.size * 0.02);
        board.add(token);
      }
    }
    for (const piece of data.pieces) board.add(createPiece(piece, this.size));
    for (const harbour of data.harbours) board.add(createHarbour(harbour, this.size));
    this.scene.add(board);
    return modelled;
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
      this.environment.update(this.clock.getElapsedTime());
      this.cameraRig.update();
      this.renderer.render(this.scene, this.cameraRig.camera);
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
