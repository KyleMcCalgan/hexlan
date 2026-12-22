import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Perspective camera with orbit, zoom and pan. One finger rotates, two fingers zoom and pan, the
 * mouse wheel zooms. Limits keep the board from being lost or viewed from underneath.
 */
export class BoardCamera {
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  readonly controls: OrbitControls;

  constructor(
    domElement: HTMLElement,
    private readonly boardRadius: number,
  ) {
    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.08;
    this.controls.minDistance = boardRadius * 0.9;
    this.controls.maxDistance = boardRadius * 9;
    this.controls.screenSpacePanning = false;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.reset(1);
  }

  /** Frames the whole board: far enough for its width in portrait and for its height in landscape. */
  reset(aspect: number): void {
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const toFitWidth = (this.boardRadius * 1.22) / (Math.tan(halfFov) * aspect);
    const toFitHeight = this.boardRadius * 2.75;
    const distance = Math.max(toFitWidth, toFitHeight);
    this.controls.target.set(0, -0.2, 0.7);
    this.camera.position.set(0, distance * 0.78, distance * 0.68);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Returns true while the view is still moving. */
  update(): boolean {
    return this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }
}
