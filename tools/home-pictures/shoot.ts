import * as THREE from 'three';
import { bundledModel } from '../../src/board3d/models';
import {
  hexToWorld,
  type BoardTile,
  type Harbour,
  type HexCoord,
  type Piece,
} from '../../src/board3d/layout';
import { TokenRenderer } from '../../src/board3d/NumberToken';
import { PieceFactory } from '../../src/board3d/Pieces';
import { TILE_HEIGHT, TerrainRenderer } from '../../src/board3d/TerrainRenderer';

// Takes the pictures on the cards of the home screen from the 3D board's models: see ../make-home-pictures.mjs. The
// scenes `isle-…` are for the video channel: see ../make-channel-pictures.mjs.

/** Drawn this much larger and then made smaller, which smooths the edges. */
const OVER = 3;
const CUT = TILE_HEIGHT - 0.27;

interface Isle {
  tiles: BoardTile[];
  pieces?: Piece[];
  harbours?: Harbour[];
  robber?: HexCoord;
  /** Raised out of the water and tilted, as a tile about to be put down. */
  lift?: { height: number; tilt: number };
  /** No shallow water round it. */
  dry?: boolean;
}

interface Scene {
  isles: Isle[];
  /** Hexes without a tile yet, drawn as a bright outline on the water. */
  slots?: HexCoord[];
  sun: { colour: number; power: number; from: [number, number, number] };
  sky: { colour: number; ground: number; power: number };
  shallow: number;
  /** How far from the middle the shadows reach. */
  reach?: number;
  /** Where the camera stands, what it looks at, and how much it sees upwards, in degrees. */
  camera: { from: [number, number, number]; to: [number, number, number]; view: number };
}

const t = (q: number, r: number, terrain: BoardTile['terrain'], token: number | null = null) => ({
  q,
  r,
  terrain,
  token,
});
const COLOURS = ['#2f62d8', '#e2502b', '#d0409a', '#f5b80f'];
const p = (kind: Piece['kind'], seat: number, q: number, r: number, corner: number): Piece => ({
  kind,
  seat,
  colour: COLOURS[seat] ?? '#888888',
  hex: { q, r },
  corner,
});

const MIDDAY: Pick<Scene, 'sun' | 'sky'> = {
  sun: { colour: 0xfff1d6, power: 3, from: [9, 16, 7] },
  sky: { colour: 0xbfe6ff, ground: 0x6a5a48, power: 0.9 },
};

