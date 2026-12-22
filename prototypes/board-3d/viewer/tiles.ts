// Viewer 1: a menu of every pilot model, shown one at a time. Built by scripts/viewer/build.mjs.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { enableShadows, loadModel } from '../../../src/board3d/assets';
import { groundPattern } from '../../../src/board3d/GroundPattern';
import type { Terrain } from '../../../src/board3d/layout';
import { PieceFactory } from '../../../src/board3d/Pieces';
import { SEAT_COLOUR } from '../../../src/board3d/palette';
import { TokenRenderer } from '../../../src/board3d/NumberToken';
import { TILE_HEIGHT } from '../../../src/board3d/TerrainRenderer';
import { button, element } from './ui';

/** The page carries its models: see scripts/viewer/build.mjs. */
const embedded = (path: string) => `assets/${path}`;

const TILES: Terrain[] = ['timber', 'fleece', 'grain', 'clay', 'stone', 'barren'];
const PIECES = ['numbers', 'road', 'house', 'city', 'robber', 'ports'] as const;
type Name = Terrain | (typeof PIECES)[number];
const NAMES: Name[] = [...TILES, ...PIECES];
/** Piece models: file, and how much to enlarge it so that it fills the view. */
const PIECE_FILE: Partial<Record<Name, [string, number]>> = {
  road: ['pieces/road', 2.6],
  house: ['pieces/camp', 3.9],
  city: ['pieces/town', 3.1],
  robber: ['pieces/robber', 2.4],
};
const isTile = (name: Name): name is Terrain => (TILES as Name[]).includes(name);
const CUT = TILE_HEIGHT - 0.27; // show the slab as thick as the reference sheets draw it

const canvas = element('view') as HTMLCanvasElement;
const picture = element('reference') as HTMLImageElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -CUT)];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2f9be6);
// the same lights as the board
scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6a5a48, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 3);
sun.position.set(9, 16, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6 });
sun.shadow.normalBias = 0.01;
const fill = new THREE.DirectionalLight(0xb9dcff, 0.7);
fill.position.set(-6, 5, 12);
scene.add(sun, fill);

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.8;
controls.maxDistance = 9;
controls.maxPolarAngle = Math.PI * 0.47;

let pitch = 0.82; // the buildings and the robber are shown from lower down than the tiles
function resetView(): void {
  const aspect = window.innerWidth / window.innerHeight;
  const distance = 4.3 * Math.max(1, 1.05 / aspect);
  controls.target.set(0, TILE_HEIGHT + 0.05, 0);
  camera.position.copy(controls.target).add(new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(distance));
  controls.update();
}
function resize(): void {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
resetView();

const tokens = new TokenRenderer('card');
await tokens.load(embedded);
const token = tokens.build([{ q: 0, r: 0, terrain: 'timber', token: 8 }], 1, TILE_HEIGHT);
token.visible = false;
scene.add(token);

const holder = new THREE.Group();
scene.add(holder);
const menu = element('menu');
const items = new Map(NAMES.map((name) => [name, button(menu, name.charAt(0).toUpperCase() + name.slice(1), () => void show(name))]));
let current: Name = 'timber';
let seat = 0;

/** A piece in one player's colour. */
function dress(model: THREE.Object3D): THREE.Object3D {
  const piece = model.clone(true);
  piece.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    if (mesh.material.name === 'Seat_Colour') {
      mesh.material = new THREE.MeshStandardMaterial({ color: SEAT_COLOUR[seat] ?? 0x888888, roughness: 0.6, vertexColors: true });
    }
  });
  return piece;
}

async function build(name: Name): Promise<THREE.Object3D | null> {
  if (isTile(name)) {
    const tile = await loadModel(`assets/terrain/${name}.glb`);
    const pattern = groundPattern(name);
    if (!tile || !pattern) return tile;
    return new THREE.Group().add(tile.clone(true), pattern);
  }
  if (name === 'numbers') {
    const set = new TokenRenderer('card');
    await set.load(embedded);
    // four tokens side by side: 6 and 8 in red, and two ordinary ones
    const group = new THREE.Group();
    for (const [i, value] of [6, 8, 5, 11].entries()) {
      const one = set.build([{ q: 0, r: 0, terrain: 'barren', token: value }], 1.43, 0);
      one.position.set(i % 2 ? 0.55 : -0.55, TILE_HEIGHT, i < 2 ? -0.55 : 0.55);
      group.add(one);
    }
    return group;
  }
  if (name === 'ports') {
    // all six kinds, laid out like the reference sheet
    const pieces = new PieceFactory();
    await pieces.load(embedded);
    const kinds = [undefined, 'timber', 'fleece', 'grain', 'clay', 'stone'] as const;
    const ports = pieces.buildPorts(kinds.map((resource, i) => ({ x: (i % 3 - 1) * 1.25, z: i < 3 ? -1.35 : 0.1, angle: Math.PI / 2, resource })));
    ports.scale.setScalar(0.68);
    ports.position.y = CUT * 0.35;
    return new THREE.Group().add(ports);
  }
  const [file, scale] = PIECE_FILE[name] ?? ['', 1];
  const model = await loadModel(`assets/${file}.glb`);
  if (!model) return null;
  const piece = dress(model);
  const turntable = new THREE.Group();
  turntable.add(piece);
  if (name === 'road') piece.scale.set(0.62, 1, 1.25); // as the board stretches it to a tile edge
  piece.rotation.y = name === 'house' ? -Math.PI / 2 + 0.5 : 0.5; // front towards the sun
  turntable.scale.setScalar(scale);
  turntable.position.y = name === 'road' ? TILE_HEIGHT : CUT;
  return turntable;
}

async function show(name: Name): Promise<void> {
  current = name;
  location.hash = name.replace(' ', '-');
  for (const [key, item] of items) item.setAttribute('aria-current', String(key === name));
  picture.src = (window as unknown as { __references: Record<string, string> }).__references[name] ?? '';
  picture.alt = `Reference sheet for ${name}`;
  sheetButton.hidden = !picture.getAttribute('src');
  tokenButton.hidden = !isTile(name);
  seatButton.hidden = !['road', 'house', 'city'].includes(name);
  token.visible = isTile(name) && tokenButton.getAttribute('aria-pressed') === 'true';
  const model = await build(name);
  if (!model || current !== name) return;
  enableShadows(model);
  const wanted = ['house', 'city', 'robber'].includes(name) ? 0.5 : 0.82;
  if (wanted !== pitch) {
    pitch = wanted;
    resetView();
  }
  holder.clear();
  holder.add(model);
}
function step(by: number): void {
  const next = NAMES[(NAMES.indexOf(current) + by + NAMES.length) % NAMES.length];
  if (next) void show(next);
}

const tools = element('tools');
button(tools, 'Previous', () => { step(-1); });
button(tools, 'Next', () => { step(1); });
const tokenButton = button(tools, 'Number token', (on) => { token.visible = on; }, false);
const seatButton = button(tools, 'Player colour', () => {
  seat = (seat + 1) % SEAT_COLOUR.length;
  void show(current);
});
const sheetButton = button(tools, 'Reference image', (on) => { picture.hidden = !on; }, false);
button(tools, 'Spin', (on) => { controls.autoRotate = on; }, false);
button(tools, 'Reset view', resetView);
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

const start = NAMES.find((n) => n.replace(' ', '-') === location.hash.slice(1)) ?? 'timber';
await show(start);
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
document.body.dataset.ready = 'true';
