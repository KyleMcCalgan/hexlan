// The water of a board with sea spaces: a light panel for each space, shallows with foam round every island, and the
// shadows of the islands. Without sea spaces there is none of it, and the page shows through as it always has.
import * as THREE from 'three';
import { cornerToWorld, hexToWorld, type HexCoord, type SeaSpace } from './layout';
import { paintCanvas } from './paintCanvas';
import { SPACE } from './palette';

const ROOT3 = Math.sqrt(3);
/** Pixels for one tile size; the shallows are soft. */
const DETAIL = 72;
/** How far the painted water reaches beyond the middle of the outermost spaces. */
const ROOM = 1.5;

/** A hexagon with rounded corners, as a path in the ground plane. */
function hexagon(radius: number, round: number): THREE.Shape {
  const shape = new THREE.Shape();
  const corner = (k: number) => {
    const a = ((30 + 60 * k) * Math.PI) / 180;
    return new THREE.Vector2(Math.cos(a) * radius, Math.sin(a) * radius);
  };
  for (let k = 0; k < 6; k += 1) {
    const [before, at, after] = [corner(k - 1), corner(k), corner(k + 1)];
    const from = at.clone().lerp(before, round);
    const to = at.clone().lerp(after, round);
    if (k === 0) shape.moveTo(from.x, from.y);
    else shape.lineTo(from.x, from.y);
    shape.quadraticCurveTo(at.x, at.y, to.x, to.y);
  }
  shape.closePath();
  return shape;
}

const flat = (colour: number, opacity: number) => {
  const m = new THREE.MeshBasicMaterial({
    color: colour,
    opacity,
    transparent: true,
    depthWrite: false,
  });
  m.toneMapped = false;
  return m;
};

function panels(sea: readonly SeaSpace[], size: number, y: number): THREE.InstancedMesh[] {
  const ring = hexagon(0.955, 0.1);
  ring.holes.push(hexagon(0.915, 0.1));
  return (
    [
      [hexagon(0.915, 0.1), flat(SPACE.fill, 0.13), 1],
      [ring, flat(SPACE.line, 0.36), 2],
    ] as const
  ).map(([shape, material, order]) => {
    const geometry = new THREE.ShapeGeometry(shape, 3);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geometry, material, sea.length);
    sea.forEach((space, i) => {
      const { x, z } = hexToWorld(space, size);
      mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(size, 1, size).setPosition(x, y, z));
    });
    mesh.renderOrder = order;
    return mesh;
  });
}

/** Light water round every island, and a broken line of foam along its shore. */
function shallows(land: readonly HexCoord[], size: number, y: number): THREE.Mesh {
  const at = land.map((h) => hexToWorld(h, size));
  const [xs, zs] = [at.map((p) => p.x), at.map((p) => p.z)];
  const box = {
    x: Math.min(...xs) - ROOM * size,
    z: Math.min(...zs) - ROOM * size,
    w: Math.max(...xs) - Math.min(...xs) + 2 * ROOM * size,
    h: Math.max(...zs) - Math.min(...zs) + 2 * ROOM * size,
  };
  const { canvas, ctx } = paintCanvas(Math.round(box.w * DETAIL), Math.round(box.h * DETAIL));
  ctx.setTransform(DETAIL, 0, 0, DETAIL, -box.x * DETAIL, -box.z * DETAIL);
  ctx.lineJoin = ctx.lineCap = 'round';
  const trace = (hex: HexCoord) => {
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const p = cornerToWorld(hex, k, size);
      ctx.lineTo(p.x, p.z);
    }
    ctx.closePath();
  };
  // One opaque layer over the other, each a little narrower: together they fade out to sea.
  const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;
  for (const [reach, alpha] of [
    [0.44, 0.2],
    [0.33, 0.34],
    [0.22, 0.55],
  ] as const) {
    const layer = paintCanvas(canvas.width, canvas.height);
    layer.ctx.setTransform(ctx.getTransform());
    layer.ctx.lineJoin = 'round';
    layer.ctx.fillStyle = layer.ctx.strokeStyle = css(SPACE.shallow);
    layer.ctx.lineWidth = reach * 2 * size;
    for (const hex of land) {
      layer.ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const p = cornerToWorld(hex, k, size);
        layer.ctx.lineTo(p.x, p.z);
      }
      layer.ctx.closePath();
      layer.ctx.fill();
      layer.ctx.stroke();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
  }
  ctx.strokeStyle = css(SPACE.foam);
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 0.1 * size;
  for (const hex of land) {
    trace(hex);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = flat(0xffffff, 1);
  material.map = map;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(box.w, box.h), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(box.x + box.w / 2, y, box.z + box.h / 2);
  mesh.renderOrder = 3;
  return mesh;
}

/** All the water of a board. Made for it alone: everything in it can be thrown away with it. */
export function seaSurface(
  sea: readonly SeaSpace[],
  land: readonly HexCoord[],
  size: number,
  level: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sea';
  if (sea.length === 0) return group;
  group.add(...panels(sea, size, level + 0.004));
  if (land.length > 0) group.add(shallows(land, size, level + 0.006));
  const all = [...sea, ...land].map((h) => hexToWorld(h, size));
  const [xs, zs] = [all.map((p) => p.x), all.map((p) => p.z)];
  const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 2 * ROOT3 * size, h + 4 * size),
    new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    level + 0.008,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  );
  shade.receiveShadow = true;
  shade.renderOrder = 4;
  group.add(shade);
  return group;
}
