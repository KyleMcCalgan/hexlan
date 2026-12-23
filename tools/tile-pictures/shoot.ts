import * as THREE from 'three';
import { loadModel } from '../../src/board3d/assets';
import { bundledModel } from '../../src/board3d/models';
import { hexToWorld, type Terrain } from '../../src/board3d/layout';
import { portMatrices } from '../../src/board3d/Ports';
import { TILE_HEIGHT, TerrainRenderer, tileYaw } from '../../src/board3d/TerrainRenderer';
import {
  HARBOUR_BOX,
  LEAN,
  ROBBER_BOX,
  TERRAIN_BOX,
  type PictureBox,
} from '../../src/ui/board/picture-boxes';

// Takes the pictures of the flat board from the models of the 3D one: see ../make-tile-pictures.mjs.

/** Drawn this much larger and then made smaller, which smooths the edges. */
const OVER = 4;

export type Order = {
  /** Pixels for one tile size. */
  scale: number;
  quality: number;
} & (
  | { what: 'terrain'; terrain: Terrain; turn: number }
  | { what: 'harbour'; angle: number }
  | { what: 'robber' }
);

/** A tile that the board does not turn by itself, moved so that its middle is at the origin, then turned. */
async function tileOf(terrain: Terrain, turn: number): Promise<THREE.Object3D> {
  const terrains = new TerrainRenderer(1, true);
  await terrains.loadModels(bundledModel);
  let q = 0;
  while (Math.abs(tileYaw({ q, r: 0 })) > 0.01) q += 1;
  const tile = terrains.buildBoard([{ q, r: 0, terrain, token: null }]);
  const at = hexToWorld({ q, r: 0 }, 1);
  tile.position.set(-at.x, 0, -at.z);
  const turned = new THREE.Group();
  turned.rotation.y = turn;
  turned.add(tile);
  return turned;
}

async function modelOf(path: string): Promise<THREE.Group> {
  const model = await loadModel(bundledModel(path));
  if (model === null) throw new Error(`no model ${path}`);
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return model.clone(true);
}

/** The dock and its sign as the board places them; the face of the sign is drawn by the app. */
async function harbour(angle: number): Promise<THREE.Object3D> {
  const { dock, sign } = portMatrices({
    x: 0,
    z: 0,
    angle: (angle * Math.PI) / 180,
    resource: undefined,
    ratio: 3,
  });
  const group = new THREE.Group();
  for (const [path, matrix] of [
    ['harbour/port.glb', dock],
    ['harbour/sign.glb', sign],
  ] as const) {
    const holder = new THREE.Group();
    holder.applyMatrix4(matrix);
    holder.add(await modelOf(path));
    group.add(holder);
  }
  return group;
}

async function robber(): Promise<THREE.Object3D> {
  const figure = await modelOf('pieces/robber.glb');
  const group = new THREE.Group();
  group.position.y = TILE_HEIGHT;
  group.add(figure);
  return group;
}

async function shoot(order: Order): Promise<string> {
  const box: PictureBox =
    order.what === 'terrain' ? TERRAIN_BOX : order.what === 'harbour' ? HARBOUR_BOX : ROBBER_BOX;
  const [width, height] = [box.right - box.left, box.bottom - box.top];
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(width * order.scale * OVER, height * order.scale * OVER, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TILE_HEIGHT - 0.27))];
  const scene = new THREE.Scene();
  // The same light as in BoardScene.ts.
  scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1d6, 3);
  sun.position.set(9, 16, 7);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 5, far: 40 });
  const fill = new THREE.DirectionalLight(0xb9dcff, 0.7);
  fill.position.set(-6, 5, 12);
  scene.add(sun, fill);
  scene.add(
    order.what === 'terrain'
      ? await tileOf(order.terrain, order.turn)
      : order.what === 'harbour'
        ? await harbour(order.angle)
        : await robber(),
  );

  const camera = new THREE.OrthographicCamera(box.left, box.right, -box.top, -box.bottom, 1, 30);
  camera.up.set(0, 0, -1);
  camera.position.set(0, 20, 0);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  // Everything keeps its place on the ground; only its height leans up the picture.
  const slant = new THREE.Matrix4();
  slant.elements[9] = LEAN;
  slant.elements[13] = LEAN * (20 - TILE_HEIGHT);
  camera.projectionMatrix.multiply(slant);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  renderer.render(scene, camera);

  const small = document.createElement('canvas');
  small.width = Math.round(width * order.scale);
  small.height = Math.round(height * order.scale);
  const ctx = small.getContext('2d');
  if (ctx === null) throw new Error('no canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  renderer.dispose();
  renderer.forceContextLoss();
  return small.toDataURL('image/webp', order.quality);
}

Object.assign(window, { shoot });
document.title = 'ready';
