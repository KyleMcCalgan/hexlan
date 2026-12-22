// Raw GLBs (from Blender) -> runtime GLBs in src/board3d/models/: dedup, prune, quantise, meshopt compression.
//
//   node scripts/export/optimize.mjs [rawDir] [outDir]
//
// Names are the contract between the models and src/board3d/, so nothing here may merge, rename or
// flatten nodes or materials (no join(), flatten() or palette()). Only dev dependencies are used; the
// shipped game only needs three's MeshoptDecoder, which is bundled (no CDN).
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rawDir = resolve(process.argv[2] ?? join(root, 'build', 'pilot', 'raw', 'contract'));
const outDir = resolve(process.argv[3] ?? join(root, '..', '..', 'src', 'board3d', 'models'));

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (name.endsWith('.glb')) yield p;
  }
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .setLogger(new Logger(Logger.Verbosity.WARN))
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/**
 * Static scenery (terrain, island, rocks) does not need per-colour materials at runtime. This writes each
 * opaque material's colour into the vertex colours and switches every primitive to one shared material, so
 * join() can merge a whole tile into a single mesh: one draw call per tile type instead of six.
 * Translucent and emissive materials (the foam) are left alone. Pieces keep their materials, because their
 * seat colour is swapped at runtime.
 */
function bakeColours() {
  return (doc) => {
    const shared = doc
      .createMaterial('Baked_Vertex_Colour')
      .setBaseColorFactor([1, 1, 1, 1])
      .setRoughnessFactor(0.85)
      .setMetallicFactor(0);
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const material = prim.getMaterial();
        const colour = prim.getAttribute('COLOR_0');
        if (!material || !colour || material.getAlphaMode() !== 'OPAQUE') continue;
        if (material.getEmissiveFactor().some((v) => v > 0)) continue;
        const factor = material.getBaseColorFactor();
        const out = new Float32Array(colour.getCount() * 4);
        const tmp = [];
        for (let i = 0; i < colour.getCount(); i += 1) {
          colour.getElement(i, tmp);
          out[i * 4] = tmp[0] * factor[0];
          out[i * 4 + 1] = tmp[1] * factor[1];
          out[i * 4 + 2] = tmp[2] * factor[2];
          out[i * 4 + 3] = 1;
        }
        const baked = doc.createAccessor().setType('VEC4').setArray(out).setBuffer(colour.getBuffer());
        prim.setAttribute('COLOR_0', baked);
        prim.setMaterial(shared);
      }
    }
  };
}

const BAKE = new Set(['terrain', 'environment']); // folders of static scenery
const rows = [];
const totals = {};
for (const file of walk(rawDir)) {
  const rel = relative(rawDir, file);
  const doc = await io.read(file);
  const bake = BAKE.has(rel.split(sep)[0]);
  await doc.transform(
    dedup(),
    ...(bake ? [bakeColours(), flatten(), joinMeshes({ keepMeshes: false, keepNamed: false })] : []),
    // keepAttributes: the token face's TEXCOORD_0 is used by a texture painted at runtime, not by the file
    prune({ keepLeaves: true, keepAttributes: true }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: bake ? 16 : 8 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  const target = join(outDir, rel);
  mkdirSync(dirname(target), { recursive: true });
  await io.write(target, doc);
  const raw = statSync(file).size;
  const out = statSync(target).size;
  const gz = gzipSync(readFileSync(target), { level: 9 }).length;
  const group = rel.split(sep)[0];
  totals[group] = (totals[group] ?? 0) + gz;
  rows.push({ file: rel.split(sep).join('/'), 'raw KB': (raw / 1024).toFixed(1), 'opt KB': (out / 1024).toFixed(1), 'gzip KB': (gz / 1024).toFixed(1) });
}
console.table(rows);
for (const [group, bytes] of Object.entries(totals)) console.log(`${group}: ${(bytes / 1024).toFixed(1)} KB gzipped`);
