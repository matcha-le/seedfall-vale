// The island itself: a floating disc of turf, loam and slate that tapers to a point underneath, with
// the cell accessors every other module uses. It knows nothing about the player, the seeds or the
// rules beyond what a block is; digging returns what was there and placing refuses a taken cell.
import { AIR, BARK, BLOCKS, CANOPY, HILL_HEIGHT, ISLAND, LOAM, STONE, TURF } from './config.js';

export function createWorld(random) {
  const { size, height, radius, top: baseTop } = ISLAND;
  const cells = new Uint8Array(size * size * height);
  const state = { trees: 0 };

  const index = (x, y, z) => (y * size + z) * size + x;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < size && y < height && z < size;
  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);
  const set = (x, y, z, id) => {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
  };
  const solid = (x, y, z) => BLOCKS[get(x, y, z)].solid;
  const opaque = (x, y, z) => BLOCKS[get(x, y, z)].opaque;

  /** The distance of a column from the island's middle, in blocks. */
  function rimDistance(x, z) {
    const cx = size / 2 - 0.5;
    const cz = size / 2 - 0.5;
    return Math.hypot(x - cx, z - cz);
  }

  /** The y of the highest solid cell in a column, or -1 when the column is off the island. */
  function topAt(x, z) {
    for (let y = height - 1; y >= 0; y -= 1) if (BLOCKS[get(x, y, z)].opaque) return y;
    return -1;
  }

  /** The y of the highest soil cell with open air over it (under a tree crown, that is the ground). */
  function groundAt(x, z) {
    for (let y = height - 2; y >= 0; y -= 1) {
      const id = get(x, y, z);
      if ((id === TURF || id === LOAM) && get(x, y + 1, z) === AIR) return y;
    }
    return -1;
  }

  /**
   * Raise a tree with its trunk's first block at (x, baseY, z): a narrow trunk and a broad crown of
   * leaves three layers deep, widest in the middle, so the shade underneath is a real place to plant.
   * Leaves only fill empty cells, so two crowns can merge into one long arbour.
   */
  function buildTree(x, baseY, z, trunk) {
    for (let i = 0; i < trunk; i += 1) set(x, baseY + i, z, BARK);
    const crownY = baseY + trunk;
    for (let dy = 0; dy <= 2; dy += 1) {
      const reach = dy === 1 ? 2 : 1;
      for (let dz = -reach; dz <= reach; dz += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          // Rounded, not square: the four sharp corners of every layer are left open to the sky.
          if (Math.abs(dx) === reach && Math.abs(dz) === reach) continue;
          if (get(x + dx, crownY + dy, z + dz) === AIR) set(x + dx, crownY + dy, z + dz, CANOPY);
        }
      }
    }
    state.trees += 1;
  }

  /** Grow one tree on open turf, if there is room above it. */
  function plantTree(x, z, trunk) {
    const ground = topAt(x, z);
    if (ground < 0 || get(x, ground, z) !== TURF) return false;
    for (let i = 1; i <= trunk + 3; i += 1) if (get(x, ground + i, z) !== AIR) return false;
    buildTree(x, ground + 1, z, trunk);
    return true;
  }

  /**
   * Build the island: a wobbling rim, rolling turf, a loam crust over slate, a tapered underside, a
   * few slate outcrops, and some old trees so a new player can see what shade looks like.
   */
  function generate() {
    cells.fill(AIR);
    state.trees = 0;
    const cx = size / 2 - 0.5;
    const cz = size / 2 - 0.5;

    // A soft height field: random heights on a coarse grid, smoothly blended, so the vale rolls
    // instead of jittering one column at a time.
    const cell = 6;
    const grid = Math.ceil(size / cell) + 2;
    const seeds = Array.from({ length: grid * grid }, () => random());
    const at = (gx, gz) => seeds[Math.min(grid - 1, gz) * grid + Math.min(grid - 1, gx)];
    const smooth = (t) => t * t * (3 - 2 * t);
    const field = (x, z) => {
      const gx = Math.floor(x / cell);
      const gz = Math.floor(z / cell);
      const tx = smooth((x - gx * cell) / cell);
      const tz = smooth((z - gz * cell) / cell);
      const a = at(gx, gz) + (at(gx + 1, gz) - at(gx, gz)) * tx;
      const b = at(gx, gz + 1) + (at(gx + 1, gz + 1) - at(gx, gz + 1)) * tx;
      return a + (b - a) * tz;
    };

    // Two low hills, one per side, from smooth bumps in the island's middle.
    const hills = [
      { x: cx + 5.5, z: cz - 4.5, h: HILL_HEIGHT, r: 7 },
      { x: cx - 6.5, z: cz + 5.5, h: HILL_HEIGHT - 1, r: 6 },
    ];
    const bump = (x, z) =>
      hills.reduce((sum, hill) => {
        const d = Math.hypot(x - hill.x, z - hill.z);
        return sum + (d < hill.r ? hill.h * Math.cos((d / hill.r) * Math.PI * 0.5) ** 2 : 0);
      }, 0);

    for (let z = 0; z < size; z += 1) {
      for (let x = 0; x < size; x += 1) {
        const rim = rimDistance(x, z) + (field(x, z) - 0.5) * 2.6;
        if (rim > radius) continue;
        const edge = Math.min(1, Math.max(0, (radius - rim) / radius));
        const top = baseTop + Math.round(bump(x, z) + (field(x + 17, z + 9) - 0.5) * 2.6);
        const floor = Math.max(1, Math.round(top - 2 - 13 * edge ** 1.7));
        // Patches where the turf has worn through to bare loam, for a little colour in the meadow.
        const worn = field(x + 31, z + 47) > 0.74;
        for (let y = floor; y <= top; y += 1) {
          const depth = top - y;
          set(x, y, z, depth === 0 ? (worn ? LOAM : TURF) : depth <= 2 ? LOAM : STONE);
        }
      }
    }

    // Slate shoulders: a few outcrops breaking through the turf near the rim.
    for (let i = 0; i < 4; i += 1) {
      const a = random() * Math.PI * 2;
      const r = random() * (radius - 6);
      const x = Math.round(cx + Math.cos(a) * r);
      const z = Math.round(cz + Math.sin(a) * r);
      const y = topAt(x, z);
      if (y < 0) continue;
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (random() < 0.35) continue;
          const cellTop = topAt(x + dx, z + dz);
          if (cellTop >= 0 && Math.abs(cellTop - y) < 2) set(x + dx, cellTop, z + dz, STONE);
        }
      }
    }

    // Old trees, set back from the middle so the spawn stays open and their shade is a place to plant.
    const spots = [
      [cx - 8.5, cz - 3.5, 3],
      [cx + 7.5, cz + 4.5, 3],
      [cx + 1.5, cz + 10.5, 2],
      [cx - 3.5, cz - 10.5, 2],
      [cx + 12.5, cz - 8.5, 2],
    ];
    for (const [x, z, trunk] of spots) plantTree(Math.round(x), Math.round(z), trunk);
  }

  /** Break the block at a cell. Returns the id that was there (grass gives loam), or AIR for nothing. */
  function dig(x, y, z) {
    const id = get(x, y, z);
    if (!inside(x, y, z) || id === AIR) return AIR;
    set(x, y, z, AIR);
    return id;
  }

  /** Put a block in an empty cell. False when the cell is taken or off the island. */
  function place(x, y, z, id) {
    if (!inside(x, y, z) || get(x, y, z) !== AIR) return false;
    set(x, y, z, id);
    return true;
  }

  /** Whether a seed can go in this cell: empty air, with soil to root into directly below. */
  function plantable(x, y, z) {
    const ground = get(x, y - 1, z);
    return get(x, y, z) === AIR && (ground === TURF || ground === LOAM);
  }

  generate();
  return {
    state,
    get,
    set,
    solid,
    opaque,
    inside,
    topAt,
    groundAt,
    buildTree,
    plantTree,
    dig,
    place,
    plantable,
    rimDistance,
    generate,
    size,
    height,
  };
}
