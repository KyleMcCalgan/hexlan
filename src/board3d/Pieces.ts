import * as THREE from 'three';
import { enableShadows, loadModel, type ModelUrl } from './assets';
import type { Harbour, HexCoord, Piece } from './layout';
import { cornerToWorld, hexToWorld, pieceToWorld } from './layout';
import { createRobberFace, robberSpot, type TokenStyle } from './NumberToken';
import { HULL, SEAT_COLOUR } from './palette';
import { portMatrices, portPlace, signFaces, type PortPlace } from './Ports';
import { pirateModel, shipModel } from './Ships';
import { TILE_HEIGHT, WATER } from './TerrainRenderer';

/** Camps and towns are modelled at a natural size and drawn a little larger so they read on a phone. */
const PIECE_SCALE = 1.4;

const mat = (c: THREE.ColorRepresentation) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7 });

/** The piece's own colour, or the classic one of its seat. */
const colourOf = ({ seat, colour }: Piece): string =>
  colour ?? `#${(SEAT_COLOUR[seat] ?? 0x888888).toString(16).padStart(6, '0')}`;

type FileName = 'camp' | 'town' | 'road' | 'port' | 'sign';
type ModelName = FileName | 'ship';
const FILES: Record<FileName, string> = {
  camp: 'pieces/camp.glb',
  town: 'pieces/town.glb',
  road: 'pieces/road.glb',
  port: 'harbour/port.glb',
  sign: 'harbour/sign.glb',
};

/** Deterministic value in [0, 1) from a few numbers, so pieces keep their small variations between reloads. */
function hash(...v: number[]): number {
  const x = Math.sin(v.reduce((a, n, i) => a + n * (12.9898 + i * 7.233), 0)) * 43758.5453;
  return x - Math.floor(x);
}

/** How a ship is turned: its bow points to the right as the board is seen, or away where its edge runs straight up. */
function bowOf(piece: Piece, size: number, yaw: number): number {
  const a = cornerToWorld(piece.hex, piece.corner, size);
  const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const away = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const forwards = Math.abs(right) > 0.01 * size ? right > 0 : away > 0;
  return -Math.atan2(dz, dx) + (forwards ? 0 : Math.PI);
}

/** Where a road lies. Its model is about as long as a tile size along x. */
function roadMatrix(piece: Piece, size: number): THREE.Matrix4 {
  const a = cornerToWorld(piece.hex, piece.corner, size);
  const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
  const length = Math.hypot(b.x - a.x, b.z - a.z) * 0.62;
  return new THREE.Matrix4().compose(
    new THREE.Vector3((a.x + b.x) / 2, TILE_HEIGHT, (a.z + b.z) / 2),
    new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(b.z - a.z, b.x - a.x)),
    new THREE.Vector3(length, 1, 1.25),
  );
}
const UP = new THREE.Vector3(0, 1, 0);
const BAND = {
  shape: new THREE.BoxGeometry(0.13, 0.095, 0.132),
  look: new THREE.MeshStandardMaterial({ color: HULL.band, roughness: 0.7 }),
};

/** Along which axis of its model the ridge of a roof runs, and half its length there. */
const RIDGE = { camp: ['x', 0.91], town: ['z', 0.6] } as const;
interface Roof {
  kind: keyof typeof RIDGE;
  mark: 1 | 2;
}

