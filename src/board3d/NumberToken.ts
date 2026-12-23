import * as THREE from 'three';
import { enableShadows, loadModel, type ModelUrl } from './assets';
import { hexToWorld, pipCount, type BoardTile } from './layout';
import { BRASS } from './palette';

/**
 * A raised hexagonal brass medallion with a dark face. The numeral sits in the upper part of the face and
 * the probability dots in their own row below it, with the layout computed so that they can never overlap.
 * (Our own token shape: not a round cream disc.)
 *
 * The medallion itself is `tokens/token.glb` (nodes `Token_Rim` and `Token_Face`, unit size). The
 * numeral is painted on the face at runtime with a canvas: no font file is loaded, so it works offline.
 */
const FACE = 256;

/** 'brass' is the original hexagon; 'gold' and 'card' are the round pilots (tokens/token_<style>.glb). */
export type TokenStyle = 'brass' | 'gold' | 'card';
const TOKEN_FILE: Record<TokenStyle, string> = {
  brass: 'token',
  gold: 'token_gold',
  card: 'token_card',
};
/** Token radius relative to the tile, and for the round tokens the printed face's radius and height at unit size. */
const TOKEN_RADIUS: Record<TokenStyle, number> = { brass: 0.36, gold: 0.34, card: 0.34 };
const ROUND_FACE = {
  gold: { radius: 0.83, height: 0.195, top: 0.24 },
  card: { radius: 0.985, height: 0.132, top: 0.132 },
} as const;
/** Tokens float this far above the tile, clear of its sand pad. */
const LIFT = 0.01;

/**
 * Paints a round token face. 6 and 8 are red, and also heavier and ringed, so that colour is not the only cue.
 * The card style counts chances with short bars, the gold style with dots. `small` moves the number to the near
 * edge, to be read in front of the robber.
 */
