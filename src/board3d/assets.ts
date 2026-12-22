import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// One loader for every model. The meshopt decoder ships with three (bundled by Vite, no CDN), so the
// models load offline. A missing or broken file resolves to null and the caller uses its greybox.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<THREE.Group | null>>();

/** Turns a model's path, such as `terrain/timber.glb`, into the address to load it from. */
export type ModelUrl = (path: string) => string;

export function loadModel(url: string): Promise<THREE.Group | null> {
  let pending = cache.get(url);
  if (!pending) {
    pending = loader
      .loadAsync(url)
      .then((gltf) => gltf.scene)
      .catch(() => null);
    cache.set(url, pending);
  }
  return pending;
}

/** Marks every mesh of a loaded model as shadow caster and receiver. */
export function enableShadows(root: THREE.Object3D, cast = true, receive = true): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}
