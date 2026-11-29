// Turns the block grid into one set of vertex buffers, plus a second set for the parts of the world
// that shine. Only faces that touch open air are emitted; plants are drawn as small tufts whose shape
// and height say what stage and kind they are, so one glance at the island reads the growth.
import { AIR, BLOOM, BLOCKS, BUSH, CANOPY, FROST, GLEAM, LEAFY, NIGHTBLOOM, SHOOT, SPRIG } from './config.js';

/** How a plant is drawn: a narrow stem, then the head that makes it worth growing. */
const SPRIG_TUFT = { inset: 0.42, y0: 0.02, y1: 0.36 };
const SHOOT_TUFT = { inset: 0.38, y0: 0.02, y1: 0.62 };
const SHOOT_LEAF = { inset: 0.28, y0: 0.44, y1: 0.8 };
const LEAFY_STEM = { inset: 0.4, y0: 0.02, y1: 0.52 };
const LEAFY_BLADE = { inset: 0.28, y0: 0.4, y1: 0.72 };
const BLOOM_STEM = { inset: 0.44, y0: 0.02, y1: 0.66 };
const BLOOM_HEAD = { inset: 0.16, y0: 0.54, y1: 1.0 };
const GLOW_STEM = { inset: 0.44, y0: 0.02, y1: 0.5 };
const GLOW_PETAL = { inset: 0.26, y0: 0.46, y1: 0.66 };
const GLOW_CORE = { inset: 0.36, y0: 0.52, y1: 0.84 };
const GLOW_HALO = { inset: 0.14, y0: 0.4, y1: 0.95 };
const BUSH_BASE = { inset: 0.08, y0: 0.0, y1: 0.52 };
const BUSH_CAP = { inset: 0.22, y0: 0.42, y1: 0.78 };
const FROST_MOUND = { inset: 0.2, y0: 0.0, y1: 0.44 };
const FROST_SHARD = { inset: 0.36, y0: 0.35, y1: 0.66 };

/**
 * Each plant block and the boxes it is drawn from. `block` picks the palette (so a stem can be green
 * while the flower above it is pink), and `glow` sends that box to the unlit additive pass instead.
 */
const PLANT_PARTS = new Map([
  [SPRIG, [{ block: SPRIG, part: SPRIG_TUFT }]],
  [SHOOT, [{ block: SPRIG, part: SHOOT_TUFT }, { block: SHOOT, part: SHOOT_LEAF }]],
  [
    LEAFY,
    [
      { block: SHOOT, part: LEAFY_STEM },
      // A young plant fans out four leaves instead of standing as one solid block.
      { block: LEAFY, part: LEAFY_BLADE, shiftX: 0.28 },
      { block: LEAFY, part: LEAFY_BLADE, shiftX: -0.28 },
      { block: LEAFY, part: LEAFY_BLADE, shiftZ: 0.28 },
      { block: LEAFY, part: LEAFY_BLADE, shiftZ: -0.28 },
    ],
  ],
  [BLOOM, [{ block: SPRIG, part: BLOOM_STEM }, { block: BLOOM, part: BLOOM_HEAD }]],
  [
    NIGHTBLOOM,
    [
      { block: SPRIG, part: GLOW_STEM },
      // Four petals around a white-hot centre, so a nightbloom reads as a flower and not a crate.
      { block: NIGHTBLOOM, part: GLOW_PETAL, shiftX: 0.29 },
      { block: NIGHTBLOOM, part: GLOW_PETAL, shiftX: -0.29 },
      { block: NIGHTBLOOM, part: GLOW_PETAL, shiftZ: 0.29 },
      { block: NIGHTBLOOM, part: GLOW_PETAL, shiftZ: -0.29 },
      { block: GLEAM, part: GLOW_CORE, glow: true },
      { block: NIGHTBLOOM, part: GLOW_HALO, glow: true },
    ],
  ],
  [BUSH, [{ block: BUSH, part: BUSH_BASE }, { block: CANOPY, part: BUSH_CAP }]],
  [FROST, [{ block: FROST, part: FROST_MOUND }, { block: FROST, part: FROST_SHARD }]],
]);

/**
 * The six cube faces: the direction out of the block, its four corners counter-clockwise seen from
 * outside, and how much light its direction gets. Corner order is the cube's own (0/1 on each axis).
 */