function paintRoundFace(
  ctx: CanvasRenderingContext2D,
  value: number,
  ox: number,
  oy: number,
  style: 'gold' | 'card',
  small = false,
): void {
  const hot = value === 6 || value === 8;
  const card = style === 'card';
  const cx = ox + FACE / 2;
  ctx.fillStyle = card ? '#ffffff' : '#ffc928';
  ctx.fillRect(ox, oy, FACE, FACE);
  const ink = hot ? '#c8101e' : card ? '#26303c' : '#17130a';
  if (card || hot) {
    ctx.strokeStyle = hot ? ink : '#b9c0c8';
    ctx.lineWidth = hot ? 9 : 4;
    ctx.beginPath();
    ctx.arc(cx, oy + FACE / 2, FACE * (card ? 0.435 : 0.455), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  if (small) {
    ctx.translate(cx, oy + FACE * 0.9);
    ctx.scale(0.58, 0.58);
    ctx.translate(-cx, -(oy + FACE * 0.83));
  }
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 ${value >= 10 ? 132 : 156}px "Arial Black", system-ui, sans-serif`;
  // Centre the digits by their real outline: fonts differ in how they sit on the line.
  const box = ctx.measureText(String(value));
  const digits = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
  const squeeze = Math.min(1, (FACE * 0.66) / box.width, (FACE * 0.47) / digits);
  ctx.save();
  ctx.translate(cx, oy + FACE * 0.415);
  ctx.scale(squeeze, squeeze);
  ctx.fillText(String(value), 0, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  ctx.restore();

  const pips = pipCount(value);
  const gap = card ? 24 : 31;
  for (let i = 0; i < pips; i += 1) {
    const x = cx + (i - (pips - 1) / 2) * gap;
    if (card) ctx.fillRect(x - 6.5, oy + FACE * 0.7, 13, 32);
    else {
      ctx.beginPath();
      ctx.arc(x, oy + FACE * 0.755, 12.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Where the robber stands on a token: how high, and how far behind the centre so that its base is on the token. */
export function robberSpot(style: TokenStyle, size: number): { height: number; back: number } {
  const radius = TOKEN_RADIUS[style] * size;
  return {
    height: LIFT + radius * (style === 'brass' ? 0.24 : ROUND_FACE[style].top),
    back: 0.165 * size,
  };
}

/** A face laid over the token under the robber, with the number moved to where the robber does not hide it. */
export function createRobberFace(value: number, style: 'gold' | 'card', size: number): THREE.Mesh {
  const { canvas, ctx } = newContext(FACE, FACE);
  paintRoundFace(ctx, value, 0, 0, style, true);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const radius = TOKEN_RADIUS[style] * size;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(radius * ROUND_FACE[style].radius, 48),
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  face.name = 'robber-number';
  face.rotation.x = -Math.PI / 2;
  face.position.y = LIFT + radius * ROUND_FACE[style].height + 0.001;
  face.receiveShadow = true;
  return face;
}
const faceCache = new Map<number, THREE.CanvasTexture>();

function hexPath(ctx: CanvasRenderingContext2D, ox: number, oy: number, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    const x = ox + FACE / 2 + Math.cos(a) * radius;
    const y = oy + FACE / 2 + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Paints one token face into the FACE x FACE square whose top-left corner is (ox, oy). */
function paintFace(
  ctx: CanvasRenderingContext2D,
  value: number,
  ox: number,
  oy: number,
  hexagonal: boolean,
): void {
  const hot = value === 6 || value === 8;
  const ink = hot ? '#ff8f7a' : '#f4ecd6';
  ctx.fillStyle = '#17323f';
  ctx.fillRect(ox, oy, FACE, FACE);
  ctx.strokeStyle = hot ? '#ff8f7a' : '#c9a24a';
  ctx.lineWidth = hot ? 8 : 4;
  if (hexagonal) hexPath(ctx, ox, oy, FACE * 0.45);
  else {
    ctx.beginPath();
    ctx.arc(ox + FACE / 2, oy + FACE / 2, FACE * 0.45, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Numeral: its own band, centred a little above the middle.
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${value >= 10 ? 104 : 120}px system-ui, sans-serif`;
  ctx.fillText(String(value), ox + FACE / 2, oy + FACE * 0.43);

  // Dots: one row, evenly spaced, clearly below the numeral band.
  const pips = pipCount(value);
  const gap = 26;
  const start = ox + FACE / 2 - ((pips - 1) * gap) / 2;
  for (let i = 0; i < pips; i += 1) {
    ctx.beginPath();
    ctx.arc(start + i * gap, oy + FACE * 0.77, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function newContext(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}

/** Texture for the greybox token's round face. */
function drawFace(value: number): THREE.CanvasTexture {
  const cached = faceCache.get(value);
  if (cached) return cached;
  const { canvas, ctx } = newContext(FACE, FACE);
  paintFace(ctx, value, 0, 0, false);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  faceCache.set(value, texture);
  return texture;
}

// All faces share one atlas, 4 x 3 cells for the numbers 2 to 12, so every token face is one draw call.
const ATLAS_COLS = 4;
const ATLAS_ROWS = 3;
const atlasCell = (value: number) => ({
  col: (value - 2) % ATLAS_COLS,
  row: Math.floor((value - 2) / ATLAS_COLS),
});

function createAtlas(style: TokenStyle): THREE.CanvasTexture {
  const { canvas, ctx } = newContext(FACE * ATLAS_COLS, FACE * ATLAS_ROWS);
  ctx.fillStyle = style === 'brass' ? '#17323f' : style === 'card' ? '#ffffff' : '#ffc928';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let value = 2; value <= 12; value += 1) {
    const { col, row } = atlasCell(value);
    if (style === 'brass') paintFace(ctx, value, col * FACE, row * FACE, true);
    else paintRoundFace(ctx, value, col * FACE, row * FACE, style);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.flipY = false; // glTF UVs run from the top of the image, so the canvas is not flipped
  return texture;
}

const rimMaterial = new THREE.MeshStandardMaterial({
  color: BRASS,
  metalness: 0.55,
  roughness: 0.4,
});

/** Greybox token (a code-made brass hexagon with a round face), used when token.glb is missing. */
export function createNumberToken(value: number, radius: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `token-${String(value)}`;
  const height = radius * 0.28;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.05, height, 6),
    rimMaterial,
  );
  rim.rotation.y = Math.PI / 6; // flat edge towards the camera
  rim.position.y = height / 2;
  rim.castShadow = true;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.88, 48),
    new THREE.MeshStandardMaterial({ map: drawFace(value), roughness: 0.55 }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = height + 0.004;
  group.add(rim, face);
  return group;
}

/** Draws every token of a board: from the GLB as instances, or the greybox if the model is missing. */
export class TokenRenderer {
  private rim: THREE.Mesh | null = null;
  private face: THREE.Mesh | null = null;

  constructor(private readonly style: TokenStyle = 'brass') {}

  async load(url: ModelUrl): Promise<boolean> {
    const scene = await loadModel(url(`tokens/${TOKEN_FILE[this.style]}.glb`));
    if (!scene) return false;
    enableShadows(scene, true, true);
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o as THREE.Mesh;
      if (m.name === 'Token_Rim') this.rim = m;
      if (m.name === 'Token_Face') this.face = m;
    });
    return this.rim !== null && this.face !== null;
  }

  /** `y` is the height of the tile centre, `radius` the token size relative to a tile of size `size`. */
  /** `yaw` turns every number about its own middle, to face a view from another side. */
  build(tiles: BoardTile[], size: number, y: number, yaw = 0): THREE.Group {
    const group = new THREE.Group();
    group.name = 'tokens';
    const radius = size * TOKEN_RADIUS[this.style];
    const withToken = tiles.filter((t) => t.token !== null);
    const { rim, face } = this;
    if (!rim || !face) {
      for (const tile of withToken) {
        const p = hexToWorld(tile, size);
        const token = createNumberToken(tile.token ?? 0, radius);
        token.position.set(p.x, y + 0.01, p.z + size * 0.02);
        token.rotation.y = yaw;
        group.add(token);
      }
      return group;
    }
    const place = new THREE.Matrix4();
    const scale = new THREE.Vector3(radius, radius, radius);
    const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const at = new THREE.Vector3();

    const rims = new THREE.InstancedMesh(rim.geometry, rim.material, withToken.length);
    rims.name = 'token-rims';
    rims.castShadow = rims.receiveShadow = true;
    withToken.forEach((tile, i) => {
      const p = hexToWorld(tile, size);
      rims.setMatrixAt(
        i,
        place.compose(at.set(p.x, y + LIFT, p.z), facing, scale).multiply(rim.matrixWorld),
      );
    });
    group.add(rims);

    // All faces merged into one mesh whose UVs point into the numeral atlas (read through the attribute
    // accessors, so the quantised positions and UVs in the file are decoded correctly).
    const source = face.geometry;
    const position = source.getAttribute('position');
    const uv = source.getAttribute('uv');
    const normal = source.getAttribute('normal');
    const index = source.index;
    if (!index) throw new Error('token.glb: Token_Face needs an index');
    const count = position.count;
    const positions = new Float32Array(count * withToken.length * 3);
    const normals = new Float32Array(count * withToken.length * 3);
    const uvs = new Float32Array(count * withToken.length * 2);
    const vertices = count * withToken.length;
    const indices = new (vertices > 65_535 ? Uint32Array : Uint16Array)(
      index.count * withToken.length,
    );
    const v = new THREE.Vector3();
    withToken.forEach((tile, t) => {
      const p = hexToWorld(tile, size);
      const m = place.compose(at.set(p.x, y + LIFT, p.z), facing, scale).multiply(face.matrixWorld);
      const { col, row } = atlasCell(tile.token ?? 2);
      for (let i = 0; i < count; i += 1) {
        const o = t * count + i;
        v.fromBufferAttribute(position, i)
          .applyMatrix4(m)
          .toArray(positions, o * 3);
        v.fromBufferAttribute(normal, i)
          .transformDirection(m)
          .toArray(normals, o * 3);
        uvs[o * 2] = (col + uv.getX(i)) / ATLAS_COLS;
        uvs[o * 2 + 1] = (row + uv.getY(i)) / ATLAS_ROWS;
      }
      for (let i = 0; i < index.count; i += 1)
        indices[t * index.count + i] = t * count + index.getX(i);
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    merged.setIndex(new THREE.BufferAttribute(indices, 1));
    const faces = new THREE.Mesh(
      merged,
      new THREE.MeshStandardMaterial({ map: createAtlas(this.style), roughness: 0.55 }),
    );
    faces.name = 'token-faces';
    faces.receiveShadow = true;
    group.add(faces);
    return group;
  }
}
