import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STANDARD_RADIUS, type Extent } from './extent';
import { fitPoints, type Fit, type ScreenPoint, type ScreenRect } from './framing';
import { twoFingerMove } from './gesture';

/** How steeply the default view looks down (90 would be straight down). */
const ELEVATION = THREE.MathUtils.degToRad(58);
/** Held upright the width is what limits the board: a steeper look keeps the corners of the tiles apart (D-087). */
const UPRIGHT_ELEVATION = THREE.MathUtils.degToRad(68);
/** Extra room around the controls on an upright screen, where they stand close to the board. */
const UPRIGHT_CLEARANCE = 5;
/** A long board is shown a quarter turned on an upright screen when that makes it this much larger (D-087). */
const TURN_GAIN = 1.15;
/** How long the view takes to glide to a new default. */
const GLIDE_MS = 280;
/** The camera looks at a point this high above the sea. */
const TARGET_HEIGHT = 0.5;
/** Closest view: the same on every board, so a tile can be made as large on a big one. */
const MIN_DISTANCE = STANDARD_RADIUS * 0.9;
/** Points beside or behind the camera are treated as if they were this far in front of it. */
const NEAREST = 0.05;

/** A view of the board: where the camera is, what it looks at and how far the picture is shifted on the screen. */
interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  shift: ScreenPoint;
}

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
  /** The wheel moves the camera at once, between two frames; the next frame has to know. */
  private changed = false;
  private shift = { x: 0, y: 0 };
  /** A drawn map may be shown a quarter turned; the standard island never is. */
  mayTurn = false;
  /** How far the default view is turned about the board, in radians. */
  yaw = 0;
  /** Whether this board is better turned on an upright screen; decided once, so opening a sheet cannot turn it. */
  private quarter: boolean | null = null;
  /** The surface at the last look. */
  private size = { x: 0, y: 0 };
  /** How far away a person may zoom out. */
  private farthest = 0;
  private middle = new THREE.Vector3(0, TARGET_HEIGHT, 0);
  private radius = STANDARD_RADIUS;
  private readonly scratch = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TARGET_HEIGHT);
  /** Fingers on the surface, in pixels from its top left, and where the first two were at the last frame. */
  private readonly fingers = new Map<number, ScreenPoint>();
  private glide: { from: Pose; to: Pose; since: number } | null = null;
  private lastPair: [ScreenPoint, ScreenPoint] | null = null;
  private readonly listening = new AbortController();

  /** `surface` receives the touches; it may be a parent of the canvas that also holds buttons. */
  constructor(private readonly surface: HTMLElement) {
    this.controls = new OrbitControls(this.camera, surface);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.02;
    this.controls.minDistance = MIN_DISTANCE;
    this.controls.screenSpacePanning = false;
    this.controls.zoomToCursor = true;
    this.setExtent({ x: 0, z: 0, radius: STANDARD_RADIUS });
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    // Two fingers are handled here: the controls cannot twist or zoom about the fingers.
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: null };
    this.listenToFingers();
    this.controls.addEventListener('change', () => {
      this.changed = true;
      if (this.moved || !this.interacting) return;
      this.moved = true;
      this.onMoved?.();
    });
    this.controls.addEventListener('start', () => {
      this.interacting = true;
      this.glide = null; // a finger on the board takes over
    });
  }

  /** How far the board reaches: it decides how far the view can move and zoom out. */
  setExtent({ x, z, radius }: Extent): void {
    this.quarter = null;
    this.middle.set(x, TARGET_HEIGHT, z);
    this.radius = radius;
    this.controls.cursor.copy(this.middle);
    this.controls.maxTargetRadius = radius;
    this.farthest = Math.max(radius, STANDARD_RADIUS) * 12;
    this.controls.maxDistance = this.farthest;
    this.camera.far = Math.max(200, this.farthest * 3);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Where a world point is on the screen, in CSS pixels from the top left of the surface. On a big board some points
   * are behind the camera: those come out far off the screen, on the side where they are.
   */
  project(x: number, y: number, z: number, width: number, height: number): ScreenPoint {
    const p = this.scratch.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    p.z = Math.min(p.z, -NEAREST);
    p.applyMatrix4(this.camera.projectionMatrix);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  }

  /** How many pixels a length of 1 across the screen has, at height `y` in the middle of the view. */
  unit(y: number, height: number): number {
    const { x, z } = this.controls.target;
    const depth = -this.scratch.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse).z;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return height / (2 * half * Math.max(depth, NEAREST));
  }

  /** Default view: the outline as large as possible without going under the obstacles. */
  frame(
    outline: readonly THREE.Vector3[],
    width: number,
    height: number,
    obstacles: readonly ScreenRect[],
    glide = false,
  ): void {
    const upright = width < height;
    this.size = { x: width, y: height };
    const before = this.pose();
    this.glide = null;
    this.interacting = false;
    this.moved = false;
    this.camera.clearViewOffset();
    this.camera.aspect = width / height;
    if (upright) this.controls.maxDistance = Infinity;
    const at = (yaw: number) => this.settle(outline, width, height, obstacles, yaw);
    if (upright && this.quarter === null)
      this.quarter = this.mayTurn && at(0).distance > at(Math.PI / 2).distance * TURN_GAIN;
    this.yaw = upright && this.quarter === true ? Math.PI / 2 : 0;
    const { distance, fit } = at(this.yaw);
    this.controls.maxDistance = Math.max(this.farthest, upright ? distance : 0);
    this.shift = { x: -fit.dx, y: -fit.dy };
    this.show(width, height);
    if (!glide) return;
    this.glide = { from: before, to: this.pose(), since: performance.now() };
    this.follow(before, width, height);
  }

  /**
   * The nearest place from which the outline fits. Perspective is not quite proportional to distance, so a few rounds
   * settle it. An upright screen leaves less room to spare, so there the last round must fit as it is, also when that
   * takes more distance than a person may zoom out to.
   */
  private settle(
    outline: readonly THREE.Vector3[],
    width: number,
    height: number,
    obstacles: readonly ScreenRect[],
    yaw: number,
  ): { distance: number; fit: Fit } {
    const upright = width < height;
    const rounds = upright ? 14 : 4;
    let distance = (20 * this.radius) / STANDARD_RADIUS;
    let fit: Fit = { scale: 1, dx: 0, dy: 0 };
    for (let round = 0; round < rounds; round += 1) {
      this.place(distance, upright ? UPRIGHT_ELEVATION : ELEVATION, yaw);
      const points = outline.map((p) => this.project(p.x, p.y, p.z, width, height));
      fit = upright
        ? fitPoints(points, width, height, obstacles, undefined, UPRIGHT_CLEARANCE)
        : fitPoints(points, width, height, obstacles);
      if (upright && fit.scale >= 1 && fit.scale < 1.04) break;
      if (round < rounds - 1) distance /= fit.scale * (upright && round > 2 ? 0.985 : 1);
    }
    return { distance, fit };
  }

  /** Glides closer until a length of 1 has `unit` pixels, with a point of the board at `centre` on the screen. */
  flyTo(
    point: { x: number; z: number },
    unit: number,
    centre: ScreenPoint,
    width: number,
    height: number,
    glide: boolean,
  ): void {
    const before = this.pose();
    const { target } = this.controls;
    const away = this.camera.position.clone().sub(target);
    away.multiplyScalar(this.unit(TARGET_HEIGHT, height) / unit);
    target.set(point.x, TARGET_HEIGHT, point.z);
    this.camera.position.copy(target).add(away);
    this.shift = { x: width / 2 - centre.x, y: height / 2 - centre.y };
    this.show(width, height);
    this.changed = true;
    this.glide = glide ? { from: before, to: this.pose(), since: performance.now() } : null;
    if (glide) this.follow(before, width, height);
    if (this.moved) return;
    this.moved = true;
    this.onMoved?.();
  }

  private pose(): Pose {
    return {
      position: this.camera.position.clone(),
      target: this.controls.target.clone(),
      shift: { ...this.shift },
    };
  }

  private show(width: number, height: number): void {
    this.camera.setViewOffset(width, height, this.shift.x, this.shift.y, width, height);
    this.controls.update();
    this.camera.updateMatrixWorld();
  }

  private follow({ position, target, shift }: Pose, width: number, height: number): void {
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.shift = { ...shift };
    this.show(width, height);
  }

  /** One frame of the way to a new default view. */
  private gliding(): boolean {
    if (this.glide === null) return false;
    const { from, to, since } = this.glide;
    const k = Math.min(1, (performance.now() - since) / GLIDE_MS);
    const eased = 1 - (1 - k) ** 3;
    const { lerp } = THREE.MathUtils;
    const { clientWidth, clientHeight } = this.surface;
    this.follow(
      {
        position: from.position.clone().lerp(to.position, eased),
        target: from.target.clone().lerp(to.target, eased),
        shift: {
          x: lerp(from.shift.x, to.shift.x, eased),
          y: lerp(from.shift.y, to.shift.y, eased),
        },
      },
      clientWidth,
      clientHeight,
    );
    if (k === 1) this.glide = null;
    return true;
  }

  /** Keeps the person's own view when only the shape of the surface changes. */
  resize(width: number, height: number): void {
    const { x: before, y: beforeHeight } = this.size;
    this.size = { x: width, y: height };
    if (before > 0 && before < beforeHeight !== width < height) {
      this.turnTo(width, height, { width: before, height: beforeHeight });
      return;
    }
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, this.shift.x, this.shift.y, width, height);
  }

  /** The phone was turned: the same spot stays in the middle and the tiles keep their size. */
  private turnTo(width: number, height: number, old: { width: number; height: number }): void {
    const middle = this.groundAt({ x: old.width / 2, y: old.height / 2 }, old.width, old.height);
    this.shift = { x: 0, y: 0 };
    this.camera.aspect = width / height;
    // The angle of view is measured from top to bottom, so on a higher screen the same distance shows larger tiles.
    const { target } = this.controls;
    const away = this.camera.position
      .clone()
      .sub(target)
      .multiplyScalar(height / old.height);
    this.controls.maxDistance = Math.max(this.controls.maxDistance, away.length());
    this.camera.position.copy(target).add(away);
    this.show(width, height);
    const now = this.groundAt({ x: width / 2, y: height / 2 }, width, height);
    if (middle === null || now === null) return;
    const slide = middle.sub(now);
    target.add(slide);
    this.camera.position.add(slide);
    this.show(width, height);
  }

  /** Returns true while the view is still moving. */
  update(): boolean {
    this.followFingers();
    if (this.gliding()) this.changed = true;
    const moving = this.controls.update() || this.changed;
    this.changed = false;
    this.keepDepth();
    return moving;
  }

  dispose(): void {
    this.listening.abort();
    this.controls.dispose();
  }

  /** Far away, depth is too coarse to tell a token from its tile, unless the picture also starts further away. */
  private keepDepth(): void {
    const near = Math.max(0.1, this.controls.getDistance() * 0.02);
    if (Math.abs(near - this.camera.near) < 0.01) return;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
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
    this.glide = null;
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

  private place(distance: number, elevation: number, yaw: number): void {
    const { x, y, z } = this.middle;
    this.controls.target.copy(this.middle);
    this.camera.position.set(
      x + distance * Math.cos(elevation) * Math.sin(yaw),
      y + distance * Math.sin(elevation),
      z + distance * Math.cos(elevation) * Math.cos(yaw),
    );
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.camera.updateMatrixWorld();
  }
}