const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.84, side: 'side' },
  { dir: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.72, side: 'side' },
  { dir: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], shade: 1.0, side: 'top' },
  { dir: [0, -1, 0], corners: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], shade: 0.5, side: 'bottom' },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.92, side: 'side' },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.78, side: 'side' },
];

const QUAD = [0, 1, 2, 0, 2, 3];

/** An sRGB hex colour as linear floats, the space three.js shades vertex colours in. */
function linear(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [16, 8, 0].map((shift) => {
    const c = ((n >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}

/** Every block's palette, converted once. Grey for a block kind with no colours. */
const PALETTE = BLOCKS.map((block) =>
  block.top === null ? null : { top: linear(block.top), side: linear(block.side), bottom: linear(block.bottom) },
);

/** A stable pseudo-random 0..1 per cell and face, for a little grain in the colour. */
function grain(x, y, z, face) {
  let h = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791) ^ (face * 2654435761);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A growing buffer set: the attributes of one mesh. */
function buffers() {
  return { positions: [], normals: [], colors: [], indices: [] };
}

/**
 * Build the island's geometry: positions, normals, colours and indices, in one pass over the grid,
 * plus `glow`, the same for the parts that are drawn unlit and additively (a nightbloom's petals and
 * halo). A solid face is emitted only where the neighbour is not opaque; a plant's tuft is always
 * emitted. A part may be shifted off its cell's centre, which is how one cell becomes a flower.
 */
export function buildGeometry(world) {
  const solid = buffers();
  const glow = buffers();

  const emit = (target, x, y, z, face, palette, shade, y0, y1, inset, tintScale, shiftX = 0, shiftZ = 0) => {
    const base = target.positions.length / 3;
    const tint = (0.93 + grain(x, y, z, face) * 0.14) * (tintScale ?? 1);
    const rgb = palette[FACES[face].side];
    for (let c = 0; c < 4; c += 1) {
      const corner = FACES[face].corners[c];
      target.positions.push(
        x + shiftX + (inset === 0 ? corner[0] : inset + corner[0] * (1 - inset * 2)),
        y + (y1 === 1 ? corner[1] : y0 + corner[1] * (y1 - y0)),
        z + shiftZ + (inset === 0 ? corner[2] : inset + corner[2] * (1 - inset * 2)),
      );
      target.normals.push(...FACES[face].dir);
      const light = shade * tint;
      target.colors.push(Math.min(1, rgb[0] * light), Math.min(1, rgb[1] * light), Math.min(1, rgb[2] * light));
    }
    for (const step of QUAD) target.indices.push(base + step);
  };

  for (let y = 0; y < world.height; y += 1) {
    for (let z = 0; z < world.size; z += 1) {
      for (let x = 0; x < world.size; x += 1) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const palette = PALETTE[id];
        const block = BLOCKS[id];
        if (!block.solid) {
          for (const { block: partBlock, part, glow: shining, shiftX, shiftZ } of PLANT_PARTS.get(id) ?? []) {
            const target = shining ? glow : solid;
            const rgb = PALETTE[partBlock];
            // The halo is drawn dim so additive blending reads as light, not as a solid box.
            const tint = shining ? 0.5 : 1;
            for (let face = 0; face < 6; face += 1) {
              emit(target, x, y, z, face, rgb, FACES[face].shade, part.y0, part.y1, part.inset, tint, shiftX ?? 0, shiftZ ?? 0);
            }
          }
          continue;
        }
        for (let face = 0; face < 6; face += 1) {
          const [dx, dy, dz] = FACES[face].dir;
          if (!world.opaque(x + dx, y + dy, z + dz)) emit(solid, x, y, z, face, palette, FACES[face].shade, 0, 1, 0, 1);
        }
      }
    }
  }

  return {
    positions: new Float32Array(solid.positions),
    normals: new Float32Array(solid.normals),
    colors: new Float32Array(solid.colors),
    indices: new Uint32Array(solid.indices),
    glow: {
      positions: new Float32Array(glow.positions),
      normals: new Float32Array(glow.normals),
      colors: new Float32Array(glow.colors),
      indices: new Uint32Array(glow.indices),
    },
    faces: solid.indices.length / 6,
  };
}