const SCENES: Record<string, Scene> = {
  play: {
    isles: [
      {
        tiles: [
          t(0, -1, 'stone', 8),
          t(1, -1, 'timber', 5),
          t(-1, 0, 'grain', 9),
          t(0, 0, 'fleece', 6),
          t(1, 0, 'clay', 4),
          t(-1, 1, 'clay', 10),
          t(0, 1, 'grain', 3),
        ],
        pieces: [
          p('town', 0, 0, 0, 4),
          p('road', 0, 0, 0, 3),
          p('road', 0, 0, 0, 4),
          p('camp', 0, -1, 0, 0),
          p('camp', 1, 0, 0, 2),
          p('road', 1, 0, 0, 1),
          p('road', 1, 0, 0, 2),
          p('town', 1, 1, 0, 1),
          p('road', 1, 1, 0, 1),
          p('camp', 2, 0, -1, 1),
          p('road', 2, 0, -1, 2),
          p('camp', 3, 0, 1, 3),
          p('road', 3, 0, 1, 2),
        ],
        harbours: [{ hex: { q: 0, r: 1 }, edge: 1, ratio: 3 }],
      },
    ],
    ...MIDDAY,
    shallow: 0x7fe3e0,
    camera: { from: [0, 8.2, 9.6], to: [0.12, 0.4, 0.15], view: 23.5 },
  },
  maps: {
    isles: [
      {
        tiles: [
          t(0, -1, 'timber'),
          t(1, -1, 'stone'),
          t(-1, 0, 'fleece'),
          t(1, 0, 'grain'),
          t(-1, 1, 'barren'),
          t(0, 1, 'timber'),
        ],
        harbours: [{ hex: { q: -1, r: 1 }, edge: 3, ratio: 3 }],
      },
    ],
    slots: [{ q: 0, r: 0 }],
    ...MIDDAY,
    shallow: 0x9ff0dc,
    camera: { from: [0, 8.2, 9.6], to: [0, 0.4, 0.1], view: 23.5 },
  },
  // On its own, so that it can float over the gap.
  'maps-tile': {
    isles: [{ tiles: [t(0, 0, 'clay')], lift: { height: 0, tilt: 0.16 }, dry: true }],
    ...MIDDAY,
    shallow: 0,
    camera: { from: [0, 8.2, 9.6], to: [0, 0.75, 0], view: 10.5 },
  },
  replays: {
    isles: [
      {
        tiles: [
          t(0, -1, 'grain', 9),
          t(1, -1, 'fleece', 11),
          t(-1, 0, 'stone', 6),
          t(0, 0, 'barren'),
          t(1, 0, 'timber', 8),
          t(-1, 1, 'timber', 4),
          t(0, 1, 'clay', 5),
        ],
        pieces: [
          p('town', 1, 0, 0, 5),
          p('road', 1, 0, 0, 5),
          p('road', 1, 0, 0, 0),
          p('road', 1, 0, 0, 1),
          p('road', 1, 0, 0, 2),
          p('town', 1, 0, 0, 3),
          p('road', 1, 0, 1, 1),
          p('road', 1, 0, 1, 0),
          p('camp', 1, 0, 1, 2),
          p('town', 0, -1, 0, 4),
          p('road', 0, -1, 0, 3),
          p('camp', 0, -1, 1, 4),
          p('camp', 0, 1, -1, 1),
          p('road', 0, 1, -1, 0),
        ],
        robber: { q: 0, r: 0 },
      },
    ],
    sun: { colour: 0xffb870, power: 3.6, from: [-13, 9, 4] },
    sky: { colour: 0xffd9c0, ground: 0x4a4a70, power: 0.95 },
    shallow: 0xffd0a0,
    camera: { from: [0, 8.2, 9.6], to: [0, 0.4, 0.1], view: 23.5 },
  },
};

