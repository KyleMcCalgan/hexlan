import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fitPoints, type ScreenPoint, type ScreenRect } from './framing';
import { twoFingerMove } from './gesture';

/** How steeply the default view looks down (90 would be straight down). */
const ELEVATION = THREE.MathUtils.degToRad(58);
const TARGET = new THREE.Vector3(0, 0.5, 0);

/**
 * Perspective camera that works like a map (D-065). One finger moves the board; two fingers pinch to zoom, twist
 * to turn, and drag together to turn or tilt. With a mouse: left button moves, right button turns and tilts, wheel
 * zooms. Limits keep the board from being lost or viewed from underneath.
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
  private readonly ray = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TARGET.y);
  /** Fingers on the surface, in pixels from its top left, and where the first two were at the last frame. */
  private readonly fingers = new Map<number, ScreenPoint>();
  private lastPair: [ScreenPoint, ScreenPoint] | null = null;
  private readonly listening = new AbortController();

  /** `surface` receives the touches; it may be a parent of the canvas that also holds buttons. */
  constructor(
    private readonly surface: HTMLElement,
    boardRadius: number,
  ) {
    this.controls = new OrbitControls(this.camera, surface);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.02;
    this.controls.minDistance = boardRadius * 0.9;
    this.controls.maxDistance = boardRadius * 12;
    this.controls.screenSpacePanning = false;
    this.controls.zoomToCursor = true;
    this.controls.cursor.copy(TARGET);
    this.controls.maxTargetRadius = boardRadius;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    // Two fingers are handled here: the controls cannot twist or zoom about the fingers.
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: null };
    this.listenToFingers();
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
    this.followFingers();
    return this.controls.update();
  }

  dispose(): void {
    this.listening.abort();
    this.controls.dispose();
  }

  private listenToFingers(): void {
    const { signal } = this.listening;
    const at = (e: PointerEvent): ScreenPoint => {
      const box = this.surface.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const lift = (e: PointerEvent) => {
      if (this.fingers.delete(e.pointerId)) this.lastPair = null;
    };
    this.surface.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'touch') return;
        if (e.isPrimary) this.fingers.clear(); // a first finger: forget any whose lifting was missed
        this.fingers.set(e.pointerId, at(e));
        this.lastPair = null;
      },
      { signal },
    );
    this.surface.addEventListener(
      'pointermove',
      (e) => {
        if (this.fingers.has(e.pointerId)) this.fingers.set(e.pointerId, at(e));
      },
      { signal },
    );
    this.surface.addEventListener('pointerup', lift, { signal });
    this.surface.addEventListener('pointercancel', lift, { signal });
  }

  /** Once a frame, so that the movements of both fingers are seen together. */
  private followFingers(): void {
    const [a, b, more] = [...this.fingers.values()];
    if (a === undefined || b === undefined || more !== undefined) return;
    const before = this.lastPair;
    this.lastPair = [a, b];
    if (before === null) return;
    const move = twoFingerMove(before, [a, b]);
    if (move.zoom === 1 && move.twist === 0 && move.dx === 0 && move.dy === 0) return;

    const { target, minDistance, maxDistance, minPolarAngle, maxPolarAngle } = this.controls;
    const { clientWidth: width, clientHeight: height } = this.surface;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const held = this.groundAt(middle, width, height);
    const { clamp } = THREE.MathUtils;
    const turn = (2 * Math.PI) / height;
    const orbit = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(target));
    orbit.radius = clamp(orbit.radius / move.zoom, minDistance, maxDistance);
    orbit.theta += move.twist - move.dx * turn;
    orbit.phi = clamp(orbit.phi - move.dy * turn, minPolarAngle, maxPolarAngle);
    this.camera.position.setFromSpherical(orbit).add(target);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    // Slide the board back under the fingers, so they turn and zoom what they are touching.
    const now = this.groundAt(middle, width, height);
    if (held !== null && now !== null) {
      const slide = held.sub(now);
      target.add(slide);
      this.camera.position.add(slide);
      this.camera.updateMatrixWorld();
    }
    if (!this.moved) {
      this.moved = true;
      this.onMoved?.();
    }
  }

  /** The board position under a screen point, or null when it is above the horizon. */
  private groundAt(p: ScreenPoint, width: number, height: number): THREE.Vector3 | null {
    this.ray.setFromCamera(
      new THREE.Vector2((p.x / width) * 2 - 1, 1 - (p.y / height) * 2),
      this.camera,
    );
    return this.ray.ray.intersectPlane(this.ground, new THREE.Vector3());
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