/** The light bands over the roof of a neutral building, drawn by its material: one across the middle, or two. */
function addBands(look: THREE.MeshStandardMaterial, { kind, mark }: Roof): void {
  const [axis, half] = RIDGE[kind];
  const near = mark === 1 ? 'abs(vRidge)' : `abs(abs(vRidge) - ${(half * 0.42).toFixed(3)})`;
  const wide = (half * (mark === 1 ? 0.2 : 0.16)).toFixed(3);
  const { r, g, b } = new THREE.Color(HULL.band);
  const light = [r, g, b].map((x) => x.toFixed(4)).join(', ');
  look.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vRidge;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\nvRidge = position.${axis};`,
    );
    shader.fragmentShader = `varying float vRidge;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>\nif (${near} < ${wide}) diffuseColor.rgb = vec3(${light});`,
    );
  };
  look.customProgramCacheKey = () => `bands-${kind}-${String(mark)}`;
}

/**
 * Builds pieces and harbours from the `pieces` and `harbour` models, falling back to greybox
 * shapes for any that are missing. Everything of one kind and player is one InstancedMesh per model mesh, so a
 * board with dozens of pieces still costs only a handful of draw calls.
 *
 * Player colour: the model's `Seat_Colour` material is swapped for the piece's colour, and only the `Finial_<seat>`
 * shape is kept, so seats differ by shape as well as colour.
 */
export class PieceFactory {
  private readonly models = new Map<ModelName, THREE.Group>();
  private readonly seatMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly scratch = new THREE.Matrix4();

  async load(url: ModelUrl): Promise<ModelName[]> {
    const names = Object.keys(FILES) as FileName[];
    await Promise.all(
      names.map(async (name) => {
        const scene = await loadModel(url(FILES[name]));
        if (scene) {
          enableShadows(scene);
          scene.updateMatrixWorld(true);
          this.models.set(name, scene);
        }
      }),
    );
    return [...this.models.keys()];
  }

  private seatMaterial(colour: string, roof?: Roof): THREE.MeshStandardMaterial {
    const key = roof === undefined ? colour : `${colour}:${roof.kind}:${String(roof.mark)}`;
    let m = this.seatMaterials.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: colour,
        roughness: 0.6,
        vertexColors: true,
      });
      m.name = `Seat_${colour}`;
      if (roof !== undefined) addBands(m, roof);
      this.seatMaterials.set(key, m);
    }
    return m;
  }

  /** One InstancedMesh per mesh of the model, one instance per matrix. Returns false if the model is missing. */
  private addInstanced(
    parent: THREE.Group,
    name: ModelName,
    matrices: THREE.Matrix4[],
    seat = 0,
    colour = '',
    sails = matrices,
    mark?: 1 | 2,
  ): boolean {
    const model = name === 'ship' ? shipModel() : this.models.get(name);
    if (!model || matrices.length === 0) return model !== undefined;
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const source = o as THREE.Mesh;
      if (source.name.startsWith('Finial_') && source.name !== `Finial_${String(seat)}`) return;
      const material =
        !Array.isArray(source.material) && source.material.name === 'Seat_Colour'
          ? this.seatMaterial(
              colour,
              mark !== undefined && (name === 'camp' || name === 'town')
                ? { kind: name, mark }
                : undefined,
            )
          : source.material;
      const instanced = new THREE.InstancedMesh(source.geometry, material, matrices.length);
      instanced.name = `${name}-${String(seat)}/${source.name}`;
      (source.name.startsWith('Sail_') ? sails : matrices).forEach((m, i) =>
        instanced.setMatrixAt(i, this.scratch.copy(m).multiply(source.matrixWorld)),
      );
      instanced.instanceMatrix.needsUpdate = true;
      instanced.castShadow = source.castShadow;
      instanced.receiveShadow = true;
      instanced.renderOrder = source.renderOrder;
      parent.add(instanced);
    });
    return true;
  }

  /**
   * The robber. On a numbered tile it stands on the token, towards the far side; the number is redrawn in front of
   * it. On a tile without a token it stands in the middle. Resolves to null when there is no model.
   */
  async buildRobber(
    url: ModelUrl,
    hex: HexCoord,
    size: number,
    token: { value: number; style: TokenStyle } | null,
    yaw = 0,
  ): Promise<THREE.Group | null> {
    const model = await loadModel(url('pieces/robber.glb'));
    if (!model) return null;
    const figure = model.clone(true);
    enableShadows(figure);
    const robber = new THREE.Group();
    robber.name = 'robber';
    robber.add(figure);
    const p = hexToWorld(hex, size);
    robber.position.set(p.x, TILE_HEIGHT, p.z);
    robber.rotation.y = yaw;
    if (token) {
      const { height, back } = robberSpot(token.style, size);
      figure.position.set(0, height, -back);
      if (token.style !== 'brass') robber.add(createRobberFace(token.value, token.style, size));
    }
    return robber;
  }

  /** The pirate, in the middle of a sea space or, where a harbour sign lies there, beside it. */
  buildPirate(hex: HexCoord, size: number, aside: { x: number; z: number }, yaw = 0): THREE.Group {
    const pirate = new THREE.Group();
    pirate.name = 'pirate';
    const figure = pirateModel().clone(true);
    figure.rotation.y = 0.3;
    pirate.add(figure);
    const p = hexToWorld(hex, size);
    pirate.position.set(p.x + aside.x * size, WATER, p.z + aside.z * size);
    pirate.rotation.y = yaw;
    return pirate;
  }

  /** `yaw`: from which side the board is seen, so doors and signs face the camera. */
  build(pieces: Piece[], harbours: Harbour[], size: number, yaw = 0): THREE.Group {
    const group = new THREE.Group();
    group.name = 'pieces';
    const up = UP;

    // Group camps, towns and roads by kind and seat.
    const groups = new Map<
      string,
      {
        kind: Piece['kind'];
        seat: number;
        colour: string;
        matrices: THREE.Matrix4[];
        sails: THREE.Matrix4[];
        mark: 1 | 2 | undefined;
      }
    >();
    for (const piece of pieces) {
      const colour = colourOf(piece);
      const key = `${piece.kind}:${String(piece.seat)}:${colour}:${String(piece.mark)}`;
      let entry = groups.get(key);
      if (!entry) {
        entry = {
          kind: piece.kind,
          seat: piece.seat,
          colour,
          matrices: [],
          sails: [],
          mark: piece.mark,
        };
        groups.set(key, entry);
      }
      const matrix = new THREE.Matrix4();
      if (piece.kind === 'ship') {
        const at = pieceToWorld(piece, size);
        const place = new THREE.Vector3(at.x, WATER, at.z);
        const scale = new THREE.Vector3(size, size, size);
        const bow = bowOf(piece, size, yaw);
        const turned = (angle: number) => new THREE.Quaternion().setFromAxisAngle(up, angle);
        matrix.compose(place, turned(bow), scale);
        // Towards the reader, and a little the way the ship goes.
        const sail = yaw + 0.3 * Math.cos(bow - yaw);
        entry.sails.push(new THREE.Matrix4().compose(place, turned(sail), scale));
      } else if (piece.kind === 'road') {
        matrix.copy(roadMatrix(piece, size));
      } else {
        const at = cornerToWorld(piece.hex, piece.corner, size);
        const jitter = (hash(piece.hex.q, piece.hex.r, piece.corner, piece.seat) - 0.5) * 0.5;
        // The camp's door is on +X and the town's door on +Z: both are turned to roughly face the camera.
        const door = (piece.kind === 'camp' ? -Math.PI / 2 : 0) + jitter + yaw;
        matrix.compose(
          new THREE.Vector3(at.x, TILE_HEIGHT, at.z),
          new THREE.Quaternion().setFromAxisAngle(up, door),
          new THREE.Vector3(PIECE_SCALE, PIECE_SCALE, PIECE_SCALE),
        );
      }
      entry.matrices.push(matrix);
    }
    // The light bands of neutral roads: one in the middle, or two. Ships have theirs on the sail, buildings on the roof.
    const bands = pieces.flatMap((piece) => {
      if (piece.kind !== 'road' || piece.mark === undefined) return [];
      const road = roadMatrix(piece, size);
      return (piece.mark === 1 ? [0] : [-0.2, 0.2]).map((x) =>
        road.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0.04, 0)),
      );
    });
    if (bands.length > 0) {
      const mesh = new THREE.InstancedMesh(BAND.shape, BAND.look, bands.length);
      bands.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const { kind, seat, colour, matrices, sails, mark } of groups.values()) {
      if (
        !this.addInstanced(
          group,
          kind,
          matrices,
          seat,
          colour,
          kind === 'ship' ? sails : undefined,
          mark,
        )
      ) {
        // No model for this kind: draw the greybox shapes instead.
        for (const piece of pieces.filter(
          (p) => p.kind === kind && p.seat === seat && p.mark === mark && colourOf(p) === colour,
        ))
          group.add(this.greybox(piece, size));
      }
    }
    if (this.models.has('port') && this.models.has('sign')) {
      const places = harbours.map((h) => portPlace(h, hexToWorld(h.hex, size), size));
      group.add(this.buildPorts(places, yaw));
    } else for (const harbour of harbours) group.add(this.greyHarbour(harbour, size));
    return group;
  }

  /** One piece in its seat's colour, glowing and see-through: a preview, or a ship that has been picked up. */
  buildGhost(piece: Piece, size: number, yaw = 0, opacity = 0.9): THREE.Group {
    const ghost = this.build([piece], [], size, yaw);
    ghost.name = 'preview';
    ghost.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      const [placed] = [mesh.material].flat();
      if (placed === undefined) return;
      const look = placed.clone();
      // A copy does not take these along: the bands of neutral roofs.
      look.onBeforeCompile = (shader, renderer) => {
        placed.onBeforeCompile(shader, renderer);
      };
      look.customProgramCacheKey = () => placed.customProgramCacheKey();
      look.transparent = true;
      look.opacity = Math.min(look.opacity, opacity);
      if (look instanceof THREE.MeshStandardMaterial) {
        look.emissive.set(colourOf(piece));
        look.emissiveIntensity = 0.3;
      }
      mesh.material = look;
      mesh.castShadow = mesh.receiveShadow = false;
    });
    return ghost;
  }

  /** Frees what a preview does not share with the placed pieces. */
  disposeGhost(ghost: THREE.Object3D): void {
    ghost.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh) {
        for (const material of [(o as THREE.Mesh).material].flat()) material.dispose();
      }
    });
  }

  /** Docks with a sign, one per place. All of it is instanced; signs with the same picture and rate share one mesh. */
  buildPorts(places: PortPlace[], yaw = 0): THREE.Group {
    const group = new THREE.Group();
    group.name = 'ports';
    const at = places.map((place) => portMatrices(place, yaw));
    this.addInstanced(
      group,
      'port',
      at.map((m) => m.dock),
    );
    this.addInstanced(
      group,
      'sign',
      at.map((m) => m.sign),
    );
    for (const faces of signFaces(places, yaw)) group.add(faces);
    return group;
  }

  // -- greybox fallbacks ---------------------------------------------------------------------------------
  private greybox(piece: Piece, size: number): THREE.Group {
    const g = new THREE.Group();
    const colour = colourOf(piece);
    if (piece.kind === 'road') {
      const a = cornerToWorld(piece.hex, piece.corner, size);
      const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
      const len = Math.hypot(b.x - a.x, b.z - a.z) * 0.62;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.14), mat(colour));
      bar.position.set((a.x + b.x) / 2, TILE_HEIGHT + 0.05, (a.z + b.z) / 2);
      bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      bar.castShadow = true;
      g.add(bar);
      return g;
    }
    const at = cornerToWorld(piece.hex, piece.corner, size);
    const big = piece.kind === 'town';
    const w = big ? 0.34 : 0.24;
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

  private greyHarbour(harbour: Harbour, size: number): THREE.Group {
    const g = new THREE.Group();
    const c = hexToWorld(harbour.hex, size);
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
}
