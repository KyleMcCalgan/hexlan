// The printed sign of a trading port: a small picture of the resource (or two arrows for any resource) above the
// rate. Painted at runtime like the number tokens, so it needs no image or font files.
import * as THREE from 'three';
import type { Harbour } from './layout';

type Kind = NonNullable<Harbour['resource']> | 'any';
const PIXELS = 256;
/** Sign size on the board: the hexagon's circumradius. Its rim (harbour/sign.glb) is modelled at unit size. */
export const SIGN_RADIUS = 0.33;
/** Centre of the sign, measured from the middle of the tile's edge out to sea, and the height of the dock (pieces_pilot.py). */
export const SIGN_OUT = 0.74;
export const DOCK_TOP = 0.56;
const FACE_HEIGHT = 0.16; // of the unit sign

const INK = '#2b2620';

function shape(ctx: CanvasRenderingContext2D, points: number[][], colour: string): void {
  ctx.fillStyle = ctx.strokeStyle = colour;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [x = 0, y = 0] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
function oval(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colour: string,
  turn = 0,
): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}

/** Pictures, centred on (0, 0) and about 100 units across. */
const ICONS: Record<Kind, (ctx: CanvasRenderingContext2D) => void> = {
  any: (ctx) => {
    for (const turn of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(turn);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(0, 6, 36, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      shape(
        ctx,
        [
          [44, -34],
          [44, -6],
          [17, -8],
        ],
        INK,
      );
      ctx.restore();
    }
  },
  timber: (ctx) => {
    ctx.fillStyle = '#8f4a1e';
    ctx.fillRect(-9, 30, 18, 20);
    shape(
      ctx,
      [
        [0, -20],
        [40, 28],
        [-40, 28],
      ],
      '#1f7a3c',
    );
    shape(
      ctx,
      [
        [0, -48],
        [28, -8],
        [-28, -8],
      ],
      '#2a8f49',
    );
  },
  fleece: (ctx) => {
    // seen from the side: woolly body, dark head and legs
    ctx.fillStyle = INK;
    for (const x of [-26, -10, 12, 26]) ctx.fillRect(x - 4, 20, 9, 28);
    const puffs = [
      [-32, 0],
      [-20, -20],
      [2, -26],
      [24, -18],
      [30, 4],
      [14, 16],
      [-10, 18],
      [-26, 14],
      [0, -4],
    ];
    for (const [x = 0, y = 0] of puffs) oval(ctx, x, y, 21, 19, INK);
    for (const [x = 0, y = 0] of puffs) oval(ctx, x, y, 16, 14, '#ffffff');
    oval(ctx, -46, -14, 13, 18, INK, 0.5);
    oval(ctx, -32, -26, 10, 5, INK, -0.4);
  },
  grain: (ctx) => {
    ctx.fillStyle = '#a8651c';
    ctx.fillRect(-4, -14, 8, 64);
    for (const y of [-8, 22])
      for (const side of [-1, 1]) oval(ctx, side * 21, y, 11, 21, '#e39a12', side * 0.75);
    oval(ctx, 0, -32, 11, 20, '#e39a12');
  },
  clay: (ctx) => {
    oval(ctx, 0, 12, 46, 36, '#c4562a');
    ctx.fillStyle = '#c4562a';
    ctx.fillRect(-24, -36, 48, 24);
    oval(ctx, 0, -36, 32, 12, '#d96a38');
    oval(ctx, 0, -36, 20, 6, '#5e2712');
  },
  stone: (ctx) => {
    shape(
      ctx,
      [
        [-46, 34],
        [-34, -14],
        [-4, -38],
        [24, -22],
        [34, 34],
      ],
      '#7d808a',
    );
    shape(
      ctx,
      [
        [-4, -38],
        [24, -22],
        [34, 34],
        [2, 4],
      ],
      '#93969f',
    );
    shape(
      ctx,
      [
        [6, 38],
        [14, 12],
        [34, 6],
        [48, 22],
        [46, 38],
      ],
      '#a9acb4',
    );
  },
};

const faces = new Map<string, THREE.Mesh>();
function face(kind: Kind, ratio: number): THREE.Mesh {
  const key = `${kind}-${ratio}`;
  const known = faces.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.fillStyle = '#ffeebf';
  ctx.fillRect(0, 0, PIXELS, PIXELS);
  ctx.save();
  ctx.translate(PIXELS / 2, 92);
  ctx.scale(0.98, 0.98);
  ICONS[kind](ctx);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 66px "Arial Black", system-ui, sans-serif';
  ctx.fillText(`${ratio}:1`, PIXELS / 2, 186, 130);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(SIGN_RADIUS * 0.89, 6),
    new THREE.MeshStandardMaterial({ map, roughness: 0.7 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.name = `port-sign-${key}`;
  faces.set(key, mesh);
  return mesh;
}

/** Where a port stands: the middle of its tile edge, and the direction out to sea (radians from +x towards +z). */
export interface PortPlace {
  x: number;
  z: number;
  angle: number;
  resource: Harbour['resource'];
  ratio: number;
}

export function portPlace(
  harbour: Harbour,
  centre: { x: number; z: number },
  size: number,
): PortPlace {
  // Edge e faces direction (-60 + 60 * e) degrees from +x (edge 0 = NE).
  const angle = ((-60 + 60 * harbour.edge) * Math.PI) / 180;
  const reach = (size * Math.sqrt(3)) / 2;
  return {
    x: centre.x + Math.cos(angle) * reach,
    z: centre.z + Math.sin(angle) * reach,
    angle,
    resource: harbour.resource,
    ratio: harbour.ratio,
  };
}

/** Matrices for the dock, which turns with the edge, and the sign, which always faces the reader. */
export function portMatrices(
  { x, z, angle }: PortPlace,
  yaw = 0,
): {
  dock: THREE.Matrix4;
  sign: THREE.Matrix4;
} {
  const dock = new THREE.Matrix4().makeRotationY(-angle).setPosition(x, 0, z);
  const sign = new THREE.Matrix4()
    .makeRotationY(yaw)
    .scale(new THREE.Vector3(SIGN_RADIUS, SIGN_RADIUS, SIGN_RADIUS))
    .setPosition(x + Math.cos(angle) * SIGN_OUT, DOCK_TOP, z + Math.sin(angle) * SIGN_OUT);
  return { dock, sign };
}

/** The painted faces of all signs: one mesh for each picture and rate, however many ports there are. */
export function signFaces(places: readonly PortPlace[], yaw = 0): THREE.InstancedMesh[] {
  const groups = new Map<THREE.Mesh, PortPlace[]>();
  for (const place of places) {
    const mesh = face(place.resource ?? 'any', place.ratio);
    groups.set(mesh, [...(groups.get(mesh) ?? []), place]);
  }
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  return [...groups].map(([mesh, list]) => {
    const all = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
    const at = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    list.forEach((place, i) => {
      at.setFromMatrixPosition(portMatrices(place).sign);
      at.y += SIGN_RADIUS * FACE_HEIGHT + 0.001;
      all.setMatrixAt(
        i,
        new THREE.Matrix4().compose(at, facing.clone().multiply(mesh.quaternion), one),
      );
    });
    all.name = mesh.name;
    all.receiveShadow = true;
    return all;
  });
}
