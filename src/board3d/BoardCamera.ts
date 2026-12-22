import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fitPoints, type ScreenPoint, type ScreenRect } from './framing';

/** How steeply the default view looks down (90 would be straight down). */
const ELEVATION = THREE.MathUtils.degToRad(58);
const TARGET = new THREE.Vector3(0, 0.5, 0);

/**
 * Perspective camera with orbit, zoom and pan. One finger rotates, two fingers zoom and pan, the
 * mouse wheel zooms. Limits keep the board from being lost or viewed from underneath.
 */
export class BoardCamera {
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  readonly controls: OrbitControls;
  /** True once the person has turned, zoomed or moved the board. */
  moved = false;
  onMoved: (() => void) | null = null;
  private interacting = false;
  private shift = { x: 0, y: 0 };
  private readonly scratch = new THREE.Vector3();

  /** `surface` receives the touches; it may be a parent of the canvas that also holds buttons. */
  constructor(surface: HTMLElement, boardRadius: number) {
    this.controls = new OrbitControls(this.camera, surface);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.02;
    this.controls.minDistance = boardRadius * 0.9;
    this.controls.maxDistance = boardRadius * 12;
    this.controls.screenSpacePanning = false;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.addEventListener('change', () => {
      if (this.moved || !this.interacting) return;
      this.moved = true;
      this.onMoved?.();
    });
    this.controls.addEventListener('start', () => {
      this.interacting = true;
    });
  }

  /** Where a world point is on the screen, in CSS pixels from the top left of the surface. */
  project(x: number, y: number, z: number, width: number, height: number): ScreenPoint {
    const p = this.scratch.set(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  }

  /** Default view: the outline as large as possible without going under the obstacles. */
  frame(
    outline: readonly THREE.Vector3[],
    width: number,
    height: number,
    obstacles: readonly ScreenRect[],
  ): void {
    this.interacting = false;
    this.moved = false;
    this.camera.clearViewOffset();
    this.camera.aspect = width / height;
    let distance = 20;
    let fit = { scale: 1, dx: 0, dy: 0 };
    // Perspective is not quite proportional to distance, so a few rounds settle it.
    for (let round = 0; round < 4; round += 1) {
      this.place(distance);
      const points = outline.map((p) => this.project(p.x, p.y, p.z, width, height));
      fit = fitPoints(points, width, height, obstacles);
      if (round < 3) distance /= fit.scale;
    }
    this.shift = { x: -fit.dx, y: -fit.dy };
    this.camera.setViewOffset(width, height, this.shift.x, this.shift.y, width, height);
    this.controls.update();
    this.camera.updateMatrixWorld();
  }

  /** Keeps the person's own view when only the shape of the surface changes. */
  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, this.shift.x, this.shift.y, width, height);
  }

  /** Returns true while the view is still moving. */
  update(): boolean {
    return this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }

  private place(distance: number): void {
    this.controls.target.copy(TARGET);
    this.camera.position.set(
      TARGET.x,
      TARGET.y + distance * Math.sin(ELEVATION),
      TARGET.z + distance * Math.cos(ELEVATION),
    );
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.camera.updateMatrixWorld();
  }
}
