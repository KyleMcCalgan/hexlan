// Turns the 3D board's models into plain JSON, which Blender can read: it does not know their compression.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Color, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MODELS = fileURLToPath(new URL('../../src/board3d/models/', import.meta.url));

/** Every mesh with its place, colours and normals; three's Y is up, Blender's Z. */
function meshesOf(scene) {
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const { position, normal, color } = o.geometry.attributes;
    const at = new Vector3();
    const points = [];
    const normals = [];
    const colours = [];
    const tint = new Color();
    for (let i = 0; i < position.count; i += 1) {
      at.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      points.push([at.x, -at.z, at.y]);
      if (normal !== undefined) {
        at.fromBufferAttribute(normal, i).transformDirection(o.matrixWorld);
        normals.push([at.x, -at.z, at.y]);
      }
      if (color === undefined) colours.push([1, 1, 1]);
      else {
        tint.fromBufferAttribute(color, i);
        colours.push([tint.r, tint.g, tint.b]);
      }
    }
    const index = o.geometry.index?.array ?? points.map((_, i) => i);
    const faces = [];
    for (let i = 0; i < index.length; i += 3) faces.push([index[i], index[i + 1], index[i + 2]]);
    const { name, color: base, roughness, metalness } = o.material;
    meshes.push({
      name: o.name,
      material: { name, colour: [base.r, base.g, base.b], roughness, metalness },
      points,
      normals,
      colours,
      faces,
    });
  });
  return meshes;
}

export async function writeModels(file) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = {};
  for (const path of readdirSync(MODELS, { recursive: true })) {
    if (!path.endsWith('.glb')) continue;
    const bytes = readFileSync(MODELS + path);
    const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const { scene } = await loader.parseAsync(data, '');
    models[path.replace(/^.*[\\/]/, '').replace('.glb', '')] = meshesOf(scene);
  }
  writeFileSync(file, JSON.stringify(models));
}
