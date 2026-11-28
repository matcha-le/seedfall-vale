// Turns the block grid into one set of vertex buffers. Only faces that touch open air are emitted, the
// eight block kinds get their own palettes, and each face is shaded by which way it points so a bare
// cube still reads as a cube. Plants are drawn as small tufts instead of whole blocks.
import { AIR, BLOOM, BLOCKS, FROST, SPRIG } from './config.js';

/** How a plant is drawn: a narrow stem, then the head that makes it worth growing. */
const SPRIG_TUFT = { inset: 0.36, y0: 0.02, y1: 0.62 };
const BLOOM_STEM = { inset: 0.44, y0: 0.02, y1: 0.6 };
const BLOOM_HEAD = { inset: 0.2, y0: 0.5, y1: 0.94 };
const FROST_MOUND = { inset: 0.3, y0: 0.0, y1: 0.34 };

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

/**
 * Build the island's geometry: positions, normals, colours and indices, in one pass over the grid.
 * A solid face is emitted only where the neighbour is not opaque; a plant's tuft is always emitted.
 */
export function buildGeometry(world) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const emit = (x, y, z, face, palette, shade, y0, y1, inset) => {
    const base = positions.length / 3;
    const tint = 0.93 + grain(x, y, z, face) * 0.14;
    const rgb = palette[FACES[face].side];
    for (let c = 0; c < 4; c += 1) {
      const corner = FACES[face].corners[c];
      positions.push(
        x + (inset === 0 ? corner[0] : inset + corner[0] * (1 - inset * 2)),
        y + (y1 === 1 ? corner[1] : y0 + corner[1] * (y1 - y0)),
        z + (inset === 0 ? corner[2] : inset + corner[2] * (1 - inset * 2)),
      );
      normals.push(...FACES[face].dir);
      const light = shade * tint;
      colors.push(Math.min(1, rgb[0] * light), Math.min(1, rgb[1] * light), Math.min(1, rgb[2] * light));
    }
    for (const step of QUAD) indices.push(base + step);
  };

  for (let y = 0; y < world.height; y += 1) {
    for (let z = 0; z < world.size; z += 1) {
      for (let x = 0; x < world.size; x += 1) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const palette = PALETTE[id];
        const block = BLOCKS[id];
        if (!block.solid) {
          const parts = id === BLOOM ? [[PALETTE[SPRIG], BLOOM_STEM], [palette, BLOOM_HEAD]] : id === SPRIG ? [[palette, SPRIG_TUFT]] : [[palette, FROST_MOUND]];
          for (const [rgb, part] of parts) {
            for (let face = 0; face < 6; face += 1) emit(x, y, z, face, rgb, FACES[face].shade, part.y0, part.y1, part.inset);
          }
          continue;
        }
        for (let face = 0; face < 6; face += 1) {
          const [dx, dy, dz] = FACES[face].dir;
          if (!world.opaque(x + dx, y + dy, z + dz)) emit(x, y, z, face, palette, FACES[face].shade, 0, 1, 0);
        }
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    faces: indices.length / 6,
  };
}
