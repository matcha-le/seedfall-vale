// What the crosshair is on. A voxel walk (Amanatides and Woo) steps from cell to cell along the view
// ray and stops at the first solid block, reporting the face it was hit on so a block can be placed
// against it rather than inside it.
import { AIR, FROST } from './config.js';

/**
 * The first solid block within `reach` of `origin` along `dir`, as
 * { x, y, z, nx, ny, nz, place: { x, y, z } }, or null when the ray reaches open sky.
 */
export function pickVoxel(world, origin, dir, reach) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
  const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
  const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;

  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / dir.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / dir.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / dir.z);

  const axis = (o, cell, step) => (step > 0 ? cell + 1 - o : o - cell);
  let tX = stepX === 0 ? Infinity : axis(origin.x, x, stepX) * deltaX;
  let tY = stepY === 0 ? Infinity : axis(origin.y, y, stepY) * deltaY;
  let tZ = stepZ === 0 ? Infinity : axis(origin.z, z, stepZ) * deltaZ;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let travelled = 0;

  // The cell the eye already stands in can be solid only if the head is inside a block: skip it.
  if (world.solid(x, y, z)) {
    return { x, y, z, nx: 0, ny: 1, nz: 0, place: { x, y: y + 1, z } };
  }

  for (let guard = 0; guard < 256; guard += 1) {
    if (tX <= tY && tX <= tZ) {
      x += stepX;
      travelled = tX;
      tX += deltaX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (tY <= tZ) {
      y += stepY;
      travelled = tY;
      tY += deltaY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      z += stepZ;
      travelled = tZ;
      tZ += deltaZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
    if (travelled > reach) return null;
    if (world.solid(x, y, z)) {
      return { x, y, z, nx, ny, nz, place: { x: x + nx, y: y + ny, z: z + nz } };
    }
    const id = world.get(x, y, z);
    if (id !== AIR && world.inside(x, y, z) && id !== FROST) {
      // A plant tuft is not solid enough to stand on, but it is not worth looking through either.
      // Frost is the exception: it is old snow on bare soil, and a seed can go straight through it.
      return { x, y, z, nx, ny, nz, place: { x: x + nx, y: y + ny, z: z + nz } };
    }
  }
  return null;
}
