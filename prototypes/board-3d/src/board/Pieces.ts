import * as THREE from 'three';
import type { Harbour, Piece } from './layout';
import { cornerToWorld, hexToWorld } from './layout';
import { SEAT_COLOUR } from './palette';
import { TILE_HEIGHT } from './TerrainRenderer';

// Greybox pieces. Real models come from Blender (README TODO).
const mat = (c: number) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7 });

export function createPiece(piece: Piece, size: number): THREE.Group {
  const colour = SEAT_COLOUR[piece.seat] ?? 0x888888;
  const g = new THREE.Group();
  const s = size;
  if (piece.kind === 'road') {
    const a = cornerToWorld(piece.hex, piece.corner, s);
    const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, s);
    const len = Math.hypot(b.x - a.x, b.z - a.z) * 0.62;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07 * s, 0.14 * s), mat(colour));
    bar.position.set((a.x + b.x) / 2, TILE_HEIGHT + 0.05 * s, (a.z + b.z) / 2);
    bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    bar.castShadow = true;
    g.add(bar);
    return g;
  }
  const at = cornerToWorld(piece.hex, piece.corner, s);
  const big = piece.kind === 'town';
  const w = (big ? 0.34 : 0.24) * s;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.8, w), mat(colour));
  body.position.y = (w * 0.8) / 2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, w * 0.6, 4), mat(0x3a3a42));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = w * 0.8 + (w * 0.6) / 2;
  body.castShadow = roof.castShadow = true;
  g.add(body, roof);
  if (big) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, w * 1.4, w * 0.45), mat(colour));
    tower.position.set(w * 0.4, (w * 1.4) / 2, 0);
    tower.castShadow = true;
    g.add(tower);
  }
  g.position.set(at.x, TILE_HEIGHT, at.z);
  return g;
}

/** A short pier with a lantern post. Ratio is shown by the number of lanterns (2 or 3 means the ratio). */
export function createHarbour(harbour: Harbour, size: number): THREE.Group {
  const g = new THREE.Group();
  const c = hexToWorld(harbour.hex, size);
  // Edge e faces direction angle (-60 + 60 * e) degrees from +x (edge 0 = NE).
  const angle = ((-60 + 60 * harbour.edge) * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const reach = size * Math.sqrt(3) * 0.5;
  const pier = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 0.08, 0.26), mat(0x8a6a4b));
  pier.position.set(c.x + dx * (reach + size * 0.4), 0.38, c.z + dz * (reach + size * 0.4));
  pier.rotation.y = -angle;
  pier.castShadow = true;
  g.add(pier);
  for (let i = 0; i < harbour.ratio; i += 1) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), mat(0x5b4633));
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a,
        emissive: 0xffb84a,
        emissiveIntensity: 0.6,
      }),
    );
    const along = (i - (harbour.ratio - 1) / 2) * 0.28;
    const px = c.x + dx * (reach + size * 0.4) - dz * along;
    const pz = c.z + dz * (reach + size * 0.4) + dx * along;
    post.position.set(px, 0.65, pz);
    lamp.position.set(px, 0.95, pz);
    g.add(post, lamp);
  }
  return g;
}