// The channel. Without numbers on the tiles: see brand-direction.md, "Logo".
SCENES['isle-large'] = {
  isles: [
    {
      tiles: [
        t(0, -2, 'stone'),
        t(1, -2, 'timber'),
        t(2, -2, 'stone'),
        t(-1, -1, 'timber'),
        t(0, -1, 'fleece'),
        t(1, -1, 'stone'),
        t(2, -1, 'clay'),
        t(-2, 0, 'grain'),
        t(-1, 0, 'clay'),
        t(0, 0, 'timber'),
        t(1, 0, 'fleece'),
        t(2, 0, 'grain'),
        t(-2, 1, 'fleece'),
        t(-1, 1, 'grain'),
        t(0, 1, 'clay'),
        t(1, 1, 'timber'),
        t(-2, 2, 'timber'),
        t(-1, 2, 'fleece'),
        t(0, 2, 'grain'),
      ],
      pieces: [
        p('town', 0, -1, 1, 2),
        p('road', 0, -1, 1, 1),
        p('road', 0, -1, 1, 2),
        p('camp', 0, -1, 1, 4),
        p('road', 0, -1, 1, 3),
        p('town', 1, 1, 0, 3),
        p('road', 1, 1, 0, 2),
        p('road', 1, 1, 0, 1),
        p('camp', 1, 1, 0, 1),
        p('camp', 2, -1, 0, 5),
        p('road', 2, -1, 0, 5),
        p('road', 2, -1, 0, 0),
        p('town', 2, -1, 0, 1),
        p('camp', 3, 1, -1, 1),
        p('road', 3, 1, -1, 0),
        p('town', 3, 1, -1, 5),
        p('camp', 3, 0, 2, 2),
        p('road', 3, 0, 2, 1),
      ],
      robber: { q: 0, r: 0 },
      harbours: [{ hex: { q: -2, r: 2 }, edge: 3, ratio: 3 }],
    },
  ],
  ...MIDDAY,
  shallow: 0x7fe3e0,
  reach: 8,
  camera: { from: [0, 7.4, 15.5], to: [0, 0.1, 0.5], view: 25 },
};
SCENES['isle-left'] = {
  isles: [
    {
      tiles: [
        t(0, -1, 'stone'),
        t(1, -1, 'timber'),
        t(-1, 0, 'grain'),
        t(0, 0, 'fleece'),
        t(1, 0, 'clay'),
        t(-1, 1, 'clay'),
        t(0, 1, 'timber'),
      ],
      pieces: [
        p('town', 0, 0, 0, 4),
        p('road', 0, 0, 0, 3),
        p('road', 0, 0, 0, 4),
        p('camp', 0, -1, 0, 0),
        p('camp', 1, 0, 0, 2),
        p('road', 1, 0, 0, 2),
        p('town', 1, 1, 0, 1),
        p('road', 1, 1, 0, 1),
      ],
      harbours: [{ hex: { q: 0, r: 1 }, edge: 1, ratio: 3 }],
    },
  ],
  ...MIDDAY,
  shallow: 0x7fe3e0,
  camera: { from: [0, 8.2, 9.6], to: [0.12, 0.4, 0.15], view: 23.5 },
};
SCENES['isle-right'] = {
  isles: [
    {
      tiles: [
        t(0, -1, 'timber'),
        t(1, -1, 'stone'),
        t(-1, 0, 'clay'),
        t(0, 0, 'grain'),
        t(1, 0, 'fleece'),
        t(-1, 1, 'fleece'),
        t(0, 1, 'stone'),
      ],
      pieces: [
        p('town', 2, 0, 0, 2),
        p('road', 2, 0, 0, 1),
        p('road', 2, 0, 0, 2),
        p('camp', 2, 0, 0, 0),
        p('town', 3, -1, 1, 0),
        p('road', 3, -1, 1, 5),
        p('camp', 3, -1, 1, 4),
        p('road', 3, -1, 1, 4),
      ],
      harbours: [{ hex: { q: -1, r: 1 }, edge: 3, ratio: 3 }],
    },
  ],
  ...MIDDAY,
  shallow: 0x7fe3e0,
  camera: { from: [0, 8.2, 9.6], to: [0, 0.4, 0.1], view: 23.5 },
};

function hexShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let k = 0; k <= 6; k += 1) {
    const a = ((30 + 60 * k) * Math.PI) / 180;
    if (k === 0) shape.moveTo(radius * Math.cos(a), radius * Math.sin(a));
    else shape.lineTo(radius * Math.cos(a), radius * Math.sin(a));
  }
  return shape;
}

/** One see-through colour for all of it: drawn into the depth, so that overlaps do not add up. */
function flat(colour: number, opacity: number, order: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: colour, opacity, transparent: true });
  m.toneMapped = false;
  m.userData.order = order;
  return m;
}

