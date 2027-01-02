import * as THREE from 'three';
import { DUST_MS, FALL_MS, PUFFS, puffAt } from './drop';

/** A small ring of dust around each piece that has just landed. It belongs to no piece and takes itself away. */
export class Dust {
  readonly group = new THREE.Group();
  private readonly shape = new THREE.IcosahedronGeometry(1, 2);
  private readonly material = new THREE.MeshLambertMaterial({
    color: 0xfff4de,
    emissive: 0x8c7f6a,
    transparent: true,
    depthWrite: false,
  });

  constructor(
    places: readonly { x: number; z: number; y?: number }[],
    ground: number,
    private readonly since: number,
  ) {
    this.group.name = 'dust';
    for (const { x, z, y = ground } of places) {
      const ring = new THREE.Group();
      ring.position.set(x, y, z);
      for (let i = 0; i < PUFFS; i += 1) ring.add(new THREE.Mesh(this.shape, this.material));
      this.group.add(ring);
    }
    this.update(since);
  }

  /** Moves the puffs to where they are now; false when they are gone. */
  update(now: number): boolean {
    const ms = now - this.since - FALL_MS;
    this.group.visible = ms >= 0;
    for (const ring of this.group.children) {
      ring.children.forEach((puff, i) => {
        const { out, lift, size, opacity } = puffAt(ms, i);
        const angle = ((i + 0.3 * (i % 2)) / PUFFS) * Math.PI * 2;
        puff.position.set(Math.cos(angle) * out, lift, Math.sin(angle) * out);
        puff.scale.setScalar(size);
        this.material.opacity = opacity;
      });
    }
    return ms < DUST_MS;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.shape.dispose();
    this.material.dispose();
  }
}
