import * as THREE from 'three';
import { pipCount } from './layout';
import { BRASS } from './palette';

/**
 * A raised hexagonal brass medallion with a dark face. The numeral sits in the upper part of the
 * face and the probability dots in their own row below it, with the layout computed so that they
 * can never overlap. (Our own token shape: not a round cream disc.)
 */
const FACE = 256;
const faceCache = new Map<number, THREE.CanvasTexture>();

function drawFace(value: number): THREE.CanvasTexture {
  const cached = faceCache.get(value);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FACE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const hot = value === 6 || value === 8;
  ctx.fillStyle = '#17323f';
  ctx.fillRect(0, 0, FACE, FACE);
  ctx.strokeStyle = hot ? '#ff8f7a' : '#c9a24a';
  ctx.lineWidth = hot ? 7 : 4;
  ctx.beginPath();
  ctx.arc(FACE / 2, FACE / 2, FACE * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  // Numeral: its own band, centred a little above the middle.
  ctx.fillStyle = hot ? '#ff8f7a' : '#f4ecd6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${value >= 10 ? 108 : 124}px system-ui, sans-serif`;
  ctx.fillText(String(value), FACE / 2, FACE * 0.43);

  // Dots: one row, evenly spaced, clearly below the numeral band.
  const pips = pipCount(value);
  const gap = 26;
  const start = FACE / 2 - ((pips - 1) * gap) / 2;
  for (let i = 0; i < pips; i += 1) {
    ctx.beginPath();
    ctx.arc(start + i * gap, FACE * 0.78, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  faceCache.set(value, texture);
  return texture;
}

const rimMaterial = new THREE.MeshStandardMaterial({
  color: BRASS,
  metalness: 0.55,
  roughness: 0.4,
});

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