function layFlat(shape: THREE.Shape, material: THREE.Material, at: HexCoord, y: number) {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), material);
  const { x, z } = hexToWorld(at, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

/** The light water round the coast: two steps, each a union of round spots with one opacity. */
function shallows(tiles: BoardTile[], colour: number): THREE.Group {
  const group = new THREE.Group();
  [
    { radius: 1.46, opacity: 0.32, y: CUT - 0.02 },
    { radius: 1.22, opacity: 0.55, y: CUT - 0.01 },
  ].forEach(({ radius, opacity, y }) => {
    const material = flat(colour, opacity, 0);
    for (const tile of tiles) {
      const round = new THREE.Shape();
      round.absarc(0, 0, radius, 0, Math.PI * 2);
      group.add(layFlat(round, material, tile, y));
    }
  });
  return group;
}

async function isleOf(isle: Isle, scene: Scene): Promise<THREE.Object3D> {
  const terrain = new TerrainRenderer(1, true);
  const tokens = new TokenRenderer('card');
  const pieces = new PieceFactory();
  await Promise.all([
    terrain.loadModels(bundledModel),
    tokens.load(bundledModel),
    pieces.load(bundledModel),
  ]);
  const group = new THREE.Group();
  group.add(terrain.buildBoard(isle.tiles), tokens.build(isle.tiles, 1, TILE_HEIGHT, 0));
  group.add(pieces.build(isle.pieces ?? [], isle.harbours ?? [], 1));
  if (isle.robber !== undefined) {
    const robber = await pieces.buildRobber(bundledModel, isle.robber, 1, null);
    if (robber !== null) group.add(robber);
  }
  if (isle.lift !== undefined) {
    group.position.y = isle.lift.height;
    group.rotation.set(isle.lift.tilt, 0, -isle.lift.tilt * 0.7);
  }
  if (isle.dry !== true) group.add(shallows(isle.tiles, scene.shallow));
  return group;
}

function slotOf(at: HexCoord): THREE.Group {
  const group = new THREE.Group();
  const ring = hexShape(0.95);
  ring.holes.push(hexShape(0.83));
  group.add(layFlat(hexShape(0.95), flat(0xffffff, 0.25, 1), at, CUT + 0.02));
  group.add(layFlat(ring, flat(0xffe583, 1, 2), at, CUT + 0.03));
  return group;
}

export interface Order {
  scene: string;
  width: number;
  height: number;
  quality: number;
  /** Large pictures are drawn less oversized, or the browser runs out of room. */
  over?: number;
}

async function shoot({ scene: name, width, height, quality, over = OVER }: Order): Promise<string> {
  const plan = SCENES[name];
  if (plan === undefined) throw new Error(`no scene ${name}`);
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    stencil: true,
  });
  renderer.setSize(width * over, height * over, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(plan.sky.colour, plan.sky.ground, plan.sky.power));
  const sun = new THREE.DirectionalLight(plan.sun.colour, plan.sun.power);
  sun.position.set(...plan.sun.from);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.mapSize.set(4096, 4096);
  const reach = plan.reach ?? 5;
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 40,
  });
  const fill = new THREE.DirectionalLight(0xb9dcff, 0.7);
  fill.position.set(-6, 5, 12);
  scene.add(sun, fill);

  // The buried part of the tiles is cut off, which leaves slabs; a raised tile is cut along its own ground.
  const water = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CUT);
  renderer.localClippingEnabled = true;
  for (const isle of plan.isles) {
    const group = await isleOf(isle, plan);
    group.updateMatrixWorld(true);
    const cut = water.clone().applyMatrix4(group.matrixWorld);
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      const own = [mesh.material].flat().map((m) => {
        if (m instanceof THREE.MeshBasicMaterial && m.userData.order !== undefined) return m;
        const copy = m.clone();
        copy.clippingPlanes = [cut];
        copy.clipShadows = true;
        return copy;
      });
      mesh.material = own.length === 1 && own[0] !== undefined ? own[0] : own;
    });
    scene.add(group);
  }
  for (const at of plan.slots ?? []) scene.add(slotOf(at));
  // Every spot of one see-through colour only once.
  let ref = 0;
  const refs = new Map<THREE.Material, number>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mesh = o as THREE.Mesh;
    const m = mesh.material;
    if (!(m instanceof THREE.MeshBasicMaterial) || m.userData.order === undefined) return;
    if (!refs.has(m)) refs.set(m, (ref += 1));
    m.stencilWrite = true;
    m.stencilRef = refs.get(m) ?? 0;
    m.stencilFunc = THREE.NotEqualStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp;
    m.depthWrite = false;
    mesh.renderOrder = refs.get(m) ?? 0;
  });

  const camera = new THREE.PerspectiveCamera(plan.camera.view, width / height, 0.5, 60);
  camera.position.set(...plan.camera.from);
  camera.lookAt(...plan.camera.to);
  renderer.render(scene, camera);

  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const ctx = small.getContext('2d');
  if (ctx === null) throw new Error('no canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  renderer.dispose();
  renderer.forceContextLoss();
  return small.toDataURL('image/webp', quality);
}

Object.assign(window, { shoot });
document.title = 'ready';
